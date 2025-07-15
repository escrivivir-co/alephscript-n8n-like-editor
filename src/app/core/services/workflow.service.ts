import { Injectable, signal, computed, inject } from '@angular/core';
import { UndoRedoService } from './undo-redo.service';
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

  // Core workflow signals
  private _currentWorkflow = signal<Workflow>({
    id: 'new',
    name: 'Untitled workflow',
    nodes: [],
    connections: [],
    settings: {}
  });

  private _selectedNodeId = signal<string | null>(null);
  private _isExecuting = signal(false);
  private _isSaving = signal(false);
  private _executionResults = signal<Record<string, any>>({});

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
  isExecuting = this._isExecuting.asReadonly();
  isSaving = this._isSaving.asReadonly();
  executionResults = this._executionResults.asReadonly();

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
    this._isExecuting.set(true);
    
    try {
      // Simulate workflow execution
      const results = await this.runWorkflowExecution();
      this._executionResults.set(results);
      console.log('Workflow executed successfully', results);
    } catch (error) {
      console.error('Workflow execution failed', error);
    } finally {
      this._isExecuting.set(false);
    }
  }

  async testWorkflow(): Promise<void> {
    console.log('Testing workflow with current configuration...');
    // Implement test logic
  }

  // Persistence
  private async saveWorkflow(): Promise<void> {
    this._isSaving.set(true);
    
    try {
      // Simulate save operation
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Save to localStorage for now
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('current-workflow', JSON.stringify(this._currentWorkflow()));
      }
      
    } catch (error) {
      console.error('Failed to save workflow', error);
    } finally {
      this._isSaving.set(false);
    }
  }

  private async runWorkflowExecution(): Promise<Record<string, any>> {
    // Simulate execution
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    const nodes = this._currentWorkflow().nodes;
    const results: Record<string, any> = {};
    
    nodes.forEach(node => {
      results[node.id] = {
        success: true,
        data: { message: `Node ${node.name} executed successfully` },
        executedAt: new Date().toISOString()
      };
    });
    
    return results;
  }

  private generateId(): string {
    return Math.random().toString(36).substring(2) + Date.now().toString(36);
  }

  duplicateNode(nodeId: string): WorkflowNode | null {
    const nodeToClone = this._currentWorkflow().nodes.find(node => node.id === nodeId);
    if (!nodeToClone) return null;

    // Create a duplicate with offset position and new ID
    const duplicatedNode: WorkflowNode = {
      ...nodeToClone,
      id: this.generateId(),
      name: `${nodeToClone.name} Copy`,
      position: {
        x: nodeToClone.position.x + 20, // Offset to the right
        y: nodeToClone.position.y + 20  // Offset down
      },
      parameters: { ...nodeToClone.parameters }, // Deep copy parameters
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
    const workflow = this._currentWorkflow();
    if (workflow.name === 'Untitled workflow') {
      workflow.name = `Workflow ${Date.now()}`;
    }
    
    const savedWorkflows = this.getSavedWorkflows();
    const existingIndex = savedWorkflows.findIndex(w => w.id === workflow.id);
    
    if (existingIndex >= 0) {
      savedWorkflows[existingIndex] = { ...workflow };
    } else {
      savedWorkflows.push({ ...workflow });
    }
    
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem('n8n-workflows', JSON.stringify(savedWorkflows));
    }
    this._isSaving.set(true);
    
    // Simulate saving time
    setTimeout(() => {
      this._isSaving.set(false);
    }, 1000);
  }

  getSavedWorkflows(): Workflow[] {
    try {
      if (typeof localStorage !== 'undefined') {
        const saved = localStorage.getItem('n8n-workflows');
        return saved ? JSON.parse(saved) : [];
      }
      return [];
    } catch (error) {
      console.error('Error loading workflows:', error);
      return [];
    }
  }

  loadWorkflowById(workflowId: string): boolean {
    const savedWorkflows = this.getSavedWorkflows();
    const workflow = savedWorkflows.find(w => w.id === workflowId);
    
    if (workflow) {
      this.loadWorkflow(workflow);
      return true;
    }
    return false;
  }

  deleteWorkflow(workflowId: string): boolean {
    const savedWorkflows = this.getSavedWorkflows();
    const filteredWorkflows = savedWorkflows.filter(w => w.id !== workflowId);
    
    if (filteredWorkflows.length !== savedWorkflows.length) {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('n8n-workflows', JSON.stringify(filteredWorkflows));
      }
      return true;
    }
    return false;
  }

  duplicateWorkflow(workflowId: string): Workflow | null {
    const savedWorkflows = this.getSavedWorkflows();
    const workflow = savedWorkflows.find(w => w.id === workflowId);
    
    if (workflow) {
      const duplicated: Workflow = {
        ...workflow,
        id: this.generateId(),
        name: `${workflow.name} Copy`,
        nodes: workflow.nodes.map(node => ({
          ...node,
          id: this.generateId(),
          position: {
            x: node.position.x + 20,
            y: node.position.y + 20
          }
        })),
        connections: [] // Reset connections for simplicity
      };
      
      savedWorkflows.push(duplicated);
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('n8n-workflows', JSON.stringify(savedWorkflows));
      }
      return duplicated;
    }
    return null;
  }

  // Import/Export functionality
  exportWorkflow(workflowId?: string): string {
    const workflow = workflowId 
      ? this.getSavedWorkflows().find(w => w.id === workflowId)
      : this._currentWorkflow();
    
    if (!workflow) {
      throw new Error('Workflow not found');
    }

    const exportData = {
      ...workflow,
      exportedAt: new Date().toISOString(),
      version: '1.0.0'
    };

    return JSON.stringify(exportData, null, 2);
  }

  importWorkflow(jsonData: string): Workflow {
    try {
      const importedData = JSON.parse(jsonData);
      
      // Validate basic structure
      if (!importedData.name || !Array.isArray(importedData.nodes) || !Array.isArray(importedData.connections)) {
        throw new Error('Invalid workflow format');
      }

      const workflow: Workflow = {
        id: this.generateId(),
        name: `${importedData.name} (Imported)`,
        nodes: importedData.nodes.map((node: any) => ({
          ...node,
          id: this.generateId() // Generate new IDs to avoid conflicts
        })),
        connections: importedData.connections || [],
        settings: importedData.settings || {}
      };

      // Save the imported workflow
      const savedWorkflows = this.getSavedWorkflows();
      savedWorkflows.push(workflow);
      
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('n8n-workflows', JSON.stringify(savedWorkflows));
      }

      return workflow;
    } catch (error) {
      throw new Error('Failed to import workflow: Invalid JSON format');
    }
  }

  downloadWorkflow(workflowId?: string): void {
    try {
      const jsonData = this.exportWorkflow(workflowId);
      const workflow = workflowId 
        ? this.getSavedWorkflows().find(w => w.id === workflowId)
        : this._currentWorkflow();
      
      if (!workflow) return;

      const blob = new Blob([jsonData], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${workflow.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to download workflow:', error);
    }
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
