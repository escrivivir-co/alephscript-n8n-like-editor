import { Injectable, inject, signal, computed } from '@angular/core';
import { MCPService } from './mcp.service';
import { MCPTool, MCPResource, MCPPrompt } from '../types/mcp.types';

/**
 * Service to map AI functionalities to available MCP tools
 * Eliminates simulations by using real MCP capabilities
 */
@Injectable({
  providedIn: 'root'
})
export class MCPAIMapperService {
  private mcpService = inject(MCPService);

  // Cached mappings for performance
  private _toolMappings = signal<Record<string, MCPToolMapping[]>>({});
  
  readonly availableMappings = computed(() => this._toolMappings());

  constructor() {
    // Update mappings when servers change
    this.mcpService.connectedServers().forEach(() => {
      this.updateMappings();
    });
  }

  /**
   * Find MCP tools that can perform LLM functions
   */
  findLLMTools(requirement?: LLMRequirement): MCPToolMapping[] {
    const mappings = this._toolMappings()['llm'] || [];
    
    if (!requirement) return mappings;
    
    return mappings.filter(mapping => {
      if (requirement.modelType && !this.supportsModelType(mapping.tool, requirement.modelType)) {
        return false;
      }
      if (requirement.capabilities && !this.hasCapabilities(mapping.tool, requirement.capabilities)) {
        return false;
      }
      return true;
    });
  }

  /**
   * Find MCP tools for text analysis
   */
  findTextAnalysisTools(): MCPToolMapping[] {
    return this._toolMappings()['text-analysis'] || [];
  }

  /**
   * Find MCP tools for vector/embedding operations
   */
  findVectorTools(): MCPToolMapping[] {
    return this._toolMappings()['vector'] || [];
  }

  /**
   * Find MCP tools for image analysis
   */
  findImageAnalysisTools(): MCPToolMapping[] {
    return this._toolMappings()['image-analysis'] || [];
  }

  /**
   * Find MCP tools for data transformation
   */
  findDataTransformationTools(): MCPToolMapping[] {
    return this._toolMappings()['data-transformation'] || [];
  }

  /**
   * Get available prompts that can serve as templates
   */
  getPromptTemplates(): MCPPromptTemplate[] {
    const allPrompts = this.mcpService.allPrompts();
    return allPrompts.map(prompt => ({
      serverId: this.findServerForPrompt(prompt),
      prompt,
      category: this.categorizePrompt(prompt)
    }));
  }

  /**
   * Execute an AI function using the best available MCP tool
   */
  async executeAIFunction(
    functionType: AIFunctionType, 
    parameters: Record<string, any>
  ): Promise<MCPAIResult> {
    const mappings = this.getMappingsForFunction(functionType);
    
    if (mappings.length === 0) {
      throw new Error(`No MCP tools available for AI function: ${functionType}`);
    }

    // Try tools in order of preference (score)
    for (const mapping of mappings.sort((a, b) => b.score - a.score)) {
      try {
        const mappedParams = this.mapParametersForTool(mapping.tool, parameters);
        
        const toolCall = {
          id: `ai-${functionType}-${Date.now()}`,
          name: mapping.tool.name,
          arguments: mappedParams
        };

        const result = await this.mcpService.callTool(mapping.serverId, toolCall);
        
        if (!result.isError) {
          return {
            success: true,
            functionType,
            toolUsed: mapping.tool.name,
            serverId: mapping.serverId,
            result: result.content,
            isReal: true
          };
        }
      } catch (error) {
        console.warn(`Failed to execute ${functionType} with tool ${mapping.tool.name}:`, error);
        continue;
      }
    }

    throw new Error(`All MCP tools failed for AI function: ${functionType}`);
  }

  private updateMappings(): void {
    const newMappings: Record<string, MCPToolMapping[]> = {
      'llm': [],
      'text-analysis': [],
      'vector': [],
      'image-analysis': [],
      'data-transformation': []
    };

    const servers = this.mcpService.servers();
    
    servers.forEach(server => {
      const tools = this.mcpService.getServerTools(server.id);
      
      tools.forEach(tool => {
        const mappings = this.analyzeToolCapabilities(server.id, tool);
        mappings.forEach(mapping => {
          newMappings[mapping.category].push(mapping);
        });
      });
    });

    this._toolMappings.set(newMappings);
  }

