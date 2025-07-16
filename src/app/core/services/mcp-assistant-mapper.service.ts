import { Injectable, signal, inject, computed } from '@angular/core';
import { MCPService } from './mcp.service';
import { AIProviderService } from '../ai/ai-provider.service';
import { AIRequest } from '../ai/ai-providers';
import { MCPTool, MCPResource, MCPPrompt } from '../types/mcp.types';

/**
 * Dual-mode AI Assistant mapper: MCP + Direct AI providers
 * Provides configurable support for both MCP tools and direct AI integration
 */
@Injectable({
  providedIn: 'root'
})
export class MCPAssistantMapperService {
  private mcpService = inject(MCPService);
  private aiProvider = inject(AIProviderService);

  // Configuration signals
  private _preferMCP = signal(true); // User preference: MCP first or Direct AI first
  private _fallbackToAI = signal(true); // Fallback to direct AI if MCP fails
  private _fallbackToMCP = signal(true); // Fallback to MCP if direct AI fails
  
  readonly preferMCP = this._preferMCP.asReadonly();
  readonly fallbackToAI = this._fallbackToAI.asReadonly();
  readonly fallbackToMCP = this._fallbackToMCP.asReadonly();

  // Capabilities tracking
  private _assistantCapabilities = signal<AssistantCapability[]>([]);
  
  readonly availableCapabilities = computed(() => this._assistantCapabilities());
  readonly hasAssistantCapabilities = computed(() => this._assistantCapabilities().length > 0);
  readonly hasMCPAssistant = computed(() => 
    this._assistantCapabilities().some(cap => cap.source === 'mcp')
  );
  readonly hasDirectAI = computed(() => 
    this._assistantCapabilities().some(cap => cap.source === 'direct')
  );

  constructor() {
    this.loadConfiguration();
    this.updateCapabilities();
    
    // Update capabilities when MCP servers change
    this.mcpService.connectedServers().forEach(() => {
      this.updateCapabilities();
    });
  }

  /**
   * Configure AI Assistant mode preferences
   */
  configureMode(config: AssistantModeConfig): void {
    this._preferMCP.set(config.preferMCP);
    this._fallbackToAI.set(config.fallbackToAI);
    this._fallbackToMCP.set(config.fallbackToMCP);
    
    // Save configuration
    this.saveConfiguration(config);
  }

  /**
   * Get current configuration
   */
  getConfiguration(): AssistantModeConfig {
    if (typeof localStorage !== 'undefined') {
      try {
        const stored = localStorage.getItem('ai-assistant-config');
        if (stored) {
          return JSON.parse(stored);
        }
      } catch (error) {
        console.warn('Failed to load AI Assistant config:', error);
      }
    }
    
    return {
      preferMCP: this._preferMCP(),
      fallbackToAI: this._fallbackToAI(),
      fallbackToMCP: this._fallbackToMCP(),
      directAIProvider: 'openai',
      mcpTimeout: 10000,
      directAITimeout: 15000
    };
  }

  /**
   * Analyze workflow using best available method (dual-mode)
   */
  async analyzeWorkflow(workflowContext: string): Promise<MCPAssistantResult> {
    const config = this.getConfiguration();
    
    if (config.preferMCP) {
      // Try MCP first, fallback to Direct AI
      try {
        if (this.hasMCPAssistant()) {
          return await this.analyzeWithMCP(workflowContext);
        }
      } catch (error) {
        console.warn('MCP workflow analysis failed:', error);
        if (config.fallbackToAI && this.hasDirectAI()) {
          console.log('Falling back to Direct AI analysis');
          return await this.analyzeWithDirectAI(workflowContext);
        }
        throw error;
      }
    } else {
      // Try Direct AI first, fallback to MCP
      try {
        if (this.hasDirectAI()) {
          return await this.analyzeWithDirectAI(workflowContext);
        }
      } catch (error) {
        console.warn('Direct AI workflow analysis failed:', error);
        if (config.fallbackToMCP && this.hasMCPAssistant()) {
          console.log('Falling back to MCP analysis');
          return await this.analyzeWithMCP(workflowContext);
        }
        throw error;
      }
    }

    throw new Error('No AI Assistant capabilities available');
  }

