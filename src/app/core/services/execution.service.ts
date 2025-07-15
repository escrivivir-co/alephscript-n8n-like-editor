import { Injectable, signal, computed } from '@angular/core';
import { WorkflowService, WorkflowNode } from './workflow.service';

export interface ExecutionData {
  [nodeId: string]: {
    success: boolean;
    data: any[];
    error?: string;
    executedAt: Date;
    duration: number;
  };
}

export interface ExecutionResult {
  id: string;
  workflowId: string;
  workflowName: string;
  status: 'running' | 'success' | 'error' | 'cancelled';
  startedAt: Date;
  finishedAt?: Date;
  duration?: number;
  nodeResults: ExecutionData;
  totalNodes: number;
  successfulNodes: number;
  errorNodes: number;
}

export interface NodeExecutionState {
  nodeId: string;
  status: 'waiting' | 'running' | 'success' | 'error';
  progress?: number;
}

@Injectable({
  providedIn: 'root'
})
export class ExecutionService {
  // Execution state signals
  private _isExecuting = signal(false);
  private _currentExecution = signal<ExecutionResult | null>(null);
  private _nodeExecutionStates = signal<Map<string, NodeExecutionState>>(new Map());
  private _executionHistory = signal<ExecutionResult[]>([]);

  // Public computed signals
  isExecuting = this._isExecuting.asReadonly();
  currentExecution = this._currentExecution.asReadonly();
  nodeExecutionStates = this._nodeExecutionStates.asReadonly();
  executionHistory = this._executionHistory.asReadonly();

  constructor(private workflowService: WorkflowService) {
    this.loadExecutionHistory();
  }

  // Main execution methods
  async executeWorkflow(isTest = false): Promise<ExecutionResult> {
    if (this._isExecuting()) {
      throw new Error('Another execution is already running');
    }

    const workflow = this.workflowService.currentWorkflow();
    const nodes = workflow.nodes;
    const connections = workflow.connections;

    if (nodes.length === 0) {
      throw new Error('Cannot execute empty workflow');
    }

    // Initialize execution
    const execution: ExecutionResult = {
      id: this.generateExecutionId(),
      workflowId: workflow.id,
      workflowName: workflow.name,
      status: 'running',
      startedAt: new Date(),
      nodeResults: {},
      totalNodes: nodes.length,
      successfulNodes: 0,
      errorNodes: 0
    };

    this._isExecuting.set(true);
    this._currentExecution.set(execution);
    this.initializeNodeStates(nodes);

    try {
      // Execute workflow
      const executionOrder = this.getExecutionOrder(nodes, connections);
      await this.executeNodesInOrder(executionOrder, execution, isTest);

      // Finalize execution
      execution.status = execution.errorNodes > 0 ? 'error' : 'success';
      execution.finishedAt = new Date();
      execution.duration = execution.finishedAt.getTime() - execution.startedAt.getTime();

      this.saveExecutionToHistory(execution);
      
    } catch (error) {
      execution.status = 'error';
      execution.finishedAt = new Date();
      execution.duration = execution.finishedAt!.getTime() - execution.startedAt.getTime();
      console.error('Workflow execution failed:', error);
    } finally {
      this._isExecuting.set(false);
      this._currentExecution.set(execution);
    }

    return execution;
  }

  async testWorkflow(): Promise<ExecutionResult> {
    return this.executeWorkflow(true);
  }

  stopExecution(): void {
    if (this._isExecuting()) {
      const execution = this._currentExecution();
      if (execution) {
        execution.status = 'cancelled';
        execution.finishedAt = new Date();
        execution.duration = execution.finishedAt.getTime() - execution.startedAt.getTime();
      }
      this._isExecuting.set(false);
    }
  }

  // Node execution logic
  private async executeNodesInOrder(
    executionOrder: WorkflowNode[], 
    execution: ExecutionResult, 
    isTest: boolean
  ): Promise<void> {
    const connections = this.workflowService.currentWorkflow().connections;
    
    for (const node of executionOrder) {
      // Update node state to running
      this.updateNodeState(node.id, 'running');
      
      try {
        // Get input data from connected nodes
        const inputData = this.getNodeInputData(node, execution, connections);
        
        // Execute node
        const startTime = Date.now();
        const result = await this.executeNode(node, inputData, isTest);
        const duration = Date.now() - startTime;

        // Store results
        execution.nodeResults[node.id] = {
          success: true,
          data: result,
          executedAt: new Date(),
          duration
        };

        execution.successfulNodes++;
        this.updateNodeState(node.id, 'success');

      } catch (error) {
        // Handle node execution error
        execution.nodeResults[node.id] = {
          success: false,
          data: [],
          error: error instanceof Error ? error.message : 'Unknown error',
          executedAt: new Date(),
          duration: 0
        };

        execution.errorNodes++;
        this.updateNodeState(node.id, 'error');
      }

      // Add delay for visual feedback
      await this.delay(isTest ? 500 : 800);
    }
  }

