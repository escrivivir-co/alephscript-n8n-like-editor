import { Injectable, signal, computed, inject } from '@angular/core';
import { WorkflowService, WorkflowNode } from './workflow.service';
import { MCPService } from './mcp.service';
import { AINodeService } from './ai-node.service';
import { AIProviderService } from '../ai/ai-provider.service';
import { AIRequest } from '../ai/ai-providers';

export interface NodeConnection {
  source: string;
  target: string;
  sourceOutput?: string;
  targetInput?: string;
}

export interface AISuggestion {
  id: string;
  type: 'next-node' | 'optimization' | 'error-prevention' | 'completion';
  title: string;
  description: string;
  confidence: number; // 0-1
  nodeType?: string;
  position?: { x: number; y: number };
  targetNodeId?: string;
  action?: () => void;
  preview?: string;
}

export interface AIAnalysis {
  workflowId: string;
  timestamp: Date;
  suggestions: AISuggestion[];
  errors: AIError[];
  optimizations: AIOptimization[];
  complexity: 'low' | 'medium' | 'high';
  estimatedExecutionTime: number;
  metadata?: {
    source?: 'mcp' | 'direct' | 'local' | 'fallback';
    isReal?: boolean;
    toolUsed?: string;
    serverId?: string;
    timestamp?: Date;
    fallbackUsed?: boolean;
  };
}

export interface AIError {
  id: string;
  nodeId: string;
  severity: 'warning' | 'error' | 'critical';
  message: string;
  suggestion?: string;
  autoFix?: () => void;
}

export interface AIOptimization {
  id: string;
  type: 'performance' | 'cost' | 'reliability' | 'maintainability';
  description: string;
  impact: 'low' | 'medium' | 'high';
  effort: 'low' | 'medium' | 'high';
  apply?: () => void;
}

export interface AIWorkflowGeneration {
  description: string;
  nodes: Partial<WorkflowNode>[];
  connections: NodeConnection[];
  confidence: number;
}

export interface AIAssistantConfig {
  preferMCP: boolean;
  fallbackToAI: boolean;
  fallbackToMCP: boolean;
  directAIProvider: string;
  mcpTimeout: number;
  directAITimeout: number;
}

@Injectable({
  providedIn: 'root'
})
export class AIAssistantService {
  private readonly workflowService = inject(WorkflowService);
  private readonly mcpService = inject(MCPService);
  private readonly aiNodeService = inject(AINodeService);
  private readonly aiProvider = inject(AIProviderService);

  // Configuration signals for dual-mode AI
  private readonly _config = signal<AIAssistantConfig>({
    preferMCP: true,
    fallbackToAI: true,
    fallbackToMCP: true,
    directAIProvider: 'openai',
    mcpTimeout: 10000,
    directAITimeout: 15000
  });

  // Signals for AI state
  private readonly _isAnalyzing = signal(false);
  private readonly _currentAnalysis = signal<AIAnalysis | null>(null);
  private readonly _suggestions = signal<AISuggestion[]>([]);
  private readonly _isGenerating = signal(false);

  // Computed signals
  readonly isAnalyzing = this._isAnalyzing.asReadonly();
  readonly currentAnalysis = this._currentAnalysis.asReadonly();
  readonly suggestions = this._suggestions.asReadonly();
  readonly isGenerating = this._isGenerating.asReadonly();
  readonly config = this._config.asReadonly();

  // Computed signals for MCP capabilities
  readonly hasMCPCapabilities = computed(() => {
    const connectedServers = this.mcpService.connectedServers();
    return connectedServers.length > 0;
  });

  readonly hasDirectAICapabilities = computed(() => {
    // Always true if AI provider service is available
    return true;
  });

  // High-priority suggestions (errors and critical optimizations)
  readonly criticalSuggestions = computed(() => 
    this.suggestions().filter(s => 
      s.type === 'error-prevention' || 
      (s.type === 'optimization' && s.confidence > 0.8)
    )
  );

  // Node-specific suggestions
  readonly nodeSuggestions = computed(() => 
    this.suggestions().filter(s => s.type === 'next-node')
  );

  /**
   * Analyze current workflow and generate suggestions using dual-mode AI (MCP + Direct AI)
   */
  async analyzeWorkflow(workflowId?: string): Promise<AIAnalysis> {
    this._isAnalyzing.set(true);
    
    try {
      const currentWorkflow = this.workflowService.currentWorkflow();
      if (!currentWorkflow) {
        throw new Error('No active workflow to analyze');
      }

      // Prepare workflow context for analysis
      const workflowContext = this.serializeWorkflowForAI(currentWorkflow);
      const config = this._config();
      
      // Try MCP first if preferred and available
      if (config.preferMCP && this.hasMCPCapabilities()) {
        try {
          const mcpAnalysis = await this.analyzeWithMCP(workflowContext);
          if (mcpAnalysis) {
            this._currentAnalysis.set(mcpAnalysis);
            this._suggestions.set(mcpAnalysis.suggestions);
            return mcpAnalysis;
          }
        } catch (mcpError) {
          console.warn('MCP analysis failed:', mcpError);
          if (!config.fallbackToAI) {
            throw mcpError;
          }
        }
      }
      
      // Try Direct AI if MCP failed or not preferred
      if (this.hasDirectAICapabilities()) {
        try {
          const directAnalysis = await this.analyzeWithDirectAI(workflowContext);
          if (directAnalysis) {
            this._currentAnalysis.set(directAnalysis);
            this._suggestions.set(directAnalysis.suggestions);
            return directAnalysis;
          }
        } catch (aiError) {
          console.warn('Direct AI analysis failed:', aiError);
          if (!config.fallbackToMCP && this.hasMCPCapabilities()) {
            throw aiError;
          }
        }
      }
      
      // Final fallback to local analysis
      return this.generateFallbackAnalysis();
      
    } catch (error) {
      console.error('All AI analysis methods failed:', error);
      return this.generateFallbackAnalysis();
    } finally {
      this._isAnalyzing.set(false);
    }
  }