  private analyzeToolCapabilities(serverId: string, tool: MCPTool): MCPToolMapping[] {
    const mappings: MCPToolMapping[] = [];
    const name = tool.name.toLowerCase();
    const description = tool.description?.toLowerCase() || '';

    // LLM Detection
    if (this.isLLMTool(name, description)) {
      mappings.push({
        serverId,
        tool,
        category: 'llm',
        score: this.calculateLLMScore(tool),
        parameterMapping: this.createLLMParameterMapping(tool)
      });
    }

    // Text Analysis Detection
    if (this.isTextAnalysisTool(name, description)) {
      mappings.push({
        serverId,
        tool,
        category: 'text-analysis',
        score: this.calculateTextAnalysisScore(tool),
        parameterMapping: this.createTextAnalysisParameterMapping(tool)
      });
    }

    // Vector/Embedding Detection
    if (this.isVectorTool(name, description)) {
      mappings.push({
        serverId,
        tool,
        category: 'vector',
        score: this.calculateVectorScore(tool),
        parameterMapping: this.createVectorParameterMapping(tool)
      });
    }

    // Image Analysis Detection
    if (this.isImageAnalysisTool(name, description)) {
      mappings.push({
        serverId,
        tool,
        category: 'image-analysis',
        score: this.calculateImageAnalysisScore(tool),
        parameterMapping: this.createImageParameterMapping(tool)
      });
    }

    // Data Transformation Detection
    if (this.isDataTransformationTool(name, description)) {
      mappings.push({
        serverId,
        tool,
        category: 'data-transformation',
        score: this.calculateDataTransformationScore(tool),
        parameterMapping: this.createDataTransformationParameterMapping(tool)
      });
    }

    return mappings;
  }

  private isLLMTool(name: string, description: string): boolean {
    const llmKeywords = [
      'llm', 'gpt', 'claude', 'gemini', 'ollama',
      'generate', 'complete', 'chat', 'conversation',
      'language', 'model', 'ai', 'assistant'
    ];
    
    return llmKeywords.some(keyword => 
      name.includes(keyword) || description.includes(keyword)
    );
  }

  private isTextAnalysisTool(name: string, description: string): boolean {
    const keywords = [
      'analyze', 'sentiment', 'extract', 'classify',
      'summarize', 'parse', 'nlp', 'text'
    ];
    
    return keywords.some(keyword => 
      name.includes(keyword) || description.includes(keyword)
    );
  }

  private isVectorTool(name: string, description: string): boolean {
    const keywords = [
      'vector', 'embedding', 'similarity', 'semantic',
      'encode', 'embed', 'index', 'search'
    ];
    
    return keywords.some(keyword => 
      name.includes(keyword) || description.includes(keyword)
    );
  }

  private isImageAnalysisTool(name: string, description: string): boolean {
    const keywords = [
      'image', 'vision', 'ocr', 'detect', 'recognize',
      'visual', 'photo', 'picture', 'analyze'
    ];
    
    return keywords.some(keyword => 
      name.includes(keyword) || description.includes(keyword)
    );
  }

  private isDataTransformationTool(name: string, description: string): boolean {
    const keywords = [
      'transform', 'convert', 'format', 'parse',
      'json', 'csv', 'xml', 'data', 'structure'
    ];
    
    return keywords.some(keyword => 
      name.includes(keyword) || description.includes(keyword)
    );
  }

  private calculateLLMScore(tool: MCPTool): number {
    let score = 50; // Base score
    
    const name = tool.name.toLowerCase();
    
    // Higher score for specific LLM providers
    if (name.includes('gpt')) score += 30;
    if (name.includes('claude')) score += 30;
    if (name.includes('gemini')) score += 25;
    if (name.includes('ollama')) score += 20;
    
    // Check for parameters that indicate LLM capability
    if (tool.parameters?.properties) {
      const props = Object.keys(tool.parameters.properties);
      if (props.includes('model')) score += 10;
      if (props.includes('prompt')) score += 10;
      if (props.includes('temperature')) score += 5;
      if (props.includes('max_tokens')) score += 5;
    }
    
    return Math.min(score, 100);
  }

  private calculateTextAnalysisScore(tool: MCPTool): number {
    let score = 40;
    const name = tool.name.toLowerCase();
    
    if (name.includes('sentiment')) score += 20;
    if (name.includes('analyze')) score += 15;
    if (name.includes('extract')) score += 15;
    if (name.includes('classify')) score += 15;
    
    return Math.min(score, 100);
  }

  private calculateVectorScore(tool: MCPTool): number {
    let score = 40;
    const name = tool.name.toLowerCase();
    
    if (name.includes('embedding')) score += 25;
    if (name.includes('vector')) score += 20;
    if (name.includes('similarity')) score += 15;
    
    return Math.min(score, 100);
  }

  private calculateImageAnalysisScore(tool: MCPTool): number {
    let score = 40;
    const name = tool.name.toLowerCase();
    
    if (name.includes('vision')) score += 25;
    if (name.includes('ocr')) score += 20;
    if (name.includes('detect')) score += 15;
    
    return Math.min(score, 100);
  }

  private calculateDataTransformationScore(tool: MCPTool): number {
    let score = 40;
    const name = tool.name.toLowerCase();
    
    if (name.includes('transform')) score += 20;
    if (name.includes('convert')) score += 20;
    if (name.includes('parse')) score += 15;
    
    return Math.min(score, 100);
  }

  private createLLMParameterMapping(tool: MCPTool): ParameterMapping {
    const props = tool.parameters?.properties || {};
    return {
      input: this.findParameterByNames(props, ['prompt', 'message', 'text', 'input']),
      model: this.findParameterByNames(props, ['model', 'engine']),
      temperature: this.findParameterByNames(props, ['temperature', 'temp']),
      maxTokens: this.findParameterByNames(props, ['max_tokens', 'maxTokens', 'length'])
    };
  }