  /**
   * Generate workflow suggestions using dual-mode approach
   */
  async generateSuggestions(context: SuggestionContext): Promise<MCPAssistantResult> {
    const config = this.getConfiguration();
    
    if (config.preferMCP) {
      try {
        if (this.hasMCPAssistant()) {
          return await this.generateSuggestionsWithMCP(context);
        }
      } catch (error) {
        console.warn('MCP suggestion generation failed:', error);
        if (config.fallbackToAI && this.hasDirectAI()) {
          return await this.generateSuggestionsWithDirectAI(context);
        }
        throw error;
      }
    } else {
      try {
        if (this.hasDirectAI()) {
          return await this.generateSuggestionsWithDirectAI(context);
        }
      } catch (error) {
        console.warn('Direct AI suggestion generation failed:', error);
        if (config.fallbackToMCP && this.hasMCPAssistant()) {
          return await this.generateSuggestionsWithMCP(context);
        }
        throw error;
      }
    }

    throw new Error('No suggestion capabilities available');
  }

  /**
   * Generate workflow from description using dual-mode approach
   */
  async generateWorkflowFromDescription(description: string): Promise<MCPAssistantResult> {
    const config = this.getConfiguration();
    
    if (config.preferMCP) {
      try {
        if (this.hasMCPAssistant()) {
          return await this.generateWorkflowWithMCP(description);
        }
      } catch (error) {
        console.warn('MCP workflow generation failed:', error);
        if (config.fallbackToAI && this.hasDirectAI()) {
          return await this.generateWorkflowWithDirectAI(description);
        }
        throw error;
      }
    } else {
      try {
        if (this.hasDirectAI()) {
          return await this.generateWorkflowWithDirectAI(description);
        }
      } catch (error) {
        console.warn('Direct AI workflow generation failed:', error);
        if (config.fallbackToMCP && this.hasMCPAssistant()) {
          return await this.generateWorkflowWithMCP(description);
        }
        throw error;
      }
    }

    throw new Error('No workflow generation capabilities available');
  }
    const allPrompts = this.mcpService.allPrompts();
    return allPrompts
      .filter(prompt => this.isAdvisoryPrompt(prompt))
      .map(prompt => ({
        serverId: this.findServerForPrompt(prompt),
        prompt,
        advisoryType: this.categorizeAdvisoryPrompt(prompt)
      }));
  }

  /**
   * Execute workflow analysis using best available MCP tool
   */
  async analyzeWorkflow(workflowData: any): Promise<MCPAssistantResult> {
    const analysisTools = this.findWorkflowAnalysisTools();
    
    if (analysisTools.length === 0) {
      throw new Error('No MCP workflow analysis tools available');
    }

    // Try tools in order of preference
    for (const toolMapping of analysisTools.sort((a, b) => b.score - a.score)) {
      try {
        const toolCall = {
          id: `workflow-analysis-${Date.now()}`,
          name: toolMapping.tool.name,
          arguments: this.mapWorkflowDataForTool(toolMapping.tool, workflowData)
        };

        const result = await this.mcpService.callTool(toolMapping.serverId, toolCall);
        
        if (!result.isError) {
          return {
            success: true,
            assistantType: 'workflow-analysis',
            toolUsed: toolMapping.tool.name,
            serverId: toolMapping.serverId,
            result: this.parseWorkflowAnalysisResult(result.content),
            isReal: true
          };
        }
      } catch (error) {
        console.warn(`Failed to analyze workflow with tool ${toolMapping.tool.name}:`, error);
        continue;
      }
    }

    throw new Error('All MCP workflow analysis tools failed');
  }

  /**
   * Generate workflow suggestions using MCP tools
   */
  async generateWorkflowSuggestions(context: any): Promise<MCPAssistantResult> {
    const generationTools = this.findWorkflowGenerationTools();
    
    if (generationTools.length === 0) {
      throw new Error('No MCP workflow generation tools available');
    }

    for (const toolMapping of generationTools.sort((a, b) => b.score - a.score)) {
      try {
        const toolCall = {
          id: `workflow-generation-${Date.now()}`,
          name: toolMapping.tool.name,
          arguments: this.mapContextForTool(toolMapping.tool, context)
        };

        const result = await this.mcpService.callTool(toolMapping.serverId, toolCall);
        
        if (!result.isError) {
          return {
            success: true,
            assistantType: 'workflow-generation',
            toolUsed: toolMapping.tool.name,
            serverId: toolMapping.serverId,
            result: this.parseWorkflowGenerationResult(result.content),
            isReal: true
          };
        }
      } catch (error) {
        console.warn(`Failed to generate workflow with tool ${toolMapping.tool.name}:`, error);
        continue;
      }
    }

    throw new Error('All MCP workflow generation tools failed');
  }

  /**
   * Get advisory using MCP prompts
   */
  async getAdvisory(type: AdvisoryType, context: any): Promise<MCPAssistantResult> {
    const advisoryPrompts = this.findAdvisoryPrompts().filter(p => p.advisoryType === type);
    
    if (advisoryPrompts.length === 0) {
      throw new Error(`No MCP advisory prompts available for type: ${type}`);
    }

    for (const promptMapping of advisoryPrompts) {
      try {
        const result = await this.mcpService.getPrompt(
          promptMapping.serverId,
          promptMapping.prompt.name,
          this.mapContextForPrompt(promptMapping.prompt, context)
        );

        return {
          success: true,
          assistantType: 'advisory',
          promptUsed: promptMapping.prompt.name,
          serverId: promptMapping.serverId,
          result: result,
          isReal: true
        };
      } catch (error) {
        console.warn(`Failed to get advisory with prompt ${promptMapping.prompt.name}:`, error);
        continue;
      }
    }

    throw new Error('All MCP advisory prompts failed');
  }

  /**
   * Check if MCP server has assistant capabilities
   */
  hasAssistantCapabilities(): boolean {
    return this.findWorkflowAnalysisTools().length > 0 ||
           this.findWorkflowGenerationTools().length > 0 ||
           this.findAdvisoryPrompts().length > 0;
  }

  /**
   * Get available assistant capabilities from MCP servers
   */
  getAvailableCapabilities(): AssistantCapability[] {
    const capabilities: AssistantCapability[] = [];

    // Workflow analysis capabilities
    const analysisTools = this.findWorkflowAnalysisTools();
    if (analysisTools.length > 0) {
      capabilities.push({
        type: 'workflow-analysis',
        tools: analysisTools.map(t => t.tool.name),
        description: 'Analyze workflows for errors, optimizations, and complexity'
      });
    }

    // Workflow generation capabilities
    const generationTools = this.findWorkflowGenerationTools();
    if (generationTools.length > 0) {
      capabilities.push({
        type: 'workflow-generation',
        tools: generationTools.map(t => t.tool.name),
        description: 'Generate workflow suggestions and templates'
      });
    }

    // Advisory capabilities
    const advisoryPrompts = this.findAdvisoryPrompts();
    if (advisoryPrompts.length > 0) {
      capabilities.push({
        type: 'advisory',
        prompts: advisoryPrompts.map(p => p.prompt.name),
        description: 'Provide expert advice on workflow design and best practices'
      });
    }

    return capabilities;
  }

  private updateAssistantMappings(): void {
    const newMappings: Record<string, MCPAssistantMapping[]> = {
      'workflow-analysis': [],
      'workflow-generation': [],
      'code-analysis': []
    };

    const servers = this.mcpService.servers();
    
    servers.forEach(server => {
      const tools = this.mcpService.getServerTools(server.id);
      
      tools.forEach(tool => {
        const mappings = this.analyzeAssistantToolCapabilities(server.id, tool);
        mappings.forEach(mapping => {
          newMappings[mapping.assistantType].push(mapping);
        });
      });
    });

    this._assistantMappings.set(newMappings);
    this.availableAssistantTools.set(this.getAvailableCapabilities());
  }

  private analyzeAssistantToolCapabilities(serverId: string, tool: MCPTool): MCPAssistantMapping[] {
    const mappings: MCPAssistantMapping[] = [];
    const name = tool.name.toLowerCase();
    const description = tool.description?.toLowerCase() || '';

    // Workflow Analysis Detection
    if (this.isWorkflowAnalysisTool(name, description)) {
      mappings.push({
        serverId,
        tool,
        assistantType: 'workflow-analysis',
        score: this.calculateWorkflowAnalysisScore(tool),
        parameterMapping: this.createWorkflowAnalysisParameterMapping(tool)
      });
    }

    // Workflow Generation Detection
    if (this.isWorkflowGenerationTool(name, description)) {
      mappings.push({
        serverId,
        tool,
        assistantType: 'workflow-generation',
        score: this.calculateWorkflowGenerationScore(tool),
        parameterMapping: this.createWorkflowGenerationParameterMapping(tool)
      });
    }

    // Code Analysis Detection
    if (this.isCodeAnalysisTool(name, description)) {
      mappings.push({
        serverId,
        tool,
        assistantType: 'code-analysis',
        score: this.calculateCodeAnalysisScore(tool),
        parameterMapping: this.createCodeAnalysisParameterMapping(tool)
      });
    }

    return mappings;
  }

  private isWorkflowAnalysisTool(name: string, description: string): boolean {
    const keywords = [
      'workflow', 'analyze', 'audit', 'review', 'validate',
      'check', 'inspect', 'assess', 'evaluation', 'diagnostic'
    ];
    
    return keywords.some(keyword => 
      name.includes(keyword) || description.includes(keyword)
    );
  }

  private isWorkflowGenerationTool(name: string, description: string): boolean {
    const keywords = [
      'generate', 'create', 'build', 'design', 'suggest',
      'recommend', 'template', 'scaffold', 'blueprint'
    ];
    
    return keywords.some(keyword => 
      name.includes(keyword) || description.includes(keyword)
    ) && (name.includes('workflow') || description.includes('workflow'));
  }

  private isCodeAnalysisTool(name: string, description: string): boolean {
    const keywords = [
      'code', 'syntax', 'lint', 'static', 'quality',
      'security', 'vulnerability', 'performance'
    ];
    
    return keywords.some(keyword => 
      name.includes(keyword) || description.includes(keyword)
    );
  }

  private isAdvisoryPrompt(prompt: MCPPrompt): boolean {
    const name = prompt.name.toLowerCase();
    const description = prompt.description?.toLowerCase() || '';
    
    const advisoryKeywords = [
      'advice', 'help', 'guide', 'best', 'practice',
      'recommend', 'suggestion', 'tip', 'expert'
    ];
    
    return advisoryKeywords.some(keyword => 
      name.includes(keyword) || description.includes(keyword)
    );
  }

  private categorizeAdvisoryPrompt(prompt: MCPPrompt): AdvisoryType {
    const name = prompt.name.toLowerCase();
    const description = prompt.description?.toLowerCase() || '';
    
    if (name.includes('optimize') || description.includes('optimize')) return 'optimization';
    if (name.includes('error') || description.includes('debug')) return 'error-prevention';
    if (name.includes('best') || description.includes('practice')) return 'best-practices';
    if (name.includes('security') || description.includes('security')) return 'security';
    if (name.includes('performance') || description.includes('performance')) return 'performance';
    
    return 'general';
  }

  private calculateWorkflowAnalysisScore(tool: MCPTool): number {
    let score = 50;
    const name = tool.name.toLowerCase();
    const description = tool.description?.toLowerCase() || '';
    
    if (name.includes('workflow')) score += 30;
    if (name.includes('analyze') || name.includes('audit')) score += 20;
    if (description.includes('n8n') || description.includes('automation')) score += 15;
    if (tool.parameters?.properties?.workflow) score += 10;
    
    return Math.min(score, 100);
  }

  private calculateWorkflowGenerationScore(tool: MCPTool): number {
    let score = 50;
    const name = tool.name.toLowerCase();
    
    if (name.includes('generate') && name.includes('workflow')) score += 35;
    if (name.includes('create') && name.includes('workflow')) score += 30;
    if (name.includes('suggest') || name.includes('recommend')) score += 20;
    
    return Math.min(score, 100);
  }

  private calculateCodeAnalysisScore(tool: MCPTool): number {
    let score = 40;
    const name = tool.name.toLowerCase();
    
    if (name.includes('lint') || name.includes('analyze')) score += 25;
    if (name.includes('security') || name.includes('quality')) score += 20;
    if (name.includes('static')) score += 15;
    
    return Math.min(score, 100);
  }

  private createWorkflowAnalysisParameterMapping(tool: MCPTool): Record<string, string> {
    const props = tool.parameters?.properties || {};
    return {
      workflow: this.findParameterByNames(props, ['workflow', 'flow', 'config', 'data']),
      format: this.findParameterByNames(props, ['format', 'type', 'output_format'])
    };
  }

  private createWorkflowGenerationParameterMapping(tool: MCPTool): Record<string, string> {
    const props = tool.parameters?.properties || {};
    return {
      description: this.findParameterByNames(props, ['description', 'prompt', 'input', 'requirements']),
      context: this.findParameterByNames(props, ['context', 'existing', 'current'])
    };
  }

  private createCodeAnalysisParameterMapping(tool: MCPTool): Record<string, string> {
    const props = tool.parameters?.properties || {};
    return {
      code: this.findParameterByNames(props, ['code', 'source', 'content']),
      language: this.findParameterByNames(props, ['language', 'lang', 'type'])
    };
  }

  private mapWorkflowDataForTool(tool: MCPTool, workflowData: any): Record<string, any> {
    const mappings = this._assistantMappings()['workflow-analysis'];
    const toolMapping = mappings.find(m => m.tool.name === tool.name);
    
    if (!toolMapping?.parameterMapping) {
      return { workflow: workflowData };
    }

    const mapped: Record<string, any> = {};
    const mapping = toolMapping.parameterMapping;

    if (mapping.workflow) mapped[mapping.workflow] = workflowData;
    if (mapping.format) mapped[mapping.format] = 'json';

    return mapped;
  }

  private mapContextForTool(tool: MCPTool, context: any): Record<string, any> {
    const mappings = this._assistantMappings()['workflow-generation'];
    const toolMapping = mappings.find(m => m.tool.name === tool.name);
    
    if (!toolMapping?.parameterMapping) {
      return context;
    }

    const mapped: Record<string, any> = {};
    const mapping = toolMapping.parameterMapping;

    if (mapping.description && context.description) {
      mapped[mapping.description] = context.description;
    }
    if (mapping.context && context.existing) {
      mapped[mapping.context] = context.existing;
    }

    return mapped;
  }

  private mapContextForPrompt(prompt: MCPPrompt, context: any): Record<string, any> {
    // Map context to prompt arguments based on prompt schema
    const args: Record<string, any> = {};
    
    if (prompt.parameters?.properties) {
      Object.keys(prompt.parameters.properties).forEach(param => {
        if (context[param]) {
          args[param] = context[param];
        }
      });
    }
    
    // Default mappings
    if (context.workflow) args.workflow = context.workflow;
    if (context.description) args.description = context.description;
    if (context.nodes) args.nodes = context.nodes;
    
    return args;
  }

  private parseWorkflowAnalysisResult(content: any): any {
    const text = this.extractTextFromResult(content);
    
    try {
      return JSON.parse(text);
    } catch {
      return {
        analysis: text,
        suggestions: [],
        errors: [],
        optimizations: []
      };
    }
  }

  private parseWorkflowGenerationResult(content: any): any {
    const text = this.extractTextFromResult(content);
    
    try {
      return JSON.parse(text);
    } catch {
      return {
        nodes: [],
        connections: [],
        description: text
      };
    }
  }

  private extractTextFromResult(result: any): string {
    if (typeof result === 'string') return result;
    if (Array.isArray(result)) {
      const textContent = result.find(item => item.type === 'text');
      return textContent?.text || JSON.stringify(result);
    }
    if (result?.content) return this.extractTextFromResult(result.content);
    return JSON.stringify(result);
  }

  private findParameterByNames(props: Record<string, any>, names: string[]): string | undefined {
    return names.find(name => props[name]);
  }

  private findServerForPrompt(prompt: MCPPrompt): string {
    const servers = this.mcpService.servers();
    for (const server of servers) {
      const serverPrompts = this.mcpService.getServerPrompts(server.id);
      if (serverPrompts.find(p => p.name === prompt.name)) {
        return server.id;
      }
    }
    return '';
  }

  // Private MCP methods

  private async analyzeWithMCP(workflowContext: string): Promise<MCPAssistantResult> {
    const assistantTools = this.findMCPAssistantTools();
    const analysisTool = assistantTools.find(tool => 
      tool.name.toLowerCase().includes('analyze') ||
      tool.name.toLowerCase().includes('review') ||
      tool.name.toLowerCase().includes('audit')
    );

    if (!analysisTool) {
      throw new Error('No MCP workflow analysis tools available');
    }

    const toolCall = {
      id: `analysis-${Date.now()}`,
      name: analysisTool.tool.name,
      arguments: {
        workflow: workflowContext,
        type: 'comprehensive',
        include_suggestions: true,
        include_optimizations: true,
        format: 'json'
      }
    };

    const result = await this.mcpService.callTool(analysisTool.serverId, toolCall);
    
    if (result.isError) {
      throw new Error(result.errorMessage || 'MCP analysis failed');
    }

    return {
      success: true,
      type: 'workflow-analysis',
      content: result.content,
      source: 'mcp',
      toolUsed: analysisTool.tool.name,
      serverId: analysisTool.serverId,
      metadata: {
        timestamp: new Date(),
        confidence: 0.9,
        method: 'mcp-tool'
      }
    };
  }

  private async generateSuggestionsWithMCP(context: SuggestionContext): Promise<MCPAssistantResult> {
    const assistantTools = this.findMCPAssistantTools();
    const suggestionTool = assistantTools.find(tool => 
      tool.name.toLowerCase().includes('suggest') ||
      tool.name.toLowerCase().includes('recommend') ||
      tool.name.toLowerCase().includes('next')
    );

    if (!suggestionTool) {
      throw new Error('No MCP suggestion tools available');
    }

    const toolCall = {
      id: `suggestions-${Date.now()}`,
      name: suggestionTool.tool.name,
      arguments: {
        from_node: context.fromNode,
        workflow_context: context.workflowContext,
        position: context.position,
        preferences: context.preferences || {},
        format: 'json'
      }
    };

    const result = await this.mcpService.callTool(suggestionTool.serverId, toolCall);
    
    if (result.isError) {
      throw new Error(result.errorMessage || 'MCP suggestion generation failed');
    }

    return {
      success: true,
      type: 'suggestions',
      content: result.content,
      source: 'mcp',
      toolUsed: suggestionTool.tool.name,
      serverId: suggestionTool.serverId,
      metadata: {
        timestamp: new Date(),
        confidence: 0.85,
        method: 'mcp-tool'
      }
    };
  }

  private async generateWorkflowWithMCP(description: string): Promise<MCPAssistantResult> {
    const assistantTools = this.findMCPAssistantTools();
    const generationTool = assistantTools.find(tool => 
      tool.name.toLowerCase().includes('generate') ||
      tool.name.toLowerCase().includes('create') ||
      tool.name.toLowerCase().includes('workflow')
    );

    if (!generationTool) {
      throw new Error('No MCP workflow generation tools available');
    }

    const toolCall = {
      id: `generation-${Date.now()}`,
      name: generationTool.tool.name,
      arguments: {
        description,
        platform: 'n8n',
        output_format: 'json',
        include_positioning: true,
        include_connections: true
      }
    };

    const result = await this.mcpService.callTool(generationTool.serverId, toolCall);
    
    if (result.isError) {
      throw new Error(result.errorMessage || 'MCP workflow generation failed');
    }

    return {
      success: true,
      type: 'workflow-generation',
      content: result.content,
      source: 'mcp',
      toolUsed: generationTool.tool.name,
      serverId: generationTool.serverId,
      metadata: {
        timestamp: new Date(),
        confidence: 0.8,
        method: 'mcp-tool'
      }
    };
  }

  // Private Direct AI methods

  private async analyzeWithDirectAI(workflowContext: string): Promise<MCPAssistantResult> {
    const config = this.getConfiguration();
    
    const analysisPrompt = `
You are an expert n8n workflow analyzer. Analyze this workflow and provide comprehensive feedback:

WORKFLOW:
${workflowContext}

Please provide analysis in JSON format:
{
  "summary": "Brief workflow summary",
  "suggestions": [
    {
      "id": "unique-id",
      "type": "next-node" | "optimization" | "error-prevention",
      "title": "Suggestion title",
      "description": "Detailed description",
      "confidence": 0.0-1.0,
      "nodeType": "suggested-node-type"
    }
  ],
  "errors": [
    {
      "id": "error-id",
      "nodeId": "node-id",
      "severity": "warning" | "error" | "critical",
      "message": "Error description",
      "suggestion": "How to fix"
    }
  ],
  "optimizations": [
    {
      "id": "opt-id",
      "type": "performance" | "cost" | "reliability",
      "description": "Optimization description",
      "impact": "low" | "medium" | "high",
      "effort": "low" | "medium" | "high"
    }
  ],
  "complexity": "low" | "medium" | "high",
  "estimatedExecutionTime": seconds
}
`;

    const aiRequest: AIRequest = {
      prompt: analysisPrompt,
      systemPrompt: 'You are an expert workflow automation analyst. Always respond with valid JSON.',
      maxTokens: 3000,
      temperature: 0.3
    };

    const aiResponse = await this.aiProvider.generateCompletion(aiRequest);
    
    return {
      success: true,
      type: 'workflow-analysis',
      content: [{ type: 'text', text: aiResponse.content }],
      source: 'direct',
      toolUsed: config.directAIProvider || 'openai',
      serverId: 'direct-ai',
      metadata: {
        timestamp: new Date(),
        confidence: 0.8,
        method: 'direct-ai',
        tokens: aiResponse.usage?.totalTokens,
        cost: aiResponse.usage?.cost
      }
    };
  }

  private async generateSuggestionsWithDirectAI(context: SuggestionContext): Promise<MCPAssistantResult> {
    const config = this.getConfiguration();
    
    const suggestionPrompt = `
You are an expert n8n workflow designer. Generate next node suggestions for this context:

FROM NODE: ${JSON.stringify(context.fromNode)}
WORKFLOW CONTEXT: ${context.workflowContext}
POSITION: ${JSON.stringify(context.position)}

Generate suggestions in JSON format:
{
  "suggestions": [
    {
      "id": "suggestion-id",
      "type": "next-node",
      "title": "Node title",
      "description": "Why this node makes sense",
      "confidence": 0.0-1.0,
      "nodeType": "node-type",
      "parameters": {"key": "suggested-value"}
    }
  ]
}
`;

    const aiRequest: AIRequest = {
      prompt: suggestionPrompt,
      systemPrompt: 'You are an expert workflow automation designer. Always respond with valid JSON.',
      maxTokens: 1500,
      temperature: 0.4
    };

    const aiResponse = await this.aiProvider.generateCompletion(aiRequest);
    
    return {
      success: true,
      type: 'suggestions',
      content: [{ type: 'text', text: aiResponse.content }],
      source: 'direct',
      toolUsed: config.directAIProvider || 'openai',
      serverId: 'direct-ai',
      metadata: {
        timestamp: new Date(),
        confidence: 0.75,
        method: 'direct-ai',
        tokens: aiResponse.usage?.totalTokens,
        cost: aiResponse.usage?.cost
      }
    };
  }

  private async generateWorkflowWithDirectAI(description: string): Promise<MCPAssistantResult> {
    const config = this.getConfiguration();
    
    const generationPrompt = `
You are an expert n8n workflow designer. Create a complete workflow from this description:

"${description}"

Available node types: trigger, http, transform, conditional, email, webhook, scheduler, ai-node, mcp-node, validation

Respond with JSON:
{
  "description": "clear description of the generated workflow",
  "nodes": [
    {
      "id": "node-id",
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
      systemPrompt: 'You are an expert workflow automation designer. Always respond with valid JSON.',
      maxTokens: 2500,
      temperature: 0.4
    };

    const aiResponse = await this.aiProvider.generateCompletion(aiRequest);
    
    return {
      success: true,
      type: 'workflow-generation',
      content: [{ type: 'text', text: aiResponse.content }],
      source: 'direct',
      toolUsed: config.directAIProvider || 'openai',
      serverId: 'direct-ai',
      metadata: {
        timestamp: new Date(),
        confidence: 0.75,
        method: 'direct-ai',
        tokens: aiResponse.usage?.totalTokens,
        cost: aiResponse.usage?.cost
      }
    };
  }
}

// Types for the assistant mapper service
export interface MCPAssistantMapping {
  serverId: string;
  tool: MCPTool;
  assistantType: 'workflow-analysis' | 'workflow-generation' | 'code-analysis';
  score: number;
  parameterMapping?: Record<string, string>;
}

export interface MCPAssistantPrompt {
  serverId: string;
  prompt: MCPPrompt;
  advisoryType: AdvisoryType;
}

export interface MCPAssistantResult {
  success: boolean;
  assistantType: string;
  toolUsed?: string;
  promptUsed?: string;
  serverId: string;
  result: any;
  isReal: boolean;
  error?: string;
  source?: 'mcp' | 'direct' | 'fallback';
  fallbackUsed?: boolean;
}

export interface AssistantCapability {
  type: 'workflow-analysis' | 'workflow-generation' | 'advisory';
  tools?: string[];
  prompts?: string[];
  description: string;
}

export type AdvisoryType = 
  | 'optimization'
  | 'error-prevention' 
  | 'best-practices'
  | 'security'
  | 'performance'
  | 'general';
