import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class WorkflowExecutionService {
  private _isExecuting = signal(false);
  private _executionResults = signal<Record<string, any>>({});

  readonly isExecuting = this._isExecuting.asReadonly();
  readonly executionResults = this._executionResults.asReadonly();

  async executeWorkflow(nodes: any[], connections: any[]): Promise<Record<string, any>> {
    this._isExecuting.set(true);
    
    try {
      console.log('Starting workflow execution...', { nodes, connections });
      const results = await this.runWorkflowExecution(nodes);
      this._executionResults.set(results);
      return results;
    } catch (error) {
      console.error('Workflow execution failed', error);
      throw error;
    } finally {
      this._isExecuting.set(false);
    }
  }

  async testWorkflow(nodes: any[], connections: any[]): Promise<void> {
    console.log('Testing workflow with current configuration...', { nodes, connections });
    // Implement test logic
  }

  private async runWorkflowExecution(nodes: any[]): Promise<Record<string, any>> {
    // Simulate execution
    await new Promise(resolve => setTimeout(resolve, 2000));
    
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
}