  private async executeNode(node: WorkflowNode, inputData: any[], isTest: boolean): Promise<any[]> {
    // Mock execution based on node type
    const mockData = this.generateMockDataForNode(node, inputData, isTest);
    
    // Simulate processing time
    const processingTime = isTest ? 200 : Math.random() * 1000 + 500;
    await this.delay(processingTime);

    // Simulate occasional errors (5% chance)
    if (Math.random() < 0.05 && !isTest) {
      throw new Error(`Node "${node.name}" failed: Simulated error`);
    }

    return mockData;
  }

  // Mock data generation
  private generateMockDataForNode(node: WorkflowNode, inputData: any[], isTest: boolean): any[] {
    const generators = {
      'start': () => this.generateStartNodeData(node),
      'set': () => this.generateSetNodeData(node, inputData),
      'code': () => this.generateCodeNodeData(node, inputData),
      'if': () => this.generateIfNodeData(node, inputData),
      'json': () => this.generateJsonNodeData(node, inputData),
      'csv': () => this.generateCsvNodeData(node, inputData),
      'xml': () => this.generateXmlNodeData(node, inputData),
      'html': () => this.generateHtmlNodeData(node, inputData),
      'email': () => this.generateEmailNodeData(node, inputData),
      'slack': () => this.generateSlackNodeData(node, inputData),
      'discord': () => this.generateDiscordNodeData(node, inputData),
      'teams': () => this.generateTeamsNodeData(node, inputData),
      'google sheets': () => this.generateGoogleSheetsNodeData(node, inputData),
      'notion': () => this.generateNotionNodeData(node, inputData),
      'airtable': () => this.generateAirtableNodeData(node, inputData),
      'trello': () => this.generateTrelloNodeData(node, inputData)
    };

    const generator = generators[node.type as keyof typeof generators];
    if (generator) {
      return generator();
    }

    // Default fallback
    return [{
      nodeId: node.id,
      nodeName: node.name,
      data: { message: `Processed by ${node.name}`, timestamp: new Date().toISOString() },
      success: true
    }];
  }

  // Specific mock data generators for each node type
  private generateStartNodeData(node: WorkflowNode): any[] {
    return [{
      trigger: 'manual',
      timestamp: new Date().toISOString(),
      workflowId: this.workflowService.currentWorkflow().id,
      data: {
        message: 'Workflow started manually',
        userId: 'user_123',
        triggerData: {}
      }
    }];
  }

  private generateSetNodeData(node: WorkflowNode, inputData: any[]): any[] {
    const baseData = inputData.length > 0 ? inputData[0] : {};
    return [{
      ...baseData,
      modifiedBy: node.name,
      modifiedAt: new Date().toISOString(),
      newFields: {
        processedBy: node.id,
        customField: 'Value set by Set node',
        counter: Math.floor(Math.random() * 100)
      }
    }];
  }

  private generateCodeNodeData(node: WorkflowNode, inputData: any[]): any[] {
    return [{
      executedCode: true,
      language: node.parameters?.['language'] || 'javascript',
      result: {
        processedItems: inputData.length,
        computation: Math.random() * 1000,
        timestamp: new Date().toISOString(),
        output: `Code executed successfully in ${node.name}`
      },
      logs: [
        'Code execution started',
        `Processing ${inputData.length} input items`,
        'Code execution completed'
      ]
    }];
  }

  private generateIfNodeData(node: WorkflowNode, inputData: any[]): any[] {
    const condition = Math.random() > 0.5;
    return [{
      conditionResult: condition,
      branch: condition ? 'true' : 'false',
      evaluatedAt: new Date().toISOString(),
      inputData: inputData,
      rule: node.parameters?.['condition'] || 'random > 0.5'
    }];
  }