  private createTextAnalysisParameterMapping(tool: MCPTool): ParameterMapping {
    const props = tool.parameters?.properties || {};
    return {
      text: this.findParameterByNames(props, ['text', 'input', 'content']),
      type: this.findParameterByNames(props, ['type', 'analysis_type', 'mode'])
    };
  }

  private createVectorParameterMapping(tool: MCPTool): ParameterMapping {
    const props = tool.parameters?.properties || {};
    return {
      text: this.findParameterByNames(props, ['text', 'input', 'content']),
      model: this.findParameterByNames(props, ['model', 'embedding_model'])
    };
  }

  private createImageParameterMapping(tool: MCPTool): ParameterMapping {
    const props = tool.parameters?.properties || {};
    return {
      image: this.findParameterByNames(props, ['image', 'url', 'path', 'data']),
      type: this.findParameterByNames(props, ['type', 'analysis_type'])
    };
  }

  private createDataTransformationParameterMapping(tool: MCPTool): ParameterMapping {
    const props = tool.parameters?.properties || {};
    return {
      data: this.findParameterByNames(props, ['data', 'input', 'content']),
      format: this.findParameterByNames(props, ['format', 'output_format', 'type'])
    };
  }

  private findParameterByNames(props: Record<string, any>, names: string[]): string | undefined {
    return names.find(name => props[name]);
  }

  private supportsModelType(tool: MCPTool, modelType: string): boolean {
    const description = tool.description?.toLowerCase() || '';
    return description.includes(modelType.toLowerCase());
  }

  private hasCapabilities(tool: MCPTool, capabilities: string[]): boolean {
    const description = tool.description?.toLowerCase() || '';
    return capabilities.some(cap => description.includes(cap.toLowerCase()));
  }

  private getMappingsForFunction(functionType: AIFunctionType): MCPToolMapping[] {
    switch (functionType) {
      case 'llm-generate': return this.findLLMTools();
      case 'text-analyze': return this.findTextAnalysisTools();
      case 'vector-embed': return this.findVectorTools();
      case 'image-analyze': return this.findImageAnalysisTools();
      case 'data-transform': return this.findDataTransformationTools();
      default: return [];
    }
  }

  private mapParametersForTool(tool: MCPTool, params: Record<string, any>): Record<string, any> {
    const mappings = this._toolMappings();
    const toolMapping = Object.values(mappings)
      .flat()
      .find(m => m.tool.name === tool.name);
    
    if (!toolMapping?.parameterMapping) {
      return params; // No mapping available, use as-is
    }

    const mapped: Record<string, any> = {};
    const mapping = toolMapping.parameterMapping;

    // Map common parameters
    if (params['text'] && mapping.text) mapped[mapping.text] = params['text'];
    if (params['prompt'] && mapping.input) mapped[mapping.input] = params['prompt'];
    if (params['model'] && mapping.model) mapped[mapping.model] = params['model'];
    if (params['temperature'] && mapping.temperature) mapped[mapping.temperature] = params['temperature'];
    if (params['maxTokens'] && mapping.maxTokens) mapped[mapping.maxTokens] = params['maxTokens'];
    if (params['image'] && mapping.image) mapped[mapping.image] = params['image'];
    if (params['data'] && mapping.data) mapped[mapping.data] = params['data'];
    if (params['format'] && mapping.format) mapped[mapping.format] = params['format'];
    if (params['type'] && mapping.type) mapped[mapping.type] = params['type'];

    // Include any unmapped parameters
    Object.entries(params).forEach(([key, value]) => {
      if (!Object.values(mapping).includes(key) && !mapped[key]) {
        mapped[key] = value;
      }
    });

    return mapped;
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

  private categorizePrompt(prompt: MCPPrompt): string {
    const name = prompt.name.toLowerCase();
    const description = prompt.description?.toLowerCase() || '';
    
    if (name.includes('analyze') || description.includes('analyze')) return 'analysis';
    if (name.includes('generate') || description.includes('generate')) return 'generation';
    if (name.includes('transform') || description.includes('transform')) return 'transformation';
    if (name.includes('summary') || description.includes('summary')) return 'summary';
    
    return 'general';
  }
}

// Types for the mapper service
export interface MCPToolMapping {
  serverId: string;
  tool: MCPTool;
  category: string;
  score: number;
  parameterMapping?: ParameterMapping;
}

export interface ParameterMapping {
  [key: string]: string | undefined;
  input?: string;
  text?: string;
  model?: string;
  temperature?: string;
  maxTokens?: string;
  image?: string;
  data?: string;
  format?: string;
  type?: string;
}

export interface LLMRequirement {
  modelType?: string;
  capabilities?: string[];
}

export interface MCPPromptTemplate {
  serverId: string;
  prompt: MCPPrompt;
  category: string;
}

export interface MCPAIResult {
  success: boolean;
  functionType: AIFunctionType;
  toolUsed: string;
  serverId: string;
  result: any;
  isReal: boolean;
  error?: string;
}

export type AIFunctionType = 
  | 'llm-generate'
  | 'text-analyze' 
  | 'vector-embed'
  | 'image-analyze'
  | 'data-transform';
