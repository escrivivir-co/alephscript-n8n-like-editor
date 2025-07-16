import { Injectable, signal, computed, inject } from '@angular/core';
import { UndoRedoService } from './undo-redo.service';
import { WorkflowPersistenceService } from './workflow-persistence.service';
import { WorkflowImportExportService } from './workflow-import-export.service';
import { WorkflowExecutionService } from './workflow-execution.service';
import { WorkflowUtilsService } from './workflow-utils.service';
import { 
  AddNodeCommand, 
  DeleteNodeCommand, 
  UpdateNodeCommand,
  MoveNodeCommand,
  AddConnectionCommand, 
  DeleteConnectionCommand 
} from '../commands/workflow.commands';

export interface WorkflowNode {
  id: string;
  type: string;
  name: string;
  position: { x: number; y: number };
  parameters: Record<string, any>;
  connections: {
    input: string[];
    output: string[];
  };
}

export interface Workflow {
  id: string;
  name: string;
  nodes: WorkflowNode[];
  connections: Array<{
    source: string;
    target: string;
    sourceOutput?: string;
    targetInput?: string;
  }>;
  settings: Record<string, any>;
}

@Injectable({
  providedIn: 'root'
})
export class WorkflowService {
  private readonly undoRedoService = inject(UndoRedoService);
  private readonly persistenceService = inject(WorkflowPersistenceService);
  private readonly importExportService = inject(WorkflowImportExportService);
  private readonly executionService = inject(WorkflowExecutionService);
  private readonly utilsService = inject(WorkflowUtilsService);

  // Core workflow signals
  private _currentWorkflow = signal<Workflow>({
    id: 'new',
    name: 'Untitled workflow',
    nodes: [],
    connections: [],
    settings: {}
  });

  private _selectedNodeId = signal<string | null>(null);

  // Public computed signals
  currentWorkflow = this._currentWorkflow.asReadonly();
  workflowName = computed(() => this._currentWorkflow().name);
  workflowNodes = computed(() => this._currentWorkflow().nodes);
  workflowConnections = computed(() => this._currentWorkflow().connections);
  selectedNodeId = this._selectedNodeId.asReadonly();
  selectedNode = computed(() => {
    const nodeId = this._selectedNodeId();
    if (!nodeId) return null;
    return this._currentWorkflow().nodes.find(node => node.id === nodeId) || null;
  });

  // Delegated properties from focused services
  isExecuting = this.executionService.isExecuting;
  isSaving = this.persistenceService.isSaving;
  executionResults = this.executionService.executionResults;

  // Undo/Redo signals
  canUndo = this.undoRedoService.canUndo;
  canRedo = this.undoRedoService.canRedo;

  constructor() {
    // Initialize with empty workflow
  }

  // Workflow management
  updateWorkflowName(name: string): void {
    this._currentWorkflow.update(workflow => ({
      ...workflow,
      name
    }));
    this.saveWorkflow();
  }

  loadWorkflow(workflow: Workflow): void {
    this._currentWorkflow.set(workflow);
    this.clearHistory(); // Clear undo/redo history when loading new workflow
  }

  createNewWorkflow(): void {
    this._currentWorkflow.set({
      id: this.generateId(),
      name: 'Untitled workflow',
      nodes: [],
      connections: [],
      settings: {}
    });
    this._selectedNodeId.set(null);
    this.clearHistory(); // Clear undo/redo history when creating new workflow
  }

  // Node management
  addNode(type: string, position: { x: number; y: number }): WorkflowNode {
    const newNode: WorkflowNode = {
      id: this.generateId(),
      type,
      name: `${type} Node`,
      position,
      parameters: {},
      connections: { input: [], output: [] }
    };

    const command = new AddNodeCommand(this, { node: newNode });
    this.undoRedoService.executeCommand(command);
    this.saveWorkflow();
    return newNode;
  }

  updateNode(nodeId: string, updates: Partial<WorkflowNode>): void {
    const currentNode = this._currentWorkflow().nodes.find(n => n.id === nodeId);
    if (!currentNode) return;

    // For position updates (move operations), use MoveNodeCommand
    if (updates.position && Object.keys(updates).length === 1) {
      const command = new MoveNodeCommand(this, {
        nodeId,
        oldPosition: currentNode.position,
        newPosition: updates.position
      });
      this.undoRedoService.executeCommand(command);
    } else {
      // For other updates, use UpdateNodeCommand
      const command = new UpdateNodeCommand(this, {
        nodeId,
        oldData: { ...currentNode },
        newData: updates
      });
      this.undoRedoService.executeCommand(command);
    }
    
    this.saveWorkflow();
  }

  deleteNode(nodeId: string): void {
    const nodeToDelete = this._currentWorkflow().nodes.find(n => n.id === nodeId);
    if (!nodeToDelete) return;

    // Get all connections for this node
    const nodeConnections = this._currentWorkflow().connections.filter(
      conn => conn.source === nodeId || conn.target === nodeId
    );

    const command = new DeleteNodeCommand(this, {
      node: nodeToDelete,
      connections: nodeConnections
    });
    
    this.undoRedoService.executeCommand(command);
    this.saveWorkflow();
  }

  selectNode(nodeId: string | null): void {
    this._selectedNodeId.set(nodeId);
  }

  // Connection management
  addConnection(source: string, target: string, sourceOutput?: string, targetInput?: string): void {
    const connection = { source, target, sourceOutput, targetInput };
    
    const command = new AddConnectionCommand(this, { connection });
    this.undoRedoService.executeCommand(command);
    this.saveWorkflow();
  }

