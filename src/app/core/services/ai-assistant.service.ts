import { Injectable, signal, computed, inject } from '@angular/core';
import { WorkflowService, WorkflowNode } from './workflow.service';
import { AINodeService } from './ai-node.service';
import { MCPService } from './mcp.service';
import { 
  AIAssistantMCPService,
  AIAssistantDirectService,
  AIAssistantAnalysisService,
  AIAssistantWorkflowGeneratorService,
  AIAnalysis,
  AISuggestion,
  AIWorkflowGeneration,
  AIAssistantConfig,
  NodeConnection
} from './ai-assistant';

// Re-export types for backward compatibility
export type {
  AIAnalysis,
  AISuggestion,
  AIWorkflowGeneration,
  AIAssistantConfig,
  NodeConnection
} from './ai-assistant';

@Injectable({
  providedIn: 'root'
})
export class AIAssistantService {
  private readonly workflowService = inject(WorkflowService);
  private readonly aiNodeService = inject(AINodeService);
  private readonly mcpServiceCore = inject(MCPService);
  private readonly mcpService = inject(AIAssistantMCPService);
  private readonly directService = inject(AIAssistantDirectService);
  private readonly analysisService = inject(AIAssistantAnalysisService);
  private readonly workflowGenerator = inject(AIAssistantWorkflowGeneratorService);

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

  // Public computed signals
  readonly config = this._config.asReadonly();
  readonly isAnalyzing = this._isAnalyzing.asReadonly();
  readonly currentAnalysis = this._currentAnalysis.asReadonly();
  readonly suggestions = this._suggestions.asReadonly();
  readonly isGenerating = this._isGenerating.asReadonly();

  // Computed properties
  readonly canAnalyze = computed(() => {
    const workflow = this.workflowService.currentWorkflow();
    return workflow && workflow.nodes.length > 0;
  });

  readonly hasAnalysis = computed(() => this._currentAnalysis() !== null);

  readonly analysisMetadata = computed(() => {
    const analysis = this._currentAnalysis();
    return analysis?.metadata || null;
  });

  readonly hasErrors = computed(() => {
    const analysis = this._currentAnalysis();
    return analysis && analysis.errors && analysis.errors.length > 0;
  });

  readonly hasOptimizations = computed(() => {
    const analysis = this._currentAnalysis();
    return analysis && analysis.optimizations && analysis.optimizations.length > 0;
  });

  readonly criticalSuggestions = computed(() => {
    const suggestions = this._suggestions();
    return suggestions.filter((s: AISuggestion) => s.type === 'error-prevention' || s.confidence > 0.8);
  });

  readonly nodeSuggestions = computed(() => {
    const suggestions = this._suggestions();
    return suggestions.filter((s: AISuggestion) => s.type === 'next-node' || s.type === 'completion');
  });

  readonly hasMCPCapabilities = computed(() => {
    // Check if MCP service has connected servers
    const connectedServers = this.mcpServiceCore.connectedServers();
    return connectedServers && connectedServers.length > 0;
  });

  readonly hasDirectAICapabilities = computed(() => {
    // Check if direct AI provider is available
    return this.directService !== null;
  });

  // Configuration methods
  updateConfig(newConfig: Partial<AIAssistantConfig>): void {
    this._config.update(config => ({ ...config, ...newConfig }));
  }

  resetConfig(): void {
    this._config.set({
      preferMCP: true,
      fallbackToAI: true,
      fallbackToMCP: true,
      directAIProvider: 'openai',
      mcpTimeout: 10000,
      directAITimeout: 15000
    });
  }

  configureAssistantMode(config: Partial<AIAssistantConfig>): void {
    this.updateConfig(config);
  }

  // Main public methods
  async analyzeWorkflow(workflowId?: string): Promise<AIAnalysis> {
    if (!this.canAnalyze()) {
      throw new Error('No workflow available to analyze');
    }

    this._isAnalyzing.set(true);
    this._currentAnalysis.set(null);

    try {
      const workflow = this.workflowService.currentWorkflow();
      if (!workflow) {
        throw new Error('No current workflow');
      }

      const workflowContext = this.buildWorkflowContext(workflow);
      const config = this._config();
      let analysis: AIAnalysis | null = null;

      // Try MCP first if preferred
      if (config.preferMCP) {
        try {
          analysis = await Promise.race([
            this.mcpService.analyzeWithMCP(workflowContext),
            this.createTimeoutPromise<AIAnalysis | null>(config.mcpTimeout)
          ]) as AIAnalysis | null;
        } catch (error) {
          console.warn('MCP analysis failed, trying fallback:', error);
          if (config.fallbackToAI) {
            analysis = await this.directService.analyzeWithDirectAI(workflowContext, config);
          }
        }
      } else {
        // Try Direct AI first
        try {
          analysis = await this.directService.analyzeWithDirectAI(workflowContext, config);
        } catch (error) {
          console.warn('Direct AI analysis failed, trying MCP fallback:', error);
          if (config.fallbackToMCP) {
            analysis = await this.mcpService.analyzeWithMCP(workflowContext);
          }
        }
      }

      // Fallback to local analysis
      if (!analysis) {
        analysis = await this.createLocalAnalysis(workflow);
      }

      this._currentAnalysis.set(analysis);
      this._suggestions.set(analysis.suggestions);

      return analysis;
    } finally {
      this._isAnalyzing.set(false);
    }
  }

