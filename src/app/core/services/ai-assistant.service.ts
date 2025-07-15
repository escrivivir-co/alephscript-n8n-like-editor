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

@Injectable({
  providedIn: 'root'
})
export class AIAssistantService {
  private readonly workflowService = inject(WorkflowService);
  private readonly mcpService = inject(MCPService);
  private readonly aiNodeService = inject(AINodeService);
  private readonly aiProvider = inject(AIProviderService);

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
   * Analyze current workflow and generate suggestions using AI
   */
  async analyzeWorkflow(workflowId?: string): Promise<AIAnalysis> {
    this._isAnalyzing.set(true);
    
    try {
      const currentWorkflow = this.workflowService.currentWorkflow();
      if (!currentWorkflow) {
        throw new Error('No active workflow to analyze');
      }

      // Prepare workflow context for AI analysis
      const workflowContext = this.serializeWorkflowForAI(currentWorkflow);
      
      const analysisPrompt = `
You are an expert workflow automation analyst. Analyze the following n8n-style workflow and provide detailed insights.

Workflow Context:
${workflowContext}

Please analyze this workflow and provide:
1. Potential errors or issues (with severity: critical, error, warning)
2. Optimization suggestions (with impact: high, medium, low and effort: low, medium, high)
3. Next node suggestions based on current flow
4. Overall complexity assessment (low, medium, high)
5. Estimated execution time in seconds

Respond in JSON format with this structure:
{
  "errors": [
    {"id": "unique-id", "nodeId": "node-id", "severity": "error", "message": "description", "suggestion": "how to fix"}
  ],
  "optimizations": [
    {"id": "unique-id", "type": "performance", "description": "optimization description", "impact": "high", "effort": "low"}
  ],
  "suggestions": [
    {"id": "unique-id", "type": "next-node", "title": "suggestion title", "description": "description", "nodeType": "suggested-node-type", "confidence": 0.8}
  ],
  "complexity": "medium",
  "estimatedExecutionTime": 15
}
`;

      const aiRequest: AIRequest = {
        prompt: analysisPrompt,
        systemPrompt: 'You are an expert workflow automation specialist who analyzes n8n workflows for optimization opportunities, potential errors, and suggests improvements.',
        maxTokens: 2000,
        temperature: 0.3
      };

      // Get AI analysis
      const aiResponse = await this.aiProvider.generateCompletion(aiRequest);
      const aiAnalysis = this.parseAIAnalysisResponse(aiResponse.content);
      
      const analysis: AIAnalysis = {
        workflowId: currentWorkflow.id,
        timestamp: new Date(),
        suggestions: aiAnalysis.suggestions || [],
        errors: aiAnalysis.errors || [],
        optimizations: aiAnalysis.optimizations || [],
        complexity: aiAnalysis.complexity || this.calculateComplexity(currentWorkflow.nodes),
        estimatedExecutionTime: aiAnalysis.estimatedExecutionTime || this.estimateExecutionTime(currentWorkflow.nodes)
      };

      // Add auto-fix functions to errors
      analysis.errors = analysis.errors.map(error => ({
        ...error,
        autoFix: this.createAutoFixFunction(error)
      }));

      // Add apply functions to optimizations
      analysis.optimizations = analysis.optimizations.map(optimization => ({
        ...optimization,
        apply: this.createOptimizationFunction(optimization)
      }));

      this._currentAnalysis.set(analysis);
      this._suggestions.set(analysis.suggestions);

      return analysis;
    } catch (error) {
      console.error('AI Analysis failed:', error);
      // Fallback to simulated analysis if AI fails
      return this.generateFallbackAnalysis();
    } finally {
      this._isAnalyzing.set(false);
    }
  }

  /**
   * Generate next node suggestions based on current context
   */
  async suggestNextNode(fromNodeId: string, position: { x: number; y: number }): Promise<AISuggestion[]> {
    const currentWorkflow = this.workflowService.currentWorkflow();
    if (!currentWorkflow) return [];

    const fromNode = currentWorkflow.nodes.find(n => n.id === fromNodeId);
    if (!fromNode) return [];

    const suggestions: AISuggestion[] = [];

    // Rule-based suggestions based on node type
    const contextualSuggestions = this.getContextualSuggestions(fromNode, currentWorkflow.nodes);
    
    // AI-powered suggestions (simulated for now, could integrate with real AI API)
    const aiSuggestions = await this.getAISuggestions(fromNode, currentWorkflow.nodes);

    return [...contextualSuggestions, ...aiSuggestions].map(suggestion => ({
      ...suggestion,
      position,
      targetNodeId: fromNodeId
    }));
  }

  /**
   * Generate workflow from natural language description using AI
   */
  async generateFromDescription(description: string): Promise<AIWorkflowGeneration> {
    this._isGenerating.set(true);
    
    try {
      const generationPrompt = `
You are an expert n8n workflow designer. Create a complete workflow from this description:

"${description}"

Available node types: trigger, http, transform, conditional, email, webhook, scheduler, ai-node, mcp-node, validation

Respond with a JSON structure containing:
{
  "description": "clear description of the generated workflow",
  "nodes": [
    {
      "type": "node-type",
      "name": "Node Name", 
      "position": {"x": number, "y": number},
      "parameters": {"key": "value"}
    }
  ],
  "connections": [
    {"source": "source-node-id", "target": "target-node-id"}
  ],
  "confidence": 0.85
}

Create a practical, executable workflow with proper node positioning (start at x:100, y:100, space nodes 200px apart horizontally).
`;

      const aiRequest: AIRequest = {
        prompt: generationPrompt,
        systemPrompt: 'You are an expert workflow automation designer who creates n8n workflows from natural language descriptions. Always respond with valid JSON.',
        maxTokens: 2000,
        temperature: 0.4
      };

      const aiResponse = await this.aiProvider.generateCompletion(aiRequest);
      const aiGeneration = this.parseAIGenerationResponse(aiResponse.content);

      // Validate and enhance the AI response
      const generation: AIWorkflowGeneration = {
        description: aiGeneration.description || description,
        nodes: this.validateAndEnhanceNodes(aiGeneration.nodes || []),
        connections: aiGeneration.connections || [],
        confidence: aiGeneration.confidence || 0.7
      };

      return generation;
    } catch (error) {
      console.error('Workflow generation failed:', error);
      // Fallback to pattern-based generation
      return this.generateFallbackWorkflow(description);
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
}
