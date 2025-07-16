import { Injectable } from '@angular/core';
import { MCPService } from '../mcp.service';
import { AIAnalysis, AISuggestion, AIWorkflowGeneration, AIError, AIOptimization } from './ai-assistant.types';

@Injectable({
  providedIn: 'root'
})
export class AIAssistantMCPService {
  constructor(private mcpService: MCPService) {}

  /**
   * Analyze workflow using MCP tools
   */
  async analyzeWithMCP(workflowContext: string): Promise<AIAnalysis | null> {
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
   * Generate suggestions using MCP tools
   */
  async generateSuggestionsWithMCP(fromNode: any, workflow: any, position: { x: number; y: number }): Promise<AISuggestion[]> {
    const connectedServers = this.mcpService.connectedServers();
    if (connectedServers.length === 0) {
      return [];
    }

    try {
      const suggestionTools = this.mcpService.allTools();
      const suggestionTool = suggestionTools.find((tool: any) => 
        tool.name.includes('suggest') || 
        tool.name.includes('recommend') ||
        tool.name.includes('next')
      );

      if (suggestionTool && connectedServers[0]) {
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
              fromNode,
              workflow,
              position,
              type: 'suggestions'
            }
          };

          const result = await this.mcpService.callTool(firstConnectedServer.id, toolCall);

          if (result && result.content && result.content.length > 0) {
            const content = result.content[0]?.text || '';
            try {
              const data = JSON.parse(content);
              const suggestions = this.parseSuggestionsFromMCPResponse(data.suggestions || [], position);
              return suggestions;
            } catch (error) {
              console.error('Failed to parse MCP suggestions response:', error);
              return [];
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
   * Generate workflow using MCP tools
   */
  async generateWorkflowWithMCP(description: string): Promise<AIWorkflowGeneration | null> {
    const connectedServers = this.mcpService.connectedServers();
    if (connectedServers.length === 0) {
      return null;
    }

    try {
      const generationTools = this.mcpService.allTools();
      const generationTool = generationTools.find((tool: any) => 
        tool.name.includes('generate') || 
        tool.name.includes('create') ||
        tool.name.includes('workflow')
      );

      if (generationTool && connectedServers[0]) {
        const servers = this.mcpService.servers();
        const firstConnectedServer = servers.find(server => 
          Object.keys(this.mcpService.serverStatuses()).some(statusKey => 
            statusKey === server.id && this.mcpService.serverStatuses()[statusKey]?.connected
          )
        );

        if (firstConnectedServer) {
          const toolCall = {
            id: `generation-${Date.now()}`,
            name: generationTool.name,
            arguments: {
              description,
              type: 'workflow-generation'
            }
          };

          const result = await this.mcpService.callTool(firstConnectedServer.id, toolCall);

          if (result && result.content && result.content.length > 0) {
            const content = result.content[0]?.text || '';
            return this.parseWorkflowFromMCPResponse(content, description);
          }
        }
      }

      return null;
    } catch (error) {
      console.error('MCP workflow generation failed:', error);
      throw error;
    }
  }

  private parseAnalysisFromMCPResponse(content: string, workflowContext: string): AIAnalysis {
    try {
      const data = JSON.parse(content);
      
      return {
        workflowId: 'current',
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
    } catch (error) {
      console.error('Failed to parse MCP analysis response:', error);
      throw new Error('Invalid MCP analysis response format');
    }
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

  private parseErrorsFromMCPResponse(errors: any[]): AIError[] {
    return errors.map((error, index) => ({
      id: error.id || `mcp-error-${index}`,
      nodeId: error.nodeId || '',
      severity: error.severity || 'warning',
      message: error.message || 'MCP detected an issue',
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

  private parseWorkflowFromMCPResponse(content: string, description: string): AIWorkflowGeneration {
    try {
      const data = JSON.parse(content);
      
      return {
        description: data.description || description,
        nodes: this.validateAndEnhanceNodes(data.nodes || []),
        connections: data.connections || [],
        confidence: data.confidence || 0.8
      };
    } catch (error) {
      console.error('Failed to parse MCP workflow response:', error);
      return {
        description,
        nodes: [],
        connections: [],
        confidence: 0.0
      };
    }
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