  async suggestNextNode(fromNodeId: string, position: { x: number; y: number }): Promise<AISuggestion[]> {
    const workflow = this.workflowService.currentWorkflow();
    if (!workflow) {
      return [];
    }

    const fromNode = workflow.nodes.find(n => n.id === fromNodeId);
    if (!fromNode) {
      return [];
    }

    const config = this._config();
    let suggestions: AISuggestion[] = [];

    // Try MCP first if preferred
    if (config.preferMCP) {
      try {
        suggestions = await this.mcpService.generateSuggestionsWithMCP(fromNode, workflow, position);
      } catch (error) {
        console.warn('MCP suggestions failed, trying fallback:', error);
        if (config.fallbackToAI) {
          suggestions = await this.directService.generateSuggestionsWithDirectAI(fromNode, workflow, position);
        }
      }
    } else {
      // Try Direct AI first
      try {
        suggestions = await this.directService.generateSuggestionsWithDirectAI(fromNode, workflow, position);
      } catch (error) {
        console.warn('Direct AI suggestions failed, trying MCP fallback:', error);
        if (config.fallbackToMCP) {
          suggestions = await this.mcpService.generateSuggestionsWithMCP(fromNode, workflow, position);
        }
      }
    }

    // Fallback to local suggestions
    if (suggestions.length === 0) {
      suggestions = this.analysisService.getContextualSuggestions(fromNode, workflow.nodes);
    }

    this._suggestions.set(suggestions);
    return suggestions;
  }

  async generateFromDescription(description: string): Promise<AIWorkflowGeneration> {
    this._isGenerating.set(true);

    try {
      const config = this._config();
      let generation: AIWorkflowGeneration | null = null;

      // Try MCP first if preferred
      if (config.preferMCP) {
        try {
          generation = await this.mcpService.generateWorkflowWithMCP(description);
        } catch (error) {
          console.warn('MCP generation failed, trying fallback:', error);
          if (config.fallbackToAI) {
            generation = await this.directService.generateWorkflowWithDirectAI(description);
          }
        }
      } else {
        // Try Direct AI first
        try {
          generation = await this.directService.generateWorkflowWithDirectAI(description);
        } catch (error) {
          console.warn('Direct AI generation failed, trying MCP fallback:', error);
          if (config.fallbackToMCP) {
            generation = await this.mcpService.generateWorkflowWithMCP(description);
          }
        }
      }

      // Fallback to local pattern matching
      if (!generation) {
        generation = await this.workflowGenerator.parseDescriptionToWorkflow(description);
      }

      return generation;
    } finally {
      this._isGenerating.set(false);
    }
  }

  async applySuggestion(suggestion: AISuggestion): Promise<void> {
    if (suggestion.action) {
      suggestion.action();
      return;
    }

    if (suggestion.nodeType && suggestion.position) {
      await this.createSuggestedNode(suggestion);
    }
  }

  clearAnalysis(): void {
    this._currentAnalysis.set(null);
    this._suggestions.set([]);
  }

  // Private helper methods
  private buildWorkflowContext(workflow: any): string {
    return JSON.stringify({
      id: workflow.id,
      name: workflow.name,
      nodes: workflow.nodes.map((node: WorkflowNode) => ({
        id: node.id,
        name: node.name,
        type: node.type,
        parameters: node.parameters
      })),
      connections: this.workflowService.workflowConnections()
    }, null, 2);
  }

  private async createLocalAnalysis(workflow: any): Promise<AIAnalysis> {
    const suggestions = await this.analysisService.generateSuggestions(workflow.nodes);
    const errors = await this.analysisService.detectPotentialErrors(workflow.nodes);
    const optimizations = await this.analysisService.generateOptimizations(workflow.nodes);

    return {
      workflowId: workflow.id || 'current',
      timestamp: new Date(),
      suggestions,
      errors,
      optimizations,
      complexity: this.analysisService.calculateComplexity(workflow.nodes),
      estimatedExecutionTime: this.analysisService.estimateExecutionTime(workflow.nodes),
      metadata: {
        source: 'local',
        isReal: true,
        timestamp: new Date()
      }
    };
  }

  private createTimeoutPromise<T>(timeout: number): Promise<T> {
    return new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Operation timed out')), timeout);
    });
  }

  private async createSuggestedNode(suggestion: AISuggestion): Promise<void> {
    if (!suggestion.nodeType || !suggestion.position) return;

    const newNode = this.workflowService.addNode(suggestion.nodeType, suggestion.position);

    // Auto-connect if target node specified
    if (suggestion.targetNodeId) {
      this.workflowService.addConnection(suggestion.targetNodeId, newNode.id);
    }
  }
}
