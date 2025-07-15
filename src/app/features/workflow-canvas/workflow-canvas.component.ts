import { Component, ChangeDetectionStrategy, signal, ElementRef, ViewChild, AfterViewInit, effect, PLATFORM_ID, Inject, OnDestroy, HostListener } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { WorkflowService, WorkflowNode } from '../../core/services/workflow.service';
import { ExecutionService } from '../../core/services/execution.service';
import { ValidationService, ValidationError } from '../../core/services/validation.service';
import { SmartContextMenuComponent, ContextMenuPosition } from '../../shared/smart-context-menu/smart-context-menu.component';
import { AISuggestion } from '../../core/services/ai-assistant.service';

interface DragState {
  isDragging: boolean;
  nodeId: string | null;
  offset: { x: number; y: number };
}

interface ConnectionState {
  isConnecting: boolean;
  sourceNodeId: string | null;
  sourceType: 'input' | 'output' | null;
}

interface CanvasTransform {
  zoom: number;
  panX: number;
  panY: number;
}

interface PanState {
  isPanning: boolean;
  startX: number;
  startY: number;
  initialPanX: number;
  initialPanY: number;
}

interface KeyboardState {
  isSpacePressed: boolean;
  ctrlPressed: boolean;
  shiftPressed: boolean;
}

