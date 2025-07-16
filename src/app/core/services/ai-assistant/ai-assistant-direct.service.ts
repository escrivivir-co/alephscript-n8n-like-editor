import { Injectable } from '@angular/core';
import { AIProviderService } from '../../ai/ai-provider.service';
import { AIRequest } from '../../ai/ai-providers';
import { AIAnalysis, AISuggestion, AIWorkflowGeneration, AIError, AIOptimization, AIAssistantConfig } from './ai-assistant.types';

@Injectable({
  providedIn: 'root'
})
export class AIAssistantDirectService {
  constructor(private aiProvider: AIProviderService) {}

  /**
   * Analyze workflow using Direct AI
   */
  async analyzeWithDirectAI(workflowContext: string, config: AIAssistantConfig): Promise<AIAnalysis | null> {
    try {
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
   * Generate suggestions using Direct AI
   */
  async generateSuggestionsWithDirectAI(fromNode: any, workflow: any, position: { x: number; y: number }): Promise<AISuggestion[]> {
    try {
      const aiRequest: AIRequest = {
        prompt: `Given a workflow node and the current workflow, suggest the next logical nodes that could be connected.

Return a JSON array of suggestions with:
- type: 'next-node'
- title: Brief descriptive name
- description: What this node does
- nodeType: The type of node to create
- confidence: 0-1 confidence score

Current node: ${JSON.stringify(fromNode)}
Workflow context: ${JSON.stringify(workflow)}
Position for new node: ${JSON.stringify(position)}`,
        systemPrompt: 'You are an expert workflow automation assistant.',
        temperature: 0.4,
        maxTokens: 1000
      };

      const response = await this.aiProvider.generateCompletion(aiRequest);
      
      if (response && response.content) {
        try {
          const suggestions = JSON.parse(response.content);
          return this.createSuggestionsFromDirectAI(suggestions, position);
        } catch (parseError) {
          console.error('Failed to parse AI suggestions response:', parseError);
          return [];
        }
      }

      return [];
    } catch (error) {
      console.error('Direct AI suggestions failed:', error);
      return [];
    }
  }

  /**
   * Generate workflow using Direct AI
   */
  async generateWorkflowWithDirectAI(description: string): Promise<AIWorkflowGeneration | null> {
    try {
      const aiRequest: AIRequest = {
        prompt: `Generate a workflow based on the following description. Return a JSON object with:
- description: Enhanced description of the workflow
- nodes: Array of nodes with id, name, type, position
- connections: Array of connections with source and target node IDs
- confidence: 0-1 confidence score

Description: ${description}

Available node types: trigger, http, email, transform, condition, webhook, delay, code, manual`,
        systemPrompt: 'You are an expert workflow automation assistant. Create practical, efficient workflows.',
        temperature: 0.3,
        maxTokens: 2000
      };

      const response = await this.aiProvider.generateCompletion(aiRequest);
      
      if (response && response.content) {
        try {
          const data = JSON.parse(response.content);
          return this.createWorkflowFromDirectAI(data, description);
        } catch (parseError) {
          console.error('Failed to parse AI workflow response:', parseError);
          return null;
        }
      }

      return null;
    } catch (error) {
      console.error('Direct AI workflow generation failed:', error);
      throw error;
    }
  }

  private parseAIAnalysisResponse(content: string): any {
    try {
      return JSON.parse(content);
    } catch (error) {
      console.error('Failed to parse AI analysis response:', error);
      // Return fallback structure
      return {
        suggestions: [],
        errors: [],
        optimizations: [],
        complexity: 'medium',
        estimatedExecutionTime: 0
      };
    }
  }

  private createAnalysisFromDirectAI(data: any, workflowContext: string): AIAnalysis {
    return {
      workflowId: 'current',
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

  private createErrorsFromDirectAI(errors: any[]): AIError[] {
    return (errors || []).map((error, index) => ({
      id: error.id || `ai-error-${index}`,
      nodeId: error.nodeId || '',
      severity: error.severity || 'warning',
      message: error.message || 'AI detected an issue',
      suggestion: error.suggestion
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

  private createWorkflowFromDirectAI(data: any, description: string): AIWorkflowGeneration {
    return {
      description: data.description || description,
      nodes: this.validateAndEnhanceNodes(data.nodes || []),
      connections: data.connections || [],
      confidence: data.confidence || 0.7
    };
  }

  private validateAndEnhanceNodes(nodes: any[]): any[] {
    return nodes.map((node, index) => ({
      id: node.id || `node-${index}`,
      name: node.name || node.type || 'Unnamed Node',
      type: node.type || 'manual',
      position: node.position || { x: index * 200 + 100, y: 100 },
      ...node
    }));
  }
}