  removeConnection(source: string, target: string): void {
    const connection = this._currentWorkflow().connections.find(
      conn => conn.source === source && conn.target === target
    );
    
    if (!connection) return;

    const command = new DeleteConnectionCommand(this, { connection });
    this.undoRedoService.executeCommand(command);
    this.saveWorkflow();
  }

  // Execution
  async executeWorkflow(): Promise<void> {
    const workflow = this._currentWorkflow();
    await this.executionService.executeWorkflow(workflow.nodes, workflow.connections);
    await this.saveWorkflow();
  }

  async testWorkflow(): Promise<void> {
    const workflow = this._currentWorkflow();
    await this.executionService.testWorkflow(workflow.nodes, workflow.connections);
  }

  // Persistence
  private async saveWorkflow(): Promise<void> {
    await this.persistenceService.saveWorkflow(this._currentWorkflow());
  }

  private generateId(): string {
    return Math.random().toString(36).substring(2) + Date.now().toString(36);
  }

  duplicateNode(nodeId: string): WorkflowNode | null {
    const nodeToClone = this._currentWorkflow().nodes.find(node => node.id === nodeId);
    if (!nodeToClone) return null;

    // Create a duplicate with offset position and new ID
    const duplicatedNode: WorkflowNode = {
      ...this.utilsService.deepClone(nodeToClone),
      id: this.utilsService.generateId(),
      name: `${nodeToClone.name} Copy`,
      position: {
        x: nodeToClone.position.x + 20, // Offset to the right
        y: nodeToClone.position.y + 20  // Offset down
      },
      connections: { input: [], output: [] } // Reset connections
    };

    this._currentWorkflow.update(workflow => ({
      ...workflow,
      nodes: [...workflow.nodes, duplicatedNode]
    }));

    this.saveWorkflow();
    return duplicatedNode;
  }

  // Workflow management methods
  saveCurrentWorkflow(): void {
    this.persistenceService.saveCurrentWorkflow(this._currentWorkflow());
  }

  getSavedWorkflows(): Workflow[] {
    return this.persistenceService.getSavedWorkflows();
  }

  loadWorkflowById(workflowId: string): boolean {
    const workflow = this.persistenceService.loadWorkflowById(workflowId);
    if (workflow) {
      this.loadWorkflow(workflow);
      return true;
    }
    return false;
  }

  deleteWorkflow(workflowId: string): boolean {
    return this.persistenceService.deleteWorkflow(workflowId);
  }

  duplicateWorkflow(workflowId: string): Workflow | null {
    return this.persistenceService.duplicateWorkflow(workflowId);
  }

  // Import/Export functionality
  exportWorkflow(workflowId?: string): string {
    const workflow = workflowId 
      ? this.persistenceService.loadWorkflowById(workflowId)
      : this._currentWorkflow();
    
    if (!workflow) {
      throw new Error('Workflow not found');
    }

    return this.importExportService.exportWorkflow(workflow);
  }

  importWorkflow(jsonData: string): Workflow {
    const workflow = this.importExportService.importWorkflow(jsonData);
    
    // Save the imported workflow
    const savedWorkflows = this.persistenceService.getSavedWorkflows();
    savedWorkflows.push(workflow);
    
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('n8n-workflows', JSON.stringify(savedWorkflows));
    }

    return workflow;
  }

  downloadWorkflow(workflowId?: string): void {
    const workflow = workflowId 
      ? this.persistenceService.loadWorkflowById(workflowId)
      : this._currentWorkflow();
    
    if (!workflow) return;

    this.importExportService.downloadWorkflow(workflow);
  }

  // Direct methods for undo/redo system (no auto-save)
  addNodeDirect(node: WorkflowNode): void {
    this._currentWorkflow.update(workflow => ({
      ...workflow,
      nodes: [...workflow.nodes, node]
    }));
  }

  updateNodeDirect(nodeId: string, updates: Partial<WorkflowNode>): void {
    this._currentWorkflow.update(workflow => ({
      ...workflow,
      nodes: workflow.nodes.map(n =>
        n.id === nodeId ? { ...n, ...updates } : n
      )
    }));
  }

  deleteNodeDirect(nodeId: string): void {
    this._currentWorkflow.update(workflow => ({
      ...workflow,
      nodes: workflow.nodes.filter(node => node.id !== nodeId),
      connections: workflow.connections.filter(
        conn => conn.source !== nodeId && conn.target !== nodeId
      )
    }));

    if (this._selectedNodeId() === nodeId) {
      this._selectedNodeId.set(null);
    }
  }

  addConnectionDirect(source: string, target: string, sourceOutput?: string, targetInput?: string): void {
    const connection = { source, target, sourceOutput, targetInput };
    
    this._currentWorkflow.update(workflow => ({
      ...workflow,
      connections: [...workflow.connections, connection]
    }));
  }

  removeConnectionDirect(source: string, target: string): void {
    this._currentWorkflow.update(workflow => ({
      ...workflow,
      connections: workflow.connections.filter(
        conn => !(conn.source === source && conn.target === target)
      )
    }));
  }

  // Undo/Redo operations
  undo(): boolean {
    const result = this.undoRedoService.undo();
    if (result) {
      this.saveWorkflow();
    }
    return result;
  }

  redo(): boolean {
    const result = this.undoRedoService.redo();
    if (result) {
      this.saveWorkflow();
    }
    return result;
  }

  getUndoDescription(): string | null {
    return this.undoRedoService.getUndoDescription();
  }

  getRedoDescription(): string | null {
    return this.undoRedoService.getRedoDescription();
  }

  clearHistory(): void {
    this.undoRedoService.clearHistory();
  }
}
