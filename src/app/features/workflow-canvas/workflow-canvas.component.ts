import { Component, ChangeDetectionStrategy, signal, ElementRef, ViewChild, AfterViewInit, effect, PLATFORM_ID, Inject, OnDestroy } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { WorkflowService, WorkflowNode } from '../../core/services/workflow.service';
import { ExecutionService } from '../../core/services/execution.service';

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

@Component({
  selector: 'app-workflow-canvas',
  standalone: true,
  imports: [CommonModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="workflow-canvas" 
         #canvasContainer
         (drop)="onDrop($event)"
         (dragover)="onDragOver($event)"
         (mousedown)="onCanvasMouseDown($event)"
         (mousemove)="onCanvasMouseMove($event)"
         (mouseup)="onCanvasMouseUp($event)">
      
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
               (mousedown)="onNodeMouseDown($event, node)"
               (click)="selectNode(node)">
            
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
        </div>
      }
    </div>
  `,
  styles: [`
    .workflow-canvas {
      position: relative;
      width: 100%;
      height: 100%;
      background-color: var(--n8n-bg-canvas);
      overflow: hidden;
      cursor: grab;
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

    .execution-status {
      position: absolute;
      top: -8px;
      right: -8px;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      font-weight: bold;
      z-index: 10;
      
      &[data-status="running"] {
        background-color: var(--n8n-warning);
        color: white;
      }
      
      &[data-status="success"] {
        background-color: var(--n8n-success);
        color: white;
      }
      
      &[data-status="error"] {
        background-color: var(--n8n-error);
        color: white;
      }
    }

    .loading-spinner {
      width: 12px;
      height: 12px;
      border: 2px solid rgba(255, 255, 255, 0.3);
      border-radius: 50%;
      border-top-color: white;
      animation: spin 1s linear infinite;
    }

    .success-icon,
    .error-icon {
      font-size: 12px;
      line-height: 1;
    }

    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }

    @keyframes pulse-warning {
      0%, 100% {
        box-shadow: 0 0 20px rgba(255, 184, 0, 0.3);
      }
      50% {
        box-shadow: 0 0 30px rgba(255, 184, 0, 0.6);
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

  private documentMouseMoveListener?: (event: MouseEvent) => void;
  private documentMouseUpListener?: (event: MouseEvent) => void;

  constructor(
    public workflowService: WorkflowService,
    public executionService: ExecutionService,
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
      
      const position = {
        x: event.clientX - rect.left - 80,
        y: event.clientY - rect.top - 40
      };

      // Use the service's addNode method
      const newNode = this.workflowService.addNode(nodeData.name.toLowerCase(), position);
      
      // Update the node name to match the dropped node
      this.workflowService.updateNode(newNode.id, { name: nodeData.name });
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
      this.dragState.set({
        isDragging: true,
        nodeId: node.id,
        offset: {
          x: event.clientX - rect.left - node.position.x,
          y: event.clientY - rect.top - node.position.y
        }
      });
    }
  }

  onCanvasMouseDown(event: MouseEvent) {
    // Deselect node when clicking on canvas
    if (event.target === this.canvasContainer.nativeElement) {
      this.workflowService.selectNode(null);
    }
  }

  onCanvasMouseMove(event: MouseEvent) {
    const rect = this.canvasContainer.nativeElement.getBoundingClientRect();
    this.mousePosition.set({
      x: event.clientX - rect.left,
      y: event.clientY - rect.top
    });
  }

  onCanvasMouseUp(event: MouseEvent) {
    // Handle canvas mouse up events
  }

  onDocumentMouseMove(event: MouseEvent) {
    const drag = this.dragState();
    if (drag.isDragging && drag.nodeId) {
      const rect = this.canvasContainer.nativeElement.getBoundingClientRect();
      const newPosition = {
        x: event.clientX - rect.left - drag.offset.x,
        y: event.clientY - rect.top - drag.offset.y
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
}