  /**
   * Generate next node suggestions based on current context using dual-mode AI
   */
  async suggestNextNode(fromNodeId: string, position: { x: number; y: number }): Promise<AISuggestion[]> {
    const currentWorkflow = this.workflowService.currentWorkflow();
    if (!currentWorkflow) return [];

    const fromNode = currentWorkflow.nodes.find(n => n.id === fromNodeId);
    if (!fromNode) return [];

    const config = this._config();
    
    // Try MCP first if preferred and available
    if (config.preferMCP && this.hasMCPCapabilities()) {
      try {
        const mcpSuggestions = await this.generateSuggestionsWithMCP(fromNode, currentWorkflow, position);
        if (mcpSuggestions.length > 0) {
          return mcpSuggestions;
        }
      } catch (error) {
        console.warn('MCP suggestions failed:', error);
        if (!config.fallbackToAI) {
          throw error;
        }
      }
    }

    // Try Direct AI if MCP failed or not preferred
    if (this.hasDirectAICapabilities()) {
      try {
        const aiSuggestions = await this.generateSuggestionsWithDirectAI(fromNode, currentWorkflow, position);
        if (aiSuggestions.length > 0) {
          return aiSuggestions;
        }
      } catch (error) {
        console.warn('Direct AI suggestions failed:', error);
      }
    }

    // Fallback to local rule-based suggestions
    const contextualSuggestions = this.getContextualSuggestions(fromNode, currentWorkflow.nodes);
    const aiSuggestions = await this.getAISuggestions(fromNode, currentWorkflow.nodes);

    return [...contextualSuggestions, ...aiSuggestions].map(suggestion => ({
      ...suggestion,
      position,
      targetNodeId: fromNodeId
    }));
  }

  /**
   * Generate workflow from natural language description using dual-mode AI
   */
  async generateFromDescription(description: string): Promise<AIWorkflowGeneration> {
    this._isGenerating.set(true);
    
    try {
      const config = this._config();
      
      // Try MCP first if preferred and available
      if (config.preferMCP && this.hasMCPCapabilities()) {
        try {
          const mcpWorkflow = await this.generateWorkflowWithMCP(description);
          if (mcpWorkflow) {
            return mcpWorkflow;
          }
        } catch (error) {
          console.warn('MCP workflow generation failed:', error);
          if (!config.fallbackToAI) {
            throw error;
          }
        }
      }

      // Try Direct AI if MCP failed or not preferred
      if (this.hasDirectAICapabilities()) {
        try {
          const aiWorkflow = await this.generateWorkflowWithDirectAI(description);
          if (aiWorkflow) {
            return aiWorkflow;
          }
        } catch (error) {
          console.warn('Direct AI workflow generation failed:', error);
        }
      }

      // Fallback to local pattern matching
      return this.generateFallbackWorkflow(description);
      
    } catch (error) {
      console.error('All workflow generation methods failed:', error);
      
      // Final fallback - very basic workflow
      return {
        description: `Basic workflow for: ${description}`,
        nodes: [
          { type: 'trigger', name: 'Start', position: { x: 100, y: 100 } },
          { type: 'transform', name: 'Process', position: { x: 300, y: 100 } }
        ],
        connections: [{ source: 'trigger', target: 'transform' }],
        confidence: 0.3
      };
    } finally {
      this._isGenerating.set(false);
    }
  }

  /**
   * Apply an AI suggestion
   */
  async applySuggestion(suggestion: AISuggestion): Promise<void> {
    if (suggestion.action) {
      suggestion.action();
    } else {
      // Default action based on suggestion type
      switch (suggestion.type) {
        case 'next-node':
          if (suggestion.nodeType && suggestion.position && suggestion.targetNodeId) {
            await this.createSuggestedNode(suggestion);
          }
          break;
        // Add more default actions as needed
      }
    }
  }

  /**
   * Configure AI Assistant mode preferences (MCP vs Direct AI)
   */
  configureAssistantMode(config: {
    preferMCP?: boolean;
    fallbackToAI?: boolean;
    fallbackToMCP?: boolean;
    directAIProvider?: string;
  }): void {
    this._config.update(current => ({
      ...current,
      preferMCP: config.preferMCP ?? current.preferMCP,
      fallbackToAI: config.fallbackToAI ?? current.fallbackToAI,
      fallbackToMCP: config.fallbackToMCP ?? current.fallbackToMCP,
      directAIProvider: config.directAIProvider || current.directAIProvider
    }));
  }

  /**
   * Get current AI Assistant configuration
   */
  getAssistantConfiguration() {
    return this._config();
  }

  /**
   * Check available AI capabilities
   */
  getAICapabilities() {
    return {
      mcp: this.hasMCPCapabilities(),
      direct: this.hasDirectAICapabilities(),
      capabilities: {
        analysis: true,
        suggestions: true,
        generation: true,
        optimization: true
      }
    };
  }