  private generateJsonNodeData(node: WorkflowNode, inputData: any[]): any[] {
    return [{
      parsed: true,
      jsonData: {
        id: Math.floor(Math.random() * 1000),
        name: `Generated JSON ${Date.now()}`,
        items: Array.from({length: 3}, (_, i) => ({
          id: i + 1,
          value: `Item ${i + 1}`,
          timestamp: new Date().toISOString()
        })),
        metadata: {
          source: node.name,
          parsedAt: new Date().toISOString()
        }
      }
    }];
  }

  private generateEmailNodeData(node: WorkflowNode, inputData: any[]): any[] {
    return [{
      sent: true,
      messageId: `msg_${Date.now()}`,
      to: 'user@example.com',
      subject: 'Notification from n8n workflow',
      sentAt: new Date().toISOString(),
      provider: 'SMTP',
      status: 'delivered'
    }];
  }

  private generateSlackNodeData(node: WorkflowNode, inputData: any[]): any[] {
    return [{
      sent: true,
      channel: '#general',
      messageId: `slack_${Date.now()}`,
      text: 'Message sent from n8n workflow',
      sentAt: new Date().toISOString(),
      user: 'n8n-bot'
    }];
  }

  // Utility methods
  private getExecutionOrder(nodes: WorkflowNode[], connections: any[]): WorkflowNode[] {
    // Simple topological sort - start with nodes that have no inputs
    const startNodes = nodes.filter(node => 
      !connections.some(conn => conn.target === node.id)
    );
    
    if (startNodes.length === 0) {
      // No clear start node, return nodes as-is
      return nodes;
    }

    const visited = new Set<string>();
    const result: WorkflowNode[] = [];

    const visit = (nodeId: string) => {
      if (visited.has(nodeId)) return;
      
      visited.add(nodeId);
      const node = nodes.find(n => n.id === nodeId);
      if (node) {
        result.push(node);
        
        // Visit connected nodes
        connections
          .filter(conn => conn.source === nodeId)
          .forEach(conn => visit(conn.target));
      }
    };

    startNodes.forEach(node => visit(node.id));
    
    // Add any remaining nodes
    nodes.forEach(node => {
      if (!visited.has(node.id)) {
        result.push(node);
      }
    });

    return result;
  }

  private getNodeInputData(node: WorkflowNode, execution: ExecutionResult, connections: any[]): any[] {
    const inputConnections = connections.filter(conn => conn.target === node.id);
    
    if (inputConnections.length === 0) {
      return [];
    }

    const inputData: any[] = [];
    inputConnections.forEach(conn => {
      const sourceResult = execution.nodeResults[conn.source];
      if (sourceResult && sourceResult.success) {
        inputData.push(...sourceResult.data);
      }
    });

    return inputData;
  }

  private initializeNodeStates(nodes: WorkflowNode[]): void {
    const states = new Map<string, NodeExecutionState>();
    nodes.forEach(node => {
      states.set(node.id, {
        nodeId: node.id,
        status: 'waiting'
      });
    });
    this._nodeExecutionStates.set(states);
  }

  private updateNodeState(nodeId: string, status: NodeExecutionState['status'], progress?: number): void {
    const states = new Map(this._nodeExecutionStates());
    const currentState = states.get(nodeId);
    if (currentState) {
      states.set(nodeId, {
        ...currentState,
        status,
        progress
      });
      this._nodeExecutionStates.set(states);
    }
  }

  private async delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private generateExecutionId(): string {
    return `exec_${Date.now()}_${Math.random().toString(36).substring(2)}`;
  }

  // Continue with additional mock data generators...
  private generateCsvNodeData(node: WorkflowNode, inputData: any[]): any[] {
    return [{
      parsed: true,
      csvData: [
        { id: 1, name: 'John Doe', email: 'john@example.com', department: 'Engineering' },
        { id: 2, name: 'Jane Smith', email: 'jane@example.com', department: 'Marketing' },
        { id: 3, name: 'Bob Johnson', email: 'bob@example.com', department: 'Sales' }
      ],
      rowCount: 3,
      columns: ['id', 'name', 'email', 'department'],
      parsedAt: new Date().toISOString()
    }];
  }

  private generateXmlNodeData(node: WorkflowNode, inputData: any[]): any[] {
    return [{
      parsed: true,
      xmlData: {
        root: {
          items: {
            item: [
              { id: '1', name: 'Product A', price: '99.99' },
              { id: '2', name: 'Product B', price: '149.99' }
            ]
          }
        }
      },
      parsedAt: new Date().toISOString()
    }];
  }

