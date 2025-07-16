import { Injectable, signal, computed } from '@angular/core';
import { Workflow } from './workflow.service';

@Injectable({
  providedIn: 'root'
})
export class WorkflowPersistenceService {
  private _isSaving = signal(false);

  readonly isSaving = this._isSaving.asReadonly();

  async saveWorkflow(workflow: Workflow): Promise<void> {
    this._isSaving.set(true);
    
    try {
      // Simulate save operation
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Save to localStorage for now
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('current-workflow', JSON.stringify(workflow));
      }
      
    } catch (error) {
      console.error('Failed to save workflow', error);
      throw error;
    } finally {
      this._isSaving.set(false);
    }
  }

  saveCurrentWorkflow(workflow: Workflow): void {
    let workflowToSave = { ...workflow };
    if (workflowToSave.name === 'Untitled workflow') {
      workflowToSave.name = `Workflow ${Date.now()}`;
    }
    
    const savedWorkflows = this.getSavedWorkflows();
    const existingIndex = savedWorkflows.findIndex(w => w.id === workflowToSave.id);
    
    if (existingIndex >= 0) {
      savedWorkflows[existingIndex] = workflowToSave;
    } else {
      savedWorkflows.push(workflowToSave);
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

  loadWorkflowById(workflowId: string): Workflow | null {
    const savedWorkflows = this.getSavedWorkflows();
    return savedWorkflows.find(w => w.id === workflowId) || null;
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

  private generateId(): string {
    return Math.random().toString(36).substring(2) + Date.now().toString(36);
  }
}