  // Private helper methods

  private calculateComplexity(nodes: WorkflowNode[]): 'low' | 'medium' | 'high' {
    const nodeCount = nodes.length;
    const connectionCount = this.workflowService.workflowConnections().length;
    const conditionalNodes = nodes.filter(n => n.type === 'conditional').length;
    
    const complexityScore = nodeCount + (connectionCount * 0.5) + (conditionalNodes * 2);
    
    if (complexityScore < 5) return 'low';
    if (complexityScore < 15) return 'medium';
    return 'high';
  }

  private estimateExecutionTime(nodes: WorkflowNode[]): number {
    // Estimate in seconds based on node types and complexity
    return nodes.reduce((time, node) => {
      switch (node.type) {
        case 'ai-node': return time + 5; // AI nodes take longer
        case 'http': return time + 2;
        case 'delay': return time + (node.parameters['delay'] || 1);
        default: return time + 0.5;
      }
    }, 0);
  }

  private async generateSuggestions(nodes: WorkflowNode[]): Promise<AISuggestion[]> {
    const suggestions: AISuggestion[] = [];

    // Check for incomplete workflows
    if (nodes.length === 1) {
      suggestions.push({
        id: 'first-connection',
        type: 'next-node',
        title: 'Add next step',
        description: 'Your workflow needs at least one more node to be functional',
        confidence: 0.9,
        nodeType: 'http'
      });
    }

    // Check for disconnected nodes
    const disconnectedNodes = this.findDisconnectedNodes(nodes);
    disconnectedNodes.forEach(node => {
      suggestions.push({
        id: `connect-${node.id}`,
        type: 'completion',
        title: 'Connect isolated node',
        description: `Node "${node.name}" is not connected to the workflow`,
        confidence: 0.8,
        targetNodeId: node.id
      });
    });

    // Suggest error handling
    const nodesWithoutErrorHandling = nodes.filter(n => 
      n.type === 'http' && !this.hasErrorHandling(n, nodes)
    );
    
    nodesWithoutErrorHandling.forEach(node => {
      suggestions.push({
        id: `error-handling-${node.id}`,
        type: 'optimization',
        title: 'Add error handling',
        description: `Consider adding error handling after "${node.name}"`,
        confidence: 0.7,
        targetNodeId: node.id
      });
    });

    return suggestions;
  }

  private async detectPotentialErrors(nodes: WorkflowNode[]): Promise<AIError[]> {
    const errors: AIError[] = [];

    nodes.forEach(node => {
      // Check for missing required configurations
      if (node.type === 'http' && !node.parameters['url']) {
        errors.push({
          id: `missing-url-${node.id}`,
          nodeId: node.id,
          severity: 'error',
          message: 'HTTP node is missing URL configuration',
          suggestion: 'Please configure the URL in the node properties'
        });
      }

      // Check for potential infinite loops
      if (this.detectPotentialLoop(node, nodes)) {
        errors.push({
          id: `potential-loop-${node.id}`,
          nodeId: node.id,
          severity: 'warning',
          message: 'Potential infinite loop detected',
          suggestion: 'Add loop exit conditions or limit iterations'
        });
      }
    });

    return errors;
  }

  private async generateOptimizations(nodes: WorkflowNode[]): Promise<AIOptimization[]> {
    const optimizations: AIOptimization[] = [];

    // Suggest parallel execution opportunities
    const parallelizableNodes = this.findParallelizableNodes(nodes);
    if (parallelizableNodes.length > 1) {
      optimizations.push({
        id: 'parallel-execution',
        type: 'performance',
        description: `${parallelizableNodes.length} nodes could be executed in parallel`,
        impact: 'high',
        effort: 'medium'
      });
    }

    // Suggest caching opportunities
    const cachingCandidates = nodes.filter(n => 
      n.type === 'http' && this.isCachingCandidate(n)
    );
    
    if (cachingCandidates.length > 0) {
      optimizations.push({
        id: 'add-caching',
        type: 'performance',
        description: `${cachingCandidates.length} HTTP requests could benefit from caching`,
        impact: 'medium',
        effort: 'low'
      });
    }

    return optimizations;
  }

  private getContextualSuggestions(fromNode: WorkflowNode, allNodes: WorkflowNode[]): AISuggestion[] {
    const suggestions: AISuggestion[] = [];

    switch (fromNode.type) {
      case 'trigger':
        suggestions.push(
          {
            id: 'trigger-to-http',
            type: 'next-node',
            title: 'HTTP Request',
            description: 'Make an HTTP request to fetch or send data',
            confidence: 0.8,
            nodeType: 'http'
          },
          {
            id: 'trigger-to-condition',
            type: 'next-node',
            title: 'Conditional Logic',
            description: 'Add decision logic to your workflow',
            confidence: 0.6,
            nodeType: 'conditional'
          }
        );
        break;

      case 'http':
        suggestions.push(
          {
            id: 'http-to-transform',
            type: 'next-node',
            title: 'Transform Data',
            description: 'Process the HTTP response data',
            confidence: 0.7,
            nodeType: 'transform'
          },
          {
            id: 'http-to-condition',
            type: 'next-node',
            title: 'Check Response',
            description: 'Add conditional logic based on response',
            confidence: 0.6,
            nodeType: 'conditional'
          }
        );
        break;

      case 'ai-node':
        suggestions.push(
          {
            id: 'ai-to-transform',
            type: 'next-node',
            title: 'Process AI Output',
            description: 'Transform or validate the AI response',
            confidence: 0.8,
            nodeType: 'transform'
          }
        );
        break;
    }

    return suggestions;
  }