@Component({
  selector: 'app-workflow-canvas',
  standalone: true,
  imports: [CommonModule, SmartContextMenuComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="workflow-canvas" 
         #canvasContainer
         [class.space-pan-mode]="keyboardState().isSpacePressed"
         (drop)="onDrop($event)"
         (dragover)="onDragOver($event)"
         (mousedown)="onCanvasMouseDown($event)"
         (contextmenu)="onCanvasContextMenu($event)"
         (mousemove)="onCanvasMouseMove($event)"
         (mouseup)="onCanvasMouseUp($event)"
         (wheel)="onWheel($event)"
         tabindex="0">
      
      <!-- Zoom Controls -->
      <div class="zoom-controls">
        <button class="zoom-btn" (click)="zoomIn()" title="Zoom In">
          <span>+</span>
        </button>
        <div class="zoom-level">{{ (canvasTransform().zoom * 100).toFixed(0) }}%</div>
        <button class="zoom-btn" (click)="zoomOut()" title="Zoom Out">
          <span>−</span>
        </button>
        <button class="zoom-btn" (click)="resetZoom()" title="Reset Zoom">
          <span>⌂</span>
        </button>
        <button class="zoom-btn" (click)="fitToContent()" title="Fit to Content">
          <span>⊞</span>
        </button>
      </div>
      
      <!-- Transformable Canvas Content -->
      <div class="canvas-viewport" 
           [style.transform]="getTransformStyle()"
           [style.transform-origin]="'0 0'">
      
      <!-- Canvas Background -->
      <div class="canvas-background">
        <svg class="canvas-grid" width="100%" height="100%">
          <defs>
            <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="var(--n8n-border-light)" stroke-width="0.5"/>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />
        </svg>
      </div>

      <!-- Connection Lines SVG -->
      <svg class="connections-layer" width="100%" height="100%">
        @for (connection of workflowService.currentWorkflow().connections; track $index) {
          <g class="connection-group">
            <!-- Connection path -->
            <path 
              [attr.d]="getConnectionPath(connection)"
              class="connection-line"
              [class.selected]="false"
              (click)="selectConnection(connection)"
            />
            <!-- Connection arrow -->
            <circle 
              [attr.cx]="getConnectionEndPoint(connection).x"
              [attr.cy]="getConnectionEndPoint(connection).y"
              r="4"
              class="connection-arrow"
            />
          </g>
        }
        
        <!-- Temporary connection line while connecting -->
        @if (connectionState().isConnecting && mousePosition()) {
          <path 
            [attr.d]="getTempConnectionPath()"
            class="temp-connection-line"
          />
        }
      </svg>

      <!-- Workflow Nodes -->
      <div class="canvas-content">
        @for (node of workflowService.workflowNodes(); track node.id) {
          <div class="workflow-node"
               [style.left.px]="node.position.x"
               [style.top.px]="node.position.y"
               [style.background-color]="getNodeColor(node)"
               [class.selected]="workflowService.selectedNodeId() === node.id"
               [class.dragging]="dragState().nodeId === node.id"
               [class.executing]="getNodeExecutionState(node.id) === 'running'"
               [class.success]="getNodeExecutionState(node.id) === 'success'"
               [class.error]="getNodeExecutionState(node.id) === 'error'"
               [class.validation-error]="getNodeValidationStatus(node.id) === 'error'"
               [class.validation-warning]="getNodeValidationStatus(node.id) === 'warning'"
               (mousedown)="onNodeMouseDown($event, node)"
               (click)="selectNode(node)">
            
            <!-- Validation Status Indicator -->
            @if (getNodeValidationStatus(node.id) !== 'valid') {
              <div class="validation-status" [attr.data-status]="getNodeValidationStatus(node.id)">
                @switch (getNodeValidationStatus(node.id)) {
                  @case ('error') {
                    <div class="validation-icon error" title="Validation errors">⚠️</div>
                  }
                  @case ('warning') {
                    <div class="validation-icon warning" title="Validation warnings">⚠️</div>
                  }
                }
              </div>
            }
            
            <!-- Execution Status Indicator -->
            <div class="execution-status" [attr.data-status]="getNodeExecutionState(node.id)">
              @switch (getNodeExecutionState(node.id)) {
                @case ('running') {
                  <div class="loading-spinner"></div>
                }
                @case ('success') {
                  <div class="success-icon">✓</div>
                }
                @case ('error') {
                  <div class="error-icon">✕</div>
                }
              }
            </div>
            
            <div class="node-header">
              <div class="node-icon">{{ getNodeIcon(node) }}</div>
              <span class="node-name">{{ node.name }}</span>
            </div>
            
            <!-- Input/Output Connection Points -->
            <div class="node-connections">
              <div class="input-connection" 
                   title="Input"
                   (mousedown)="onConnectionMouseDown($event, node, 'input')"
                   (mouseup)="onConnectionMouseUp($event, node, 'input')"></div>
              <div class="output-connection" 
                   title="Output"
                   (mousedown)="onConnectionMouseDown($event, node, 'output')"
                   (mouseup)="onConnectionMouseUp($event, node, 'output')"></div>
            </div>
          </div>
        }
      </div>

      <!-- Welcome Message when no nodes -->
      @if (workflowService.workflowNodes().length === 0) {
        <div class="welcome-message">
          <div class="welcome-content">
            <h2>Welcome to n8n Clone</h2>
            <p>Drag nodes from the sidebar to start building your workflow</p>
            <div class="welcome-features">
              <div class="feature">
                <span class="feature-icon">🎯</span>
                <span>Drag & Drop Nodes</span>
              </div>
              <div class="feature">
                <span class="feature-icon">🔗</span>
                <span>Connect Workflows</span>
              </div>
              <div class="feature">
                <span class="feature-icon">⚡</span>
                <span>Execute Automation</span>
              </div>
            </div>
          </div>
        </div>        }
      </div>
    </div>

    <!-- Smart Context Menu -->
    <app-smart-context-menu
      [position]="contextMenuPosition()"
      [isVisible]="contextMenuVisible()"
      [targetNodeId]="contextMenuTargetNode()"
      (close)="closeContextMenu()"
      (suggestionSelect)="onSuggestionSelect($event)"
      (nodeAdd)="onContextNodeAdd($event)"
      (actionSelect)="onContextAction($event)">
    </app-smart-context-menu>
  `,
  styles: [`
    .workflow-canvas {
      position: relative;
      width: 100%;
      height: 100%;
      background-color: var(--n8n-bg-canvas);
      overflow: hidden;
      cursor: grab;
      
      &:active {
        cursor: grabbing;
      }

      &.space-pan-mode {
        cursor: move !important;
        
        * {
          cursor: move !important;
        }
      }
    }

    .canvas-viewport {
      position: relative;
      width: 2000px;
      height: 2000px;
      transition: transform 0.1s ease-out;
    }

    .zoom-controls {
      position: absolute;
      top: 20px;
      right: 20px;
      z-index: 1000;
      display: flex;
      flex-direction: column;
      gap: 4px;
      background: var(--n8n-bg-card);
      border: 1px solid var(--n8n-border-light);
      border-radius: 8px;
      padding: 8px;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
    }

    .zoom-btn {
      width: 32px;
      height: 32px;
      border: none;
      background: var(--n8n-bg-primary);
      color: var(--n8n-text-primary);
      border-radius: 4px;
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 16px;
      font-weight: 600;
      transition: all 0.2s ease;

      &:hover {
        background: var(--n8n-primary);
        color: white;
        transform: scale(1.05);
      }

      &:active {
        transform: scale(0.95);
      }
    }

    .zoom-level {
      text-align: center;
      font-size: 11px;
      font-weight: 600;
      color: var(--n8n-text-secondary);
      padding: 4px 2px;
      min-width: 32px;
    }

    .canvas-background {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
    }

    .canvas-grid {
      opacity: 0.3;
    }

    .canvas-content {
      position: relative;
      width: 100%;
      height: 100%;
    }

    .connections-layer {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      pointer-events: none;
      z-index: 1;
    }

    .connection-line {
      fill: none;
      stroke: var(--n8n-border-dark);
      stroke-width: 2;
      pointer-events: stroke;
      cursor: pointer;
      
      &:hover {
        stroke: var(--n8n-primary);
        stroke-width: 3;
      }
      
      &.selected {
        stroke: var(--n8n-primary);
        stroke-width: 3;
      }
    }

    .temp-connection-line {
      fill: none;
      stroke: var(--n8n-primary);
      stroke-width: 2;
      stroke-dasharray: 5,5;
      opacity: 0.7;
    }

    .connection-arrow {
      fill: var(--n8n-border-dark);
      pointer-events: none;
    }

    .workflow-node {
      position: absolute;
      width: 160px;
      min-height: 80px;
      border-radius: var(--n8n-radius-lg);
      box-shadow: var(--n8n-shadow-md);
      cursor: pointer;
      transition: all 0.2s ease;
      border: 2px solid transparent;
      background-color: white;
      z-index: 2;
      user-select: none;

      &:hover {
        transform: translateY(-2px);
        box-shadow: var(--n8n-shadow-lg);
      }

      &.selected {
        border-color: var(--n8n-primary);
        box-shadow: 0 0 0 3px rgba(255, 123, 0, 0.2);
      }

      &.dragging {
        z-index: 10;
        transform: rotate(3deg);
        cursor: grabbing;
      }
    }

    /* Execution States */
    .workflow-node.executing {
      border: 2px solid var(--n8n-warning);
      box-shadow: 0 0 20px rgba(255, 184, 0, 0.3);
      animation: pulse-warning 2s infinite;
    }

    .workflow-node.success {
      border: 2px solid var(--n8n-success);
      box-shadow: 0 0 20px rgba(0, 200, 83, 0.3);
    }

    .workflow-node.error {
      border: 2px solid var(--n8n-error);
      box-shadow: 0 0 20px rgba(237, 76, 92, 0.3);
    }

    /* Validation States */
    .workflow-node.validation-error {
      border: 2px solid var(--n8n-error);
      box-shadow: 0 0 20px rgba(237, 76, 92, 0.3);
    }

    .workflow-node.validation-warning {
      border: 2px solid var(--n8n-warning);
      box-shadow: 0 0 20px rgba(255, 184, 0, 0.2);
    }

    .validation-status {
      position: absolute;
      top: -8px;
      left: -8px;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      font-weight: bold;
      z-index: 11;
      
      &[data-status="error"] {
        background-color: var(--n8n-error);
        color: white;
      }
      
      &[data-status="warning"] {
        background-color: var(--n8n-warning);
        color: white;
      }
    }

    .validation-icon {
      font-size: 10px;
      line-height: 1;
      
      &.error {
        color: white;
      }
      
      &.warning {
        color: white;
      }
    }

    .node-header {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 12px;
      color: white;
      font-weight: 500;
    }

    .node-icon {
      font-size: 20px;
      width: 20px;
      height: 20px;
    }

    .node-name {
      font-size: 14px;
      flex: 1;
    }

    .node-connections {
      position: relative;
      height: 20px;
    }

    .input-connection,
    .output-connection {
      position: absolute;
      width: 12px;
      height: 12px;
      border-radius: 50%;
      background-color: var(--n8n-border-dark);
      border: 2px solid white;
      cursor: pointer;
      transition: all 0.2s ease;

      &:hover {
        background-color: var(--n8n-primary);
        transform: scale(1.2);
      }
    }

    .input-connection {
      left: -6px;
      top: 50%;
      transform: translateY(-50%);
    }

    .output-connection {
      right: -6px;
      top: 50%;
      transform: translateY(-50%);
    }

    .welcome-message {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      text-align: center;
      color: var(--n8n-text-secondary);
    }

    .welcome-content {
      padding: 40px;
      border-radius: var(--n8n-radius-xl);
      background-color: var(--n8n-bg-card);
      box-shadow: var(--n8n-shadow-md);
      border: 1px solid var(--n8n-border-light);
    }

    .welcome-content h2 {
      margin: 0 0 16px 0;
      color: var(--n8n-text-primary);
      font-size: 28px;
      font-weight: 600;
    }

    .welcome-content p {
      margin: 0 0 32px 0;
      font-size: 16px;
    }

    .welcome-features {
      display: flex;
      gap: 32px;
      justify-content: center;
    }

    .feature {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
    }

    .feature-icon {
      font-size: 32px;
    }

    .feature span:last-child {
      font-size: 14px;
      font-weight: 500;
      color: var(--n8n-text-primary);
    }
  `]
})
export class WorkflowCanvasComponent implements AfterViewInit, OnDestroy {
  @ViewChild('canvasContainer', { static: true }) canvasContainer!: ElementRef<HTMLDivElement>;

  // Internal state signals
  dragState = signal<DragState>({ isDragging: false, nodeId: null, offset: { x: 0, y: 0 } });
  connectionState = signal<ConnectionState>({ isConnecting: false, sourceNodeId: null, sourceType: null });
  mousePosition = signal<{ x: number; y: number } | null>(null);
  
  // Zoom and Pan state
  canvasTransform = signal<CanvasTransform>({ zoom: 1, panX: 0, panY: 0 });
  panState = signal<PanState>({ isPanning: false, startX: 0, startY: 0, initialPanX: 0, initialPanY: 0 });
  
  // Smart Context Menu state
  contextMenuVisible = signal<boolean>(false);
  contextMenuPosition = signal<ContextMenuPosition>({ x: 0, y: 0 });
  contextMenuTargetNode = signal<string | undefined>(undefined);
  
  // Zoom constants
  private readonly MIN_ZOOM = 0.1;
  private readonly MAX_ZOOM = 3;
  private readonly ZOOM_STEP = 0.1;

  private documentMouseMoveListener?: (event: MouseEvent) => void;
  private documentMouseUpListener?: (event: MouseEvent) => void;

  constructor(
    public workflowService: WorkflowService,
    public executionService: ExecutionService,
    public validationService: ValidationService,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    // Effect to handle selection changes
    effect(() => {
      const selectedId = this.workflowService.selectedNodeId();
      if (selectedId) {
        console.log('Node selected for property panel:', selectedId);
      }
    });
  }

  ngAfterViewInit() {
    console.log('Workflow Canvas initialized');
    
    // Only add event listeners in browser environment
    if (isPlatformBrowser(this.platformId)) {
      this.documentMouseMoveListener = this.onDocumentMouseMove.bind(this);
      this.documentMouseUpListener = this.onDocumentMouseUp.bind(this);
      
      document.addEventListener('mousemove', this.documentMouseMoveListener);
      document.addEventListener('mouseup', this.documentMouseUpListener);
    }
  }

  ngOnDestroy() {
    if (isPlatformBrowser(this.platformId)) {
      if (this.documentMouseMoveListener) {
        document.removeEventListener('mousemove', this.documentMouseMoveListener);
      }
      if (this.documentMouseUpListener) {
        document.removeEventListener('mouseup', this.documentMouseUpListener);
      }
    }
  }

  // Node creation from sidebar drop
  onDrop(event: DragEvent) {
    event.preventDefault();
    const data = event.dataTransfer?.getData('application/json');
    
    if (data) {
      const nodeData = JSON.parse(data);
      const rect = this.canvasContainer.nativeElement.getBoundingClientRect();
      const transform = this.canvasTransform();
      
      // Convert screen coordinates to canvas coordinates
      const canvasX = (event.clientX - rect.left - transform.panX) / transform.zoom;
      const canvasY = (event.clientY - rect.top - transform.panY) / transform.zoom;
      
      const position = {
        x: canvasX - 80,
        y: canvasY - 40
      };

      let newNode: any;

      // Check if it's an AI node
      if (nodeData.isAI && nodeData.aiType) {
        // Create AI node with proper AI configuration
        const aiConfig = this.getDefaultAIConfig(nodeData.aiType);
        newNode = this.workflowService.addNode(nodeData.aiType, position);
        
        // Update with AI-specific properties
        this.workflowService.updateNode(newNode.id, { 
          name: nodeData.name
        });
        
        // Set AI properties directly on the node
        const node = this.workflowService.currentWorkflow().nodes.find(n => n.id === newNode.id);
        if (node) {
          (node as any).aiType = nodeData.aiType;
          (node as any).aiConfig = aiConfig;
        }
      } else {
        // Create regular node
        newNode = this.workflowService.addNode(nodeData.name.toLowerCase(), position);
        
        // Update the node name to match the dropped node
        this.workflowService.updateNode(newNode.id, { name: nodeData.name });
      }
    }
  }

  private getDefaultAIConfig(aiType: string): Record<string, any> {
    switch (aiType) {
      case 'mcp-server':
        return {
          serverUrl: '',
          protocol: 'websocket',
          timeout: 30000,
          autoDiscovery: true
        };
      case 'mcp-tool':
        return {
          serverId: '',
          toolName: '',
          parameters: {},
          execution: {
            retries: 3,
            timeout: 30000,
            caching: false
          }
        };
      case 'llm-provider':
        return {
          provider: 'openai',
          model: 'gpt-4',
          parameters: {
            temperature: 0.7,
            maxTokens: 2048
          },
          credentials: {},
          rateLimiting: {
            rpm: 60,
            tpm: 90000
          }
        };
      case 'prompt-template':
        return {
          template: {
            user: 'Please analyze: {{input}}'
          },
          variables: [],
          chaining: {
            useContext: false
          }
        };
      case 'text-analyzer':
        return {
          analysisType: 'sentiment',
          outputFormat: 'structured'
        };
      case 'vector-embedding':
        return {
          provider: 'openai',
          model: 'text-embedding-ada-002',
          dimensions: 1536
        };
      case 'rag':
        return {
          vectorStore: '',
          retrievalCount: 5,
          similarityThreshold: 0.7
        };
      case 'ai-decision':
        return {
          decisionCriteria: '',
          outputFormat: 'boolean'
        };
      case 'smart-loop':
        return {
          maxIterations: 10,
          breakCondition: ''
        };
      case 'image-analysis':
        return {
          analysisType: 'description',
          provider: 'openai'
        };
      case 'data-transformer':
        return {
          transformationType: 'format',
          inputFormat: 'json',
          outputFormat: 'json'
        };
      default:
        return {};
    }
  }

  onDragOver(event: DragEvent) {
    event.preventDefault();
    event.dataTransfer!.dropEffect = 'copy';
  }

  // Node selection and property panel integration
  selectNode(node: WorkflowNode) {
    this.workflowService.selectNode(node.id);
  }

  // Get node execution state
  getNodeExecutionState(nodeId: string): 'idle' | 'running' | 'success' | 'error' {
    const nodeStates = this.executionService.nodeExecutionStates();
    const nodeState = nodeStates.get(nodeId);
    
    if (!nodeState) {
      return 'idle';
    }

    if (nodeState.status === 'waiting') {
      return 'idle';
    }

    return nodeState.status;
  }

  // Node dragging functionality
  onNodeMouseDown(event: MouseEvent, node: WorkflowNode) {
    event.stopPropagation();
    
    if (event.button === 0) { // Left click only
      const rect = this.canvasContainer.nativeElement.getBoundingClientRect();
      const transform = this.canvasTransform();
      
      // Convert screen coordinates to canvas coordinates
      const canvasX = (event.clientX - rect.left - transform.panX) / transform.zoom;
      const canvasY = (event.clientY - rect.top - transform.panY) / transform.zoom;
      
      this.dragState.set({
        isDragging: true,
        nodeId: node.id,
        offset: {
          x: canvasX - node.position.x,
          y: canvasY - node.position.y
        }
      });
    }
  }

  onCanvasMouseDown(event: MouseEvent) {
    // Deselect node when clicking on canvas
    if (event.target === this.canvasContainer.nativeElement) {
      this.workflowService.selectNode(null);
      
      // Start panning on middle mouse, space+left click, or shift+left click
      if (event.button === 1 || 
          (event.button === 0 && event.shiftKey) ||
          (event.button === 0 && this.keyboardState().isSpacePressed)) {
        event.preventDefault();
        const transform = this.canvasTransform();
        this.panState.set({
          isPanning: true,
          startX: event.clientX,
          startY: event.clientY,
          initialPanX: transform.panX,
          initialPanY: transform.panY
        });
      }
    }
  }

  onCanvasMouseMove(event: MouseEvent) {
    const rect = this.canvasContainer.nativeElement.getBoundingClientRect();
    this.mousePosition.set({
      x: event.clientX - rect.left,
      y: event.clientY - rect.top
    });
    
    // Handle panning
    const panState = this.panState();
    if (panState.isPanning) {
      const deltaX = event.clientX - panState.startX;
      const deltaY = event.clientY - panState.startY;
      
      const transform = this.canvasTransform();
      this.canvasTransform.set({
        ...transform,
        panX: panState.initialPanX + deltaX,
        panY: panState.initialPanY + deltaY
      });
    }
  }

  onCanvasMouseUp(event: MouseEvent) {
    // Handle canvas mouse up events
    const panState = this.panState();
    if (panState.isPanning) {
      this.panState.set({
        isPanning: false,
        startX: 0,
        startY: 0,
        initialPanX: 0,
        initialPanY: 0
      });
    }
  }

  onDocumentMouseMove(event: MouseEvent) {
    const drag = this.dragState();
    if (drag.isDragging && drag.nodeId) {
      const rect = this.canvasContainer.nativeElement.getBoundingClientRect();
      const transform = this.canvasTransform();
      
      // Convert screen coordinates to canvas coordinates considering zoom and pan
      const canvasX = (event.clientX - rect.left - transform.panX) / transform.zoom;
      const canvasY = (event.clientY - rect.top - transform.panY) / transform.zoom;
      
      const newPosition = {
        x: canvasX - drag.offset.x,
        y: canvasY - drag.offset.y
      };
      
      // Use updateNode to change position
      this.workflowService.updateNode(drag.nodeId, { position: newPosition });
    }
  }

  onDocumentMouseUp(event: MouseEvent) {
    if (this.dragState().isDragging) {
      this.dragState.set({ isDragging: false, nodeId: null, offset: { x: 0, y: 0 } });
    }
    if (this.connectionState().isConnecting) {
      this.connectionState.set({ isConnecting: false, sourceNodeId: null, sourceType: null });
    }
  }

  // Connection system
  onConnectionMouseDown(event: MouseEvent, node: WorkflowNode, type: 'input' | 'output') {
    event.stopPropagation();
    
    if (type === 'output') {
      this.connectionState.set({
        isConnecting: true,
        sourceNodeId: node.id,
        sourceType: type
      });
    }
  }

  onConnectionMouseUp(event: MouseEvent, node: WorkflowNode, type: 'input' | 'output') {
    event.stopPropagation();
    
    const connState = this.connectionState();
    if (connState.isConnecting && connState.sourceNodeId && type === 'input' && connState.sourceNodeId !== node.id) {
      // Create connection using the service method signature
      this.workflowService.addConnection(connState.sourceNodeId, node.id, 'main', 'main');
    }
    
    this.connectionState.set({ isConnecting: false, sourceNodeId: null, sourceType: null });
  }

  selectConnection(connection: any) {
    console.log('Connection selected:', connection);
  }

  // Helper methods for UI
  getNodeColor(node: WorkflowNode): string {
    const nodeTypes: Record<string, string> = {
      'start': '#22C55E',
      'set': '#3B82F6', 
      'code': '#8B5CF6',
      'if': '#F59E0B',
      'json': '#06B6D4',
      'csv': '#10B981',
      'xml': '#F97316',
      'html': '#EF4444',
      'email': '#DC2626',
      'slack': '#4A154B',
      'discord': '#5865F2',
      'teams': '#6264A7',
      'google sheets': '#34A853',
      'notion': '#000000',
      'airtable': '#18BFFF',
      'trello': '#026AA7'
    };
    return nodeTypes[node.type] || '#6B7280';
  }

  getNodeIcon(node: WorkflowNode): string {
    const nodeIcons: Record<string, string> = {
      'start': '▶️',
      'set': '✏️',
      'code': '💻',
      'if': '🔀',
      'json': '📄',
      'csv': '📊',
      'xml': '🏷️',
      'html': '🌐',
      'email': '📧',
      'slack': '💬',
      'discord': '🎮',
      'teams': '👥',
      'google sheets': '📈',
      'notion': '📝',
      'airtable': '🗃️',
      'trello': '📋'
    };
    return nodeIcons[node.type] || '⚙️';
  }

  getConnectionPath(connection: any): string {
    const sourceNode = this.workflowService.workflowNodes().find(n => n.id === connection.source);
    const targetNode = this.workflowService.workflowNodes().find(n => n.id === connection.target);
    
    if (!sourceNode || !targetNode) return '';
    
    const sourceX = sourceNode.position.x + 160; // Node width
    const sourceY = sourceNode.position.y + 50; // Node center
    const targetX = targetNode.position.x;
    const targetY = targetNode.position.y + 50;
    
    const controlX1 = sourceX + 50;
    const controlX2 = targetX - 50;
    
    return `M ${sourceX} ${sourceY} C ${controlX1} ${sourceY}, ${controlX2} ${targetY}, ${targetX} ${targetY}`;
  }

  getTempConnectionPath(): string {
    const connState = this.connectionState();
    const mousePos = this.mousePosition();
    
    if (!connState.sourceNodeId || !mousePos) return '';
    
    const sourceNode = this.workflowService.workflowNodes().find(n => n.id === connState.sourceNodeId);
    if (!sourceNode) return '';
    
    const sourceX = sourceNode.position.x + 160;
    const sourceY = sourceNode.position.y + 50;
    const targetX = mousePos.x;
    const targetY = mousePos.y;
    
    const controlX1 = sourceX + 50;
    const controlX2 = targetX - 50;
    
    return `M ${sourceX} ${sourceY} C ${controlX1} ${sourceY}, ${controlX2} ${targetY}, ${targetX} ${targetY}`;
  }

  getConnectionEndPoint(connection: any): { x: number; y: number } {
    const targetNode = this.workflowService.workflowNodes().find(n => n.id === connection.target);
    if (!targetNode) return { x: 0, y: 0 };
    
    return {
      x: targetNode.position.x,
      y: targetNode.position.y + 50
    };
  }

  // Zoom and Pan Methods
  getTransformStyle(): string {
    const transform = this.canvasTransform();
    return `translate(${transform.panX}px, ${transform.panY}px) scale(${transform.zoom})`;
  }

  onWheel(event: WheelEvent): void {
    event.preventDefault();
    
    if (event.ctrlKey || event.metaKey) {
      // Zoom with Ctrl+Wheel
      const delta = -event.deltaY * 0.001;
      const newZoom = this.clampZoom(this.canvasTransform().zoom + delta);
      
      // Zoom towards mouse position
      const rect = this.canvasContainer.nativeElement.getBoundingClientRect();
      const mouseX = event.clientX - rect.left;
      const mouseY = event.clientY - rect.top;
      
      this.zoomToPoint(newZoom, mouseX, mouseY);
    } else {
      // Pan with regular wheel
      const transform = this.canvasTransform();
      this.canvasTransform.set({
        ...transform,
        panX: transform.panX - event.deltaX,
        panY: transform.panY - event.deltaY
      });
    }
  }

  zoomIn(): void {
    const newZoom = this.clampZoom(this.canvasTransform().zoom + this.ZOOM_STEP);
    this.zoomToCenter(newZoom);
  }

  zoomOut(): void {
    const newZoom = this.clampZoom(this.canvasTransform().zoom - this.ZOOM_STEP);
    this.zoomToCenter(newZoom);
  }

  resetZoom(): void {
    this.canvasTransform.set({ zoom: 1, panX: 0, panY: 0 });
  }

  fitToContent(): void {
    const nodes = this.workflowService.workflowNodes();
    if (nodes.length === 0) {
      this.resetZoom();
      return;
    }

    // Calculate bounding box of all nodes
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    
    nodes.forEach(node => {
      minX = Math.min(minX, node.position.x);
      minY = Math.min(minY, node.position.y);
      maxX = Math.max(maxX, node.position.x + 160); // node width
      maxY = Math.max(maxY, node.position.y + 80);  // node height
    });

    const contentWidth = maxX - minX;
    const contentHeight = maxY - minY;
    const containerRect = this.canvasContainer.nativeElement.getBoundingClientRect();
    
    const padding = 100;
    const scaleX = (containerRect.width - padding) / contentWidth;
    const scaleY = (containerRect.height - padding) / contentHeight;
    const zoom = this.clampZoom(Math.min(scaleX, scaleY));
    
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    
    const panX = containerRect.width / 2 - centerX * zoom;
    const panY = containerRect.height / 2 - centerY * zoom;
    
    this.canvasTransform.set({ zoom, panX, panY });
  }

  private clampZoom(zoom: number): number {
    return Math.max(this.MIN_ZOOM, Math.min(this.MAX_ZOOM, zoom));
  }

  private zoomToPoint(newZoom: number, mouseX: number, mouseY: number): void {
    const transform = this.canvasTransform();
    const oldZoom = transform.zoom;
    
    const factor = newZoom / oldZoom;
    const newPanX = mouseX - (mouseX - transform.panX) * factor;
    const newPanY = mouseY - (mouseY - transform.panY) * factor;
    
    this.canvasTransform.set({
      zoom: newZoom,
      panX: newPanX,
      panY: newPanY
    });
  }

  private zoomToCenter(newZoom: number): void {
    const rect = this.canvasContainer.nativeElement.getBoundingClientRect();
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    this.zoomToPoint(newZoom, centerX, centerY);
  }

  // Keyboard shortcuts
  // Keyboard shortcuts
  keyboardState = signal<KeyboardState>({
    isSpacePressed: false,
    ctrlPressed: false,
    shiftPressed: false
  });

  @HostListener('document:keydown', ['$event'])
  handleKeyboardDown(event: KeyboardEvent) {
    // Update keyboard state
    if (event.key === 'Control' || event.key === 'Meta') {
      this.keyboardState.set({ ...this.keyboardState(), ctrlPressed: true });
    }
    if (event.key === 'Shift') {
      this.keyboardState.set({ ...this.keyboardState(), shiftPressed: true });
    }
    
    // Handle specific shortcuts
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      this.deleteSelectedNode();
    }
    
    if (event.key === 'Escape') {
      event.preventDefault();
      this.workflowService.selectNode(null);
    }
    
    if (event.key === ' ') {
      event.preventDefault();
      this.keyboardState.set({ ...this.keyboardState(), isSpacePressed: true });
    }
    
    // Ctrl+S for save
    if ((event.ctrlKey || event.metaKey) && event.key === 's') {
      event.preventDefault();
      this.saveWorkflow();
    }
    
    // Ctrl+Z for undo (placeholder)
    if ((event.ctrlKey || event.metaKey) && event.key === 'z' && !event.shiftKey) {
      event.preventDefault();
      // TODO: Implement undo
      console.log('Undo triggered');
    }
    
    // Ctrl+Shift+Z or Ctrl+Y for redo (placeholder)
    if (((event.ctrlKey || event.metaKey) && event.key === 'z' && event.shiftKey) || 
        ((event.ctrlKey || event.metaKey) && event.key === 'y')) {
      event.preventDefault();
      // TODO: Implement redo
      console.log('Redo triggered');
    }
  }

  @HostListener('document:keyup', ['$event'])
  handleKeyboardUp(event: KeyboardEvent) {
    if (event.key === 'Control' || event.key === 'Meta') {
      this.keyboardState.set({ ...this.keyboardState(), ctrlPressed: false });
    }
    if (event.key === 'Shift') {
      this.keyboardState.set({ ...this.keyboardState(), shiftPressed: false });
    }
    if (event.key === ' ') {
      this.keyboardState.set({ ...this.keyboardState(), isSpacePressed: false });
    }
  }

  private deleteSelectedNode(): void {
    const selectedNodeId = this.workflowService.selectedNodeId();
    if (selectedNodeId) {
      const selectedNode = this.workflowService.selectedNode();
      if (selectedNode && confirm(`Are you sure you want to delete "${selectedNode.name}"?`)) {
        this.workflowService.deleteNode(selectedNodeId);
      }
    }
  }

  private saveWorkflow(): void {
    // This will be handled by the workflow service's auto-save
    // but we can add visual feedback here
    console.log('Workflow saved');
    // TODO: Add toast notification
  }

  // Get node validation errors
  getNodeValidationErrors(nodeId: string): ValidationError[] {
    return this.validationService.validateNode(nodeId);
  }

  getNodeValidationStatus(nodeId: string): 'valid' | 'warning' | 'error' {
    const errors = this.getNodeValidationErrors(nodeId);
    if (errors.some(e => e.type === 'error')) return 'error';
    if (errors.some(e => e.type === 'warning')) return 'warning';
    return 'valid';
  }

  // Smart Context Menu Methods
  onCanvasContextMenu(event: MouseEvent): void {
    event.preventDefault();
    
    const rect = this.canvasContainer.nativeElement.getBoundingClientRect();
    const position: ContextMenuPosition = {
      x: event.clientX,
      y: event.clientY
    };

    this.contextMenuPosition.set(position);
    this.contextMenuTargetNode.set(undefined);
    this.contextMenuVisible.set(true);
  }

  onNodeContextMenu(event: MouseEvent, nodeId: string): void {
    event.preventDefault();
    event.stopPropagation();
    
    const position: ContextMenuPosition = {
      x: event.clientX,
      y: event.clientY
    };

    this.contextMenuPosition.set(position);
    this.contextMenuTargetNode.set(nodeId);
    this.contextMenuVisible.set(true);
  }

  closeContextMenu(): void {
    this.contextMenuVisible.set(false);
  }

  async onSuggestionSelect(suggestion: AISuggestion): Promise<void> {
    try {
      // The AI Assistant service will handle applying the suggestion
      // This could include creating new nodes, connecting them, etc.
      console.log('Applying AI suggestion:', suggestion);
      
      // For demo purposes, we'll create a simple node if it's a next-node suggestion
      if (suggestion.type === 'next-node' && suggestion.nodeType && suggestion.position) {
        const newNode = this.workflowService.addNode(suggestion.nodeType, {
          x: suggestion.position.x - 400, // Adjust for canvas coordinates
          y: suggestion.position.y - 200
        });

        // Auto-connect if target node specified
        if (suggestion.targetNodeId) {
          this.workflowService.addConnection(suggestion.targetNodeId, newNode.id);
        }
      }
    } catch (error) {
      console.error('Failed to apply suggestion:', error);
    }
  }

  onContextNodeAdd(event: { type: string; position: ContextMenuPosition }): void {
    // Handle manual node addition from context menu
    console.log('Adding node from context menu:', event);
  }

  async onContextAction(action: string): Promise<void> {
    switch (action) {
      case 'generate-workflow':
        // Open AI workflow generation dialog
        console.log('Opening workflow generation dialog');
        break;
      case 'optimize-layout':
        this.optimizeWorkflowLayout();
        break;
      case 'analyze-workflow':
        // Trigger workflow analysis
        console.log('Analyzing workflow');
        break;
      case 'show-all-suggestions':
        // Show expanded suggestions panel
        console.log('Showing all suggestions');
        break;
    }
  }

  private optimizeWorkflowLayout(): void {
    // Simple auto-layout algorithm
    const workflow = this.workflowService.currentWorkflow();
    if (!workflow || workflow.nodes.length === 0) return;

    const nodes = workflow.nodes;
    const connections = workflow.connections;

    // Find root nodes (nodes with no incoming connections)
    const hasIncoming = new Set(connections.map((c: any) => c.target));
    const rootNodes = nodes.filter(n => !hasIncoming.has(n.id));

    // Arrange nodes in a grid starting from root nodes
    const SPACING_X = 250;
    const SPACING_Y = 150;

    // Level-based layout
    const visited = new Set<string>();
    const levels: string[][] = [];

    const assignLevel = (nodeId: string, level: number) => {
      if (visited.has(nodeId)) return;
      visited.add(nodeId);

      if (!levels[level]) levels[level] = [];
      levels[level].push(nodeId);

      // Process children
      const outgoing = connections.filter((c: any) => c.source === nodeId);
      outgoing.forEach((conn: any) => assignLevel(conn.target, level + 1));
    };

    rootNodes.forEach(node => assignLevel(node.id, 0));

    // Position nodes by level
    levels.forEach((levelNodes, levelIndex) => {
      levelNodes.forEach((nodeId, nodeIndex) => {
        const node = nodes.find(n => n.id === nodeId);
        if (node) {
          const totalInLevel = levelNodes.length;
          const startY = 100 - (totalInLevel * SPACING_Y) / 2;
          
          const newPosition = {
            x: 100 + (levelIndex * SPACING_X),
            y: startY + (nodeIndex * SPACING_Y)
          };
          
          this.workflowService.updateNode(nodeId, { position: newPosition });
        }
      });
    });

    // Center the view on the layout
    this.fitToContent();
  }
}