  private generateHtmlNodeData(node: WorkflowNode, inputData: any[]): any[] {
    return [{
      extracted: true,
      htmlData: {
        title: 'Sample Page Title',
        headings: ['Main Heading', 'Secondary Heading'],
        links: [
          { text: 'Link 1', href: 'https://example.com/1' },
          { text: 'Link 2', href: 'https://example.com/2' }
        ],
        text: 'Extracted text content from HTML'
      },
      extractedAt: new Date().toISOString()
    }];
  }

  private generateDiscordNodeData(node: WorkflowNode, inputData: any[]): any[] {
    return [{
      sent: true,
      channel: 'general',
      messageId: `discord_${Date.now()}`,
      content: 'Message sent from n8n workflow',
      sentAt: new Date().toISOString(),
      guild: 'n8n Community'
    }];
  }

  private generateTeamsNodeData(node: WorkflowNode, inputData: any[]): any[] {
    return [{
      sent: true,
      team: 'Development Team',
      channel: 'General',
      messageId: `teams_${Date.now()}`,
      content: 'Message sent from n8n workflow',
      sentAt: new Date().toISOString()
    }];
  }

  private generateGoogleSheetsNodeData(node: WorkflowNode, inputData: any[]): any[] {
    return [{
      operation: 'read',
      spreadsheetId: 'sheet_123456789',
      range: 'A1:D10',
      data: [
        ['Name', 'Email', 'Department', 'Salary'],
        ['John Doe', 'john@company.com', 'Engineering', '80000'],
        ['Jane Smith', 'jane@company.com', 'Marketing', '75000']
      ],
      rowCount: 3,
      processedAt: new Date().toISOString()
    }];
  }

  private generateNotionNodeData(node: WorkflowNode, inputData: any[]): any[] {
    return [{
      operation: 'create_page',
      pageId: `notion_${Date.now()}`,
      title: 'Page created by n8n',
      content: 'Content generated from workflow',
      createdAt: new Date().toISOString(),
      database: 'Projects Database'
    }];
  }

  private generateAirtableNodeData(node: WorkflowNode, inputData: any[]): any[] {
    return [{
      operation: 'list_records',
      baseId: 'base_123',
      tableId: 'table_456',
      records: [
        { id: 'rec1', fields: { Name: 'Task 1', Status: 'In Progress' } },
        { id: 'rec2', fields: { Name: 'Task 2', Status: 'Completed' } }
      ],
      recordCount: 2,
      retrievedAt: new Date().toISOString()
    }];
  }

  private generateTrelloNodeData(node: WorkflowNode, inputData: any[]): any[] {
    return [{
      operation: 'create_card',
      cardId: `trello_${Date.now()}`,
      name: 'Card created by n8n',
      list: 'To Do',
      board: 'Project Board',
      createdAt: new Date().toISOString(),
      url: 'https://trello.com/c/card123'
    }];
  }

  // Execution history management
  private saveExecutionToHistory(execution: ExecutionResult): void {
    const history = [...this._executionHistory()];
    history.unshift(execution); // Add to beginning
    
    // Keep only last 50 executions
    if (history.length > 50) {
      history.splice(50);
    }
    
    this._executionHistory.set(history);
    this.persistExecutionHistory(history);
  }

  private loadExecutionHistory(): void {
    try {
      if (typeof localStorage !== 'undefined') {
        const saved = localStorage.getItem('n8n-execution-history');
        if (saved) {
          const history = JSON.parse(saved);
          // Convert date strings back to Date objects
          const parsedHistory = history.map((exec: any) => ({
            ...exec,
            startedAt: new Date(exec.startedAt),
            finishedAt: exec.finishedAt ? new Date(exec.finishedAt) : undefined
          }));
          this._executionHistory.set(parsedHistory);
        }
      }
    } catch (error) {
      console.error('Error loading execution history:', error);
    }
  }

  private persistExecutionHistory(history: ExecutionResult[]): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem('n8n-execution-history', JSON.stringify(history));
      }
    } catch (error) {
      console.error('Error saving execution history:', error);
    }
  }

  // Public methods for UI
  getExecutionById(executionId: string): ExecutionResult | undefined {
    return this._executionHistory().find(exec => exec.id === executionId);
  }

  clearExecutionHistory(): void {
    this._executionHistory.set([]);
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem('n8n-execution-history');
    }
  }

  getNodeExecutionState(nodeId: string): NodeExecutionState | undefined {
    return this._nodeExecutionStates().get(nodeId);
  }
}