  private async getAISuggestions(fromNode: WorkflowNode, allNodes: WorkflowNode[]): Promise<AISuggestion[]> {
    // This would integrate with actual AI service
    // For now, return smart rule-based suggestions
    const suggestions: AISuggestion[] = [];

    // Analyze workflow patterns and suggest improvements
    const workflowPattern = this.analyzeWorkflowPattern(allNodes);
    
    if (workflowPattern === 'data-processing' && !this.hasValidationNode(allNodes)) {
      suggestions.push({
        id: 'add-validation',
        type: 'optimization',
        title: 'Data Validation',
        description: 'AI suggests adding data validation for reliability',
        confidence: 0.75,
        nodeType: 'validation'
      });
    }

    return suggestions;
  }

  private async parseDescriptionToWorkflow(description: string): Promise<AIWorkflowGeneration> {
    const lowerDesc = description.toLowerCase();
    
    // Simple pattern matching (could be enhanced with real NLP)
    const nodes: Partial<WorkflowNode>[] = [];
    const connections: NodeConnection[] = [];
    
    // Start with trigger
    nodes.push({
      id: 'trigger-1',
      name: 'Trigger',
      type: 'trigger',
      position: { x: 100, y: 100 }
    });

    // Detect common patterns
    if (lowerDesc.includes('email') || lowerDesc.includes('mail')) {
      nodes.push({
        id: 'email-1',
        name: 'Email',
        type: 'email',
        position: { x: 300, y: 100 }
      });
      connections.push({
        source: 'trigger-1',
        target: 'email-1'
      });
    }

    if (lowerDesc.includes('http') || lowerDesc.includes('api') || lowerDesc.includes('request')) {
      const httpNode = {
        id: 'http-1',
        name: 'HTTP Request',
        type: 'http',
        position: { x: nodes.length > 1 ? 500 : 300, y: 100 }
      };
      nodes.push(httpNode);
      
      const lastNode = nodes[nodes.length - 2];
      if (lastNode) {
        connections.push({
          source: lastNode.id!,
          target: httpNode.id!
        });
      }
    }

    if (lowerDesc.includes('transform') || lowerDesc.includes('process') || lowerDesc.includes('convert')) {
      const transformNode = {
        id: 'transform-1',
        name: 'Transform Data',
        type: 'transform',
        position: { x: nodes.length * 200 + 100, y: 100 }
      };
      nodes.push(transformNode);
      
      const lastNode = nodes[nodes.length - 2];
      if (lastNode) {
        connections.push({
          source: lastNode.id!,
          target: transformNode.id!
        });
      }
    }

    return {
      description,
      nodes,
      connections,
      confidence: 0.6 // Base confidence for pattern matching
    };
  }

  private async createSuggestedNode(suggestion: AISuggestion): Promise<void> {
    if (!suggestion.nodeType || !suggestion.position) return;

    const newNode = this.workflowService.addNode(suggestion.nodeType, suggestion.position);

    // Auto-connect if target node specified
    if (suggestion.targetNodeId) {
      this.workflowService.addConnection(suggestion.targetNodeId, newNode.id);
    }
  }

  // Helper methods for analysis
  private findDisconnectedNodes(nodes: WorkflowNode[]): WorkflowNode[] {
    const connections = this.workflowService.workflowConnections();
    const connectedNodeIds = new Set([
      ...connections.map((c: any) => c.source),
      ...connections.map((c: any) => c.target)
    ]);
    
    return nodes.filter(node => !connectedNodeIds.has(node.id));
  }

  private hasErrorHandling(node: WorkflowNode, allNodes: WorkflowNode[]): boolean {
    const connections = this.workflowService.workflowConnections();
    const outgoingConnections = connections.filter((c: any) => c.source === node.id);
    
    return outgoingConnections.some((conn: any) => {
      const targetNode = allNodes.find(n => n.id === conn.target);
      return targetNode?.type === 'error-handler';
    });
  }

  private detectPotentialLoop(node: WorkflowNode, allNodes: WorkflowNode[]): boolean {
    // Simple cycle detection - could be enhanced
    const connections = this.workflowService.workflowConnections();
    const visited = new Set<string>();
    const stack = new Set<string>();

    const hasCycle = (nodeId: string): boolean => {
      if (stack.has(nodeId)) return true;
      if (visited.has(nodeId)) return false;

      visited.add(nodeId);
      stack.add(nodeId);

      const outgoing = connections.filter((c: any) => c.source === nodeId);
      for (const conn of outgoing) {
        if (hasCycle(conn.target)) return true;
      }

      stack.delete(nodeId);
      return false;
    };

    return hasCycle(node.id);
  }

  private findParallelizableNodes(nodes: WorkflowNode[]): WorkflowNode[] {
    // Find nodes that don't depend on each other
    const connections = this.workflowService.workflowConnections();
    
    return nodes.filter((node, index) => {
      const otherNodes = nodes.filter((_, i) => i !== index);
      return otherNodes.some(other => 
        !this.hasPathBetween(node.id, other.id, connections) &&
        !this.hasPathBetween(other.id, node.id, connections)
      );
    });
  }

  private hasPathBetween(fromId: string, toId: string, connections: any[]): boolean {
    const visited = new Set<string>();
    const queue = [fromId];

    while (queue.length > 0) {
      const current = queue.shift()!;
      if (current === toId) return true;
      if (visited.has(current)) continue;

      visited.add(current);
      const outgoing = connections.filter((c: any) => c.source === current);
      queue.push(...outgoing.map((c: any) => c.target));
    }

    return false;
  }

  private isCachingCandidate(node: WorkflowNode): boolean {
    // Determine if HTTP node is suitable for caching
    return node.type === 'http' && 
           node.parameters['method'] !== 'POST' && 
           node.parameters['method'] !== 'PUT' && 
           node.parameters['method'] !== 'DELETE';
  }

  private analyzeWorkflowPattern(nodes: WorkflowNode[]): string {
    const hasTransform = nodes.some(n => n.type === 'transform');
    const hasHttp = nodes.some(n => n.type === 'http');
    const hasAI = nodes.some(n => n.type === 'ai-node');

    if (hasTransform && hasHttp) return 'data-processing';
    if (hasAI) return 'ai-workflow';
    if (hasHttp) return 'api-integration';
    return 'basic';
  }

  private hasValidationNode(nodes: WorkflowNode[]): boolean {
    return nodes.some(n => n.type === 'validation' || n.type === 'conditional');
  }

  // AI-specific helper methods

  private serializeWorkflowForAI(workflow: any): string {
    const simplified = {
      nodes: workflow.nodes.map((node: WorkflowNode) => ({
        id: node.id,
        type: node.type,
        name: node.name,
        parameters: Object.keys(node.parameters || {}).reduce((acc, key) => {
          // Only include relevant parameters, hide sensitive data
          if (!key.toLowerCase().includes('password') && !key.toLowerCase().includes('token')) {
            acc[key] = node.parameters[key];
          }
          return acc;
        }, {} as any)
      })),
      connections: this.workflowService.workflowConnections().map(conn => ({
        from: conn.source,
        to: conn.target
      }))
    };
    
    return JSON.stringify(simplified, null, 2);
  }

  private parseAIAnalysisResponse(content: string): any {
    try {
      // Try to extract JSON from the response
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      return {};
    } catch (error) {
      console.error('Failed to parse AI analysis response:', error);
      return {};
    }
  }

  private createAutoFixFunction(error: AIError): (() => void) | undefined {
    switch (error.severity) {
      case 'critical':
        return () => {
          console.log(`Auto-fixing critical error: ${error.message}`);
          // Implement specific auto-fix logic
        };
      case 'error':
        return () => {
          console.log(`Auto-fixing error: ${error.message}`);
          // Implement specific auto-fix logic
        };
      default:
        return undefined;
    }
  }

  private createOptimizationFunction(optimization: AIOptimization): (() => void) | undefined {
    return () => {
      console.log(`Applying optimization: ${optimization.description}`);
      // Implement specific optimization logic based on type
      switch (optimization.type) {
        case 'performance':
          this.applyPerformanceOptimization(optimization);
          break;
        case 'cost':
          this.applyCostOptimization(optimization);
          break;
        default:
          console.log('Generic optimization applied');
      }
    };
  }

  private applyPerformanceOptimization(optimization: AIOptimization): void {
    // Implementation for performance optimizations
    console.log('Applying performance optimization:', optimization.description);
  }

  private applyCostOptimization(optimization: AIOptimization): void {
    // Implementation for cost optimizations
    console.log('Applying cost optimization:', optimization.description);
  }

  private generateFallbackAnalysis(): AIAnalysis {
    const currentWorkflow = this.workflowService.currentWorkflow();
    if (!currentWorkflow) {
      throw new Error('No workflow available for fallback analysis');
    }

    // Generate a basic analysis without AI
    return {
      workflowId: currentWorkflow.id,
      timestamp: new Date(),
      suggestions: this.generateBasicSuggestions(currentWorkflow.nodes),
      errors: this.detectBasicErrors(currentWorkflow.nodes),
      optimizations: this.generateBasicOptimizations(currentWorkflow.nodes),
      complexity: this.calculateComplexity(currentWorkflow.nodes),
      estimatedExecutionTime: this.estimateExecutionTime(currentWorkflow.nodes)
    };
  }

  private generateBasicSuggestions(nodes: WorkflowNode[]): AISuggestion[] {
    const suggestions: AISuggestion[] = [];
    
    // Simple rule-based suggestions
    if (nodes.length === 0) {
      suggestions.push({
        id: 'start-node',
        type: 'next-node',
        title: 'Add Trigger Node',
        description: 'Every workflow needs a trigger to start execution',
        confidence: 0.9,
        nodeType: 'trigger'
      });
    }

    if (!nodes.some(n => n.type === 'trigger')) {
      suggestions.push({
        id: 'missing-trigger',
        type: 'error-prevention',
        title: 'Missing Trigger',
        description: 'Add a trigger node to start your workflow',
        confidence: 0.8
      });
    }

    return suggestions;
  }

  private detectBasicErrors(nodes: WorkflowNode[]): AIError[] {
    const errors: AIError[] = [];
    
    // Check for disconnected nodes
    const connections = this.workflowService.workflowConnections();
    const connectedNodeIds = new Set([
      ...connections.map(c => c.source),
      ...connections.map(c => c.target)
    ]);

    nodes.forEach(node => {
      if (nodes.length > 1 && !connectedNodeIds.has(node.id)) {
        errors.push({
          id: `disconnected-${node.id}`,
          nodeId: node.id,
          severity: 'warning',
          message: `Node "${node.name}" is not connected to the workflow`,
          suggestion: 'Connect this node to the workflow or remove it'
        });
      }
    });

    return errors;
  }

  private generateBasicOptimizations(nodes: WorkflowNode[]): AIOptimization[] {
    const optimizations: AIOptimization[] = [];
    
    // Suggest error handling if missing
    if (!this.hasValidationNode(nodes)) {
      optimizations.push({
        id: 'add-error-handling',
        type: 'reliability',
        description: 'Add error handling and validation nodes',
        impact: 'high',
        effort: 'low'
      });
    }

    return optimizations;
  }

  // Workflow generation helper methods

  private parseAIGenerationResponse(content: string): any {
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      return {};
    } catch (error) {
      console.error('Failed to parse AI generation response:', error);
      return {};
    }
  }

  private validateAndEnhanceNodes(nodes: any[]): Partial<WorkflowNode>[] {
    return nodes.map((node, index) => ({
      id: node.id || `generated-${Date.now()}-${index}`,
      type: node.type || 'basic',
      name: node.name || `Node ${index + 1}`,
      position: node.position || { x: 100 + (index * 200), y: 100 },
      parameters: node.parameters || {}
    }));
  }

  private generateFallbackWorkflow(description: string): AIWorkflowGeneration {
    const nodes: Partial<WorkflowNode>[] = [];
    const connections: NodeConnection[] = [];
    
    // Simple pattern matching for common workflows
    if (description.toLowerCase().includes('email')) {
      nodes.push(
        { type: 'trigger', name: 'Trigger', position: { x: 100, y: 100 } },
        { type: 'email', name: 'Send Email', position: { x: 300, y: 100 } }
      );
      connections.push({ source: 'trigger', target: 'email' });
    } else if (description.toLowerCase().includes('api') || description.toLowerCase().includes('http')) {
      nodes.push(
        { type: 'trigger', name: 'Trigger', position: { x: 100, y: 100 } },
        { type: 'http', name: 'API Call', position: { x: 300, y: 100 } }
      );
      connections.push({ source: 'trigger', target: 'http' });
    } else {
      // Default simple workflow
      nodes.push(
        { type: 'trigger', name: 'Start', position: { x: 100, y: 100 } },
        { type: 'transform', name: 'Process', position: { x: 300, y: 100 } }
      );
      connections.push({ source: 'trigger', target: 'transform' });
    }

    return {
      description: `Generated workflow based on: ${description}`,
      nodes,
      connections,
      confidence: 0.6
    };
  }

  /**
   * Parse MCP result into AI Analysis format (legacy method - now unused)
   */
  private parseAnalysisFromMCPResult(mcpResult: any, workflow?: any): AIAnalysis {
    try {
      const result = mcpResult.result;
      
      return {
        workflowId: workflow?.id || 'current',
        timestamp: new Date(),
        suggestions: this.parseSuggestionsFromMCPResponse(result.suggestions || [], undefined),
        errors: this.parseErrorsFromMCPResponse(result.errors || []),
        optimizations: this.parseOptimizationsFromMCPResponse(result.optimizations || []),
        complexity: result.complexity || 'medium',
        estimatedExecutionTime: result.estimatedExecutionTime || 0,
        metadata: {
          source: mcpResult.source || 'mcp',
          isReal: mcpResult.isReal,
          toolUsed: mcpResult.toolUsed,
          serverId: mcpResult.serverId,
          timestamp: new Date(),
          fallbackUsed: mcpResult.fallbackUsed
        }
      };
    } catch (error) {
      console.warn('Failed to parse MCP result, using default structure:', error);
      return this.generateFallbackAnalysis();
    }
  }

  /**
   * Analyze workflow using MCP tools
   */
  private async analyzeWithMCP(workflowContext: string): Promise<AIAnalysis | null> {
    const connectedServers = this.mcpService.connectedServers();
    if (connectedServers.length === 0) {
      return null;
    }

    try {
      // Try to find an analysis tool in available tools
      const analysisTools = this.mcpService.allTools();
      const analysisTool = analysisTools.find((tool: any) => 
        tool.name.includes('analyze') || 
        tool.name.includes('workflow') ||
        tool.name.includes('assistant')
      );

      if (analysisTool && connectedServers[0]) {
        // Get the first server from the servers list that matches a connected server
        const servers = this.mcpService.servers();
        const firstConnectedServer = servers.find(server => 
          Object.keys(this.mcpService.serverStatuses()).some(statusKey => 
            statusKey === server.id && this.mcpService.serverStatuses()[statusKey]?.connected
          )
        );

        if (firstConnectedServer) {
          const toolCall = {
            id: `analysis-${Date.now()}`,
            name: analysisTool.name,
            arguments: {
              workflow: workflowContext,
              type: 'analysis'
            }
          };

          const result = await this.mcpService.callTool(firstConnectedServer.id, toolCall);

          if (result && result.content && result.content.length > 0) {
            const content = result.content[0]?.text || '';
            return this.parseAnalysisFromMCPResponse(content, workflowContext);
          }
        }
      }

      return null;
    } catch (error) {
      console.error('MCP analysis failed:', error);
      throw error;
    }
  }

  /**
   * Analyze workflow using Direct AI
   */
  private async analyzeWithDirectAI(workflowContext: string): Promise<AIAnalysis | null> {
    try {
      const config = this._config();
      const aiRequest: AIRequest = {
        prompt: `Analyze this workflow and return a JSON object with:
- suggestions: Array of improvement suggestions with type, title, description, confidence
- errors: Array of potential errors with severity, message, suggestion
- optimizations: Array of optimizations with type, description, impact, effort
- complexity: 'low'|'medium'|'high'
- estimatedExecutionTime: number in seconds

Focus on practical improvements, error prevention, and performance optimizations.

Workflow:
${workflowContext}`,
        systemPrompt: 'You are an expert workflow automation assistant.',
        temperature: 0.3,
        maxTokens: 2000
      };

      const response = await this.aiProvider.generateCompletion(aiRequest);
      
      if (response && response.content) {
        const analysisData = this.parseAIAnalysisResponse(response.content);
        return this.createAnalysisFromDirectAI(analysisData, workflowContext);
      }

      return null;
    } catch (error) {
      console.error('Direct AI analysis failed:', error);
      throw error;
    }
  }

  /**
   * Generate suggestions using MCP tools
   */
  private async generateSuggestionsWithMCP(fromNode: any, workflow: any, position: { x: number; y: number }): Promise<AISuggestion[]> {
    try {
      const tools = this.mcpService.allTools();
      const suggestionTool = tools.find((tool: any) => 
        tool.name.includes('suggest') || 
        tool.name.includes('next') ||
        tool.name.includes('recommend')
      );

      if (suggestionTool) {
        const servers = this.mcpService.servers();
        const firstConnectedServer = servers.find(server => 
          Object.keys(this.mcpService.serverStatuses()).some(statusKey => 
            statusKey === server.id && this.mcpService.serverStatuses()[statusKey]?.connected
          )
        );

        if (firstConnectedServer) {
          const toolCall = {
            id: `suggestions-${Date.now()}`,
            name: suggestionTool.name,
            arguments: {
              fromNode: {
                id: fromNode.id,
                type: fromNode.type,
                name: fromNode.name
              },
              workflowContext: {
                nodes: workflow.nodes.map((n: any) => ({ id: n.id, type: n.type, name: n.name })),
                connections: this.workflowService.workflowConnections()
              },
              position
            }
          };

          const result = await this.mcpService.callTool(firstConnectedServer.id, toolCall);

          if (result && result.content && result.content.length > 0) {
            const content = result.content[0]?.text || '';
            try {
              const suggestions = JSON.parse(content);
              return this.parseSuggestionsFromMCPResponse(suggestions.suggestions || suggestions, position);
            } catch (parseError) {
              console.warn('Failed to parse MCP suggestions:', parseError);
            }
          }
        }
      }

      return [];
    } catch (error) {
      console.error('MCP suggestions failed:', error);
      return [];
    }
  }

  /**
   * Generate suggestions using Direct AI
   */
  private async generateSuggestionsWithDirectAI(fromNode: any, workflow: any, position: { x: number; y: number }): Promise<AISuggestion[]> {
    try {
      const aiRequest: AIRequest = {
        prompt: `Current node: ${fromNode.type} (${fromNode.name})
Workflow has ${workflow.nodes.length} nodes.
Suggest next nodes that would logically follow this "${fromNode.type}" node.
Return a JSON array of suggestions with: id, type, title, description, confidence, nodeType.
Focus on practical next steps that make sense for the workflow.`,
        systemPrompt: 'You are a workflow automation expert. Given a node and workflow context, suggest the next logical nodes.',
        temperature: 0.5,
        maxTokens: 1000
      };

      const response = await this.aiProvider.generateCompletion(aiRequest);
      
      if (response && response.content) {
        const suggestions = this.parseAIAnalysisResponse(response.content);
        return this.createSuggestionsFromDirectAI(suggestions, position);
      }

      return [];
    } catch (error) {
      console.error('Direct AI suggestions failed:', error);
      return [];
    }
  }

  /**
   * Generate workflow using MCP tools
   */
  private async generateWorkflowWithMCP(description: string): Promise<AIWorkflowGeneration | null> {
    try {
      const tools = this.mcpService.allTools();
      const workflowTool = tools.find((tool: any) => 
        tool.name.includes('workflow') || 
        tool.name.includes('generate') ||
        tool.name.includes('create')
      );

      if (workflowTool) {
        const servers = this.mcpService.servers();
        const firstConnectedServer = servers.find(server => 
          Object.keys(this.mcpService.serverStatuses()).some(statusKey => 
            statusKey === server.id && this.mcpService.serverStatuses()[statusKey]?.connected
          )
        );

        if (firstConnectedServer) {
          const toolCall = {
            id: `workflow-${Date.now()}`,
            name: workflowTool.name,
            arguments: {
              description,
              type: 'workflow_generation'
            }
          };

          const result = await this.mcpService.callTool(firstConnectedServer.id, toolCall);

          if (result && result.content && result.content.length > 0) {
            const content = result.content[0]?.text || '';
            try {
              const workflowData = JSON.parse(content);
              return this.parseWorkflowFromMCPResponse(workflowData, description);
            } catch (parseError) {
              console.warn('Failed to parse MCP workflow:', parseError);
            }
          }
        }
      }

      return null;
    } catch (error) {
      console.error('MCP workflow generation failed:', error);
      return null;
    }
  }

  /**
   * Generate workflow using Direct AI
   */
  private async generateWorkflowWithDirectAI(description: string): Promise<AIWorkflowGeneration | null> {
    try {
      const aiRequest: AIRequest = {
        prompt: `Create a workflow for: ${description}
Return JSON with: description, nodes (array with type, name, position), connections (array with source, target), confidence.
Available node types: trigger, http, transform, conditional, email, ai-node, validation, error-handler.
Position nodes with x: 100 + (index * 200), y: 100.`,
        systemPrompt: 'You are a workflow automation expert. Create a workflow from a description.',
        temperature: 0.4,
        maxTokens: 1500
      };

      const response = await this.aiProvider.generateCompletion(aiRequest);
      
      if (response && response.content) {
        const workflowData = this.parseAIAnalysisResponse(response.content);
        return this.createWorkflowFromDirectAI(workflowData, description);
      }

      return null;
    } catch (error) {
      console.error('Direct AI workflow generation failed:', error);
      return null;
    }
  }

  // Helper methods for parsing responses

  private parseAnalysisFromMCPResponse(data: any, workflowContext: string): AIAnalysis {
    const currentWorkflow = this.workflowService.currentWorkflow();
    
    return {
      workflowId: currentWorkflow?.id || 'current',
      timestamp: new Date(),
      suggestions: this.parseSuggestionsFromMCPResponse(data.suggestions || [], undefined),
      errors: this.parseErrorsFromMCPResponse(data.errors || []),
      optimizations: this.parseOptimizationsFromMCPResponse(data.optimizations || []),
      complexity: data.complexity || 'medium',
      estimatedExecutionTime: data.estimatedExecutionTime || 0,
      metadata: {
        source: 'mcp',
        isReal: true,
        timestamp: new Date()
      }
    };
  }

  private createAnalysisFromDirectAI(data: any, workflowContext: string): AIAnalysis {
    const currentWorkflow = this.workflowService.currentWorkflow();
    
    return {
      workflowId: currentWorkflow?.id || 'current',
      timestamp: new Date(),
      suggestions: this.createSuggestionsFromDirectAI(data.suggestions || [], undefined),
      errors: this.createErrorsFromDirectAI(data.errors || []),
      optimizations: this.createOptimizationsFromDirectAI(data.optimizations || []),
      complexity: data.complexity || 'medium',
      estimatedExecutionTime: data.estimatedExecutionTime || 0,
      metadata: {
        source: 'direct',
        isReal: true,
        timestamp: new Date()
      }
    };
  }

  private parseSuggestionsFromMCPResponse(suggestions: any[], position?: { x: number; y: number }): AISuggestion[] {
    return suggestions.map((suggestion, index) => ({
      id: suggestion.id || `mcp-suggestion-${index}`,
      type: suggestion.type || 'optimization',
      title: suggestion.title || 'MCP Suggestion',
      description: suggestion.description || '',
      confidence: suggestion.confidence || 0.5,
      nodeType: suggestion.nodeType,
      position: position || suggestion.position,
      targetNodeId: suggestion.targetNodeId,
      preview: suggestion.preview
    }));
  }

  private createSuggestionsFromDirectAI(suggestions: any[], position?: { x: number; y: number }): AISuggestion[] {
    return (suggestions || []).map((suggestion, index) => ({
      id: suggestion.id || `ai-suggestion-${index}`,
      type: suggestion.type || 'next-node',
      title: suggestion.title || 'AI Suggestion',
      description: suggestion.description || '',
      confidence: suggestion.confidence || 0.6,
      nodeType: suggestion.nodeType,
      position: position || suggestion.position,
      targetNodeId: suggestion.targetNodeId,
      preview: suggestion.preview
    }));
  }

  private parseErrorsFromMCPResponse(errors: any[]): AIError[] {
    return errors.map((error, index) => ({
      id: error.id || `mcp-error-${index}`,
      nodeId: error.nodeId || '',
      severity: error.severity || 'warning',
      message: error.message || 'MCP detected an issue',
      suggestion: error.suggestion
    }));
  }

  private createErrorsFromDirectAI(errors: any[]): AIError[] {
    return (errors || []).map((error, index) => ({
      id: error.id || `ai-error-${index}`,
      nodeId: error.nodeId || '',
      severity: error.severity || 'warning',
      message: error.message || 'AI detected an issue',
      suggestion: error.suggestion
    }));
  }

  private parseOptimizationsFromMCPResponse(optimizations: any[]): AIOptimization[] {
    return optimizations.map((opt, index) => ({
      id: opt.id || `mcp-optimization-${index}`,
      type: opt.type || 'performance',
      description: opt.description || 'MCP optimization suggestion',
      impact: opt.impact || 'medium',
      effort: opt.effort || 'medium'
    }));
  }

  private createOptimizationsFromDirectAI(optimizations: any[]): AIOptimization[] {
    return (optimizations || []).map((opt, index) => ({
      id: opt.id || `ai-optimization-${index}`,
      type: opt.type || 'performance',
      description: opt.description || 'AI optimization suggestion',
      impact: opt.impact || 'medium',
      effort: opt.effort || 'medium'
    }));
  }

  private parseWorkflowFromMCPResponse(data: any, description: string): AIWorkflowGeneration {
    return {
      description: data.description || description,
      nodes: this.validateAndEnhanceNodes(data.nodes || []),
      connections: data.connections || [],
      confidence: data.confidence || 0.8
    };
  }

  private createWorkflowFromDirectAI(data: any, description: string): AIWorkflowGeneration {
    return {
      description: data.description || description,
      nodes: this.validateAndEnhanceNodes(data.nodes || []),
      connections: data.connections || [],
      confidence: data.confidence || 0.7
    };
  }
}
