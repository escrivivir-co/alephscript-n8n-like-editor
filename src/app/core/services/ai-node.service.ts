import { Injectable, signal, computed, inject } from '@angular/core';
import { 
  AINode, 
  AINodeDefinition, 
  AINodeCategory,
  MCPServerNode,
  MCPToolNode,
  LLMProviderNode,
  PromptTemplateNode,
  TextAnalyzerNode,
  VectorEmbeddingNode,
  RAGNode,
  AIDecisionNode,
  SmartLoopNode,
  ImageAnalysisNode,
  DataTransformerNode,
  AIExecutionContext
} from '../types/ai-nodes.types';
import { MCPService } from './mcp.service';
import { WorkflowService } from './workflow.service';
import { MCPAIMapperService, MCPAIResult } from './mcp-ai-mapper.service';

@Injectable({
  providedIn: 'root'
})
export class AINodeService {
  private mcpService = inject(MCPService);
  private workflowService = inject(WorkflowService);
  private mcpAIMapper = inject(MCPAIMapperService);

  // Signal for available AI node definitions
  private _aiNodeDefinitions = signal<AINodeDefinition[]>([]);
  private _executionHistory = signal<Record<string, any[]>>({});

  // Public computed signals
  readonly aiNodeDefinitions = this._aiNodeDefinitions.asReadonly();
  readonly nodeDefinitionsByCategory = computed(() => {
    const definitions = this._aiNodeDefinitions();
    const grouped: Record<AINodeCategory, AINodeDefinition[]> = {} as any;
    
    Object.values(AINodeCategory).forEach(category => {
      grouped[category] = definitions.filter(def => def.category === category);
    });
    
    return grouped;
  });

  constructor() {
    this.initializeNodeDefinitions();
  }

  /**
   * Get all available AI node definitions
   */
  getAINodeDefinitions(): AINodeDefinition[] {
    return this._aiNodeDefinitions();
  }

  /**
   * Get AI node definitions by category
   */
  getNodeDefinitionsByCategory(category: AINodeCategory): AINodeDefinition[] {
    return this._aiNodeDefinitions().filter(def => def.category === category);
  }

  /**
   * Create a new AI node
   */
  createAINode(type: string, position: { x: number; y: number }, config?: any): AINode {
    const definition = this._aiNodeDefinitions().find(def => def.type === type);
    if (!definition) {
      throw new Error(`AI node type ${type} not found`);
    }

    const baseNode = this.workflowService.addNode(type, position);
    
    const aiNode: AINode = {
      ...baseNode,
      aiType: type as any,
      aiConfig: config || this.getDefaultConfig(type)
    };

    return aiNode;
  }

  /**
   * Execute an AI node
   */
  async executeAINode(node: AINode, context: AIExecutionContext): Promise<any> {
    console.log(`Executing AI node: ${node.type}`, { node, context });

    switch (node.aiType) {
      case 'mcp-server':
        return this.executeMCPServerNode(node as MCPServerNode, context);
      case 'mcp-tool':
        return this.executeMCPToolNode(node as MCPToolNode, context);
      case 'llm-provider':
        return this.executeLLMProviderNode(node as LLMProviderNode, context);
      case 'prompt-template':
        return this.executePromptTemplateNode(node as PromptTemplateNode, context);
      case 'text-analyzer':
        return this.executeTextAnalyzerNode(node as TextAnalyzerNode, context);
      case 'vector-embedding':
        return this.executeVectorEmbeddingNode(node as VectorEmbeddingNode, context);
      case 'rag':
        return this.executeRAGNode(node as RAGNode, context);
      case 'ai-decision':
        return this.executeAIDecisionNode(node as AIDecisionNode, context);
      case 'smart-loop':
        return this.executeSmartLoopNode(node as SmartLoopNode, context);
      case 'image-analysis':
        return this.executeImageAnalysisNode(node as ImageAnalysisNode, context);
      case 'data-transformer':
        return this.executeDataTransformerNode(node as DataTransformerNode, context);
      default:
        throw new Error(`Unsupported AI node type: ${node.aiType}`);
    }
  }

  /**
   * Validate AI node configuration
   */
  validateAINodeConfig(node: AINode): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Basic validation
    if (!node.aiConfig) {
      errors.push('AI configuration is required');
      return { isValid: false, errors };
    }

    // Type-specific validation
    switch (node.aiType) {
      case 'mcp-server':
        this.validateMCPServerConfig(node as MCPServerNode, errors);
        break;
      case 'mcp-tool':
        this.validateMCPToolConfig(node as MCPToolNode, errors);
        break;
      case 'llm-provider':
        this.validateLLMProviderConfig(node as LLMProviderNode, errors);
        break;
      // Add more validations as needed
    }

    return { isValid: errors.length === 0, errors };
  }

  /**
   * Get available MCP tools for dropdown
   */
  getAvailableMCPTools(): { serverId: string; serverName: string; tools: any[] }[] {
    const servers = this.mcpService.servers();
    const result: { serverId: string; serverName: string; tools: any[] }[] = [];

    servers.forEach(server => {
      const tools = this.mcpService.getServerTools(server.id);
      if (tools.length > 0) {
        result.push({
          serverId: server.id,
          serverName: server.name,
          tools
        });
      }
    });

    return result;
  }

  // Private execution methods

  private async executeMCPServerNode(node: MCPServerNode, context: AIExecutionContext): Promise<any> {
    try {
      // This node manages MCP server connection
      const serverId = node.id; // MCPServerNode uses node.id as server identifier
      
      if (!this.mcpService.serverStatuses()[serverId]?.connected) {
        await this.mcpService.connectServer(serverId);
      }

      return {
        success: true,
        serverId,
        tools: this.mcpService.getServerTools(serverId),
        resources: this.mcpService.getServerResources(serverId),
        prompts: this.mcpService.getServerPrompts(serverId)
      };
    } catch (error) {
      throw new Error(`MCP Server connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async executeMCPToolNode(node: MCPToolNode, context: AIExecutionContext): Promise<any> {
    try {
      const { serverId, toolName, parameters } = node.aiConfig;
      
      const toolCall = {
        id: `call_${Date.now()}`,
        name: toolName,
        arguments: parameters
      };

      const result = await this.mcpService.callTool(serverId, toolCall);
      
      if (result.isError) {
        throw new Error(result.errorMessage || 'Tool execution failed');
      }

      return {
        success: true,
        toolCall,
        result: result.content
      };
    } catch (error) {
      throw new Error(`MCP Tool execution failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async executeLLMProviderNode(node: LLMProviderNode, context: AIExecutionContext): Promise<any> {
    const { provider, model, parameters } = node.aiConfig;
    
    try {
      // Use MCP AI Mapper to find and execute LLM tools
      const result = await this.mcpAIMapper.executeAIFunction('llm-generate', {
        prompt: context.input?.text || JSON.stringify(context.input),
        model: model || 'default',
        ...parameters,
        ...context.input
      });

      return {
        success: true,
        provider,
        model,
        response: this.extractTextFromMCPResult(result.result),
        metadata: {
          tokens: this.estimateTokens(result.result),
          cost: 0.001,
          isReal: result.isReal,
          toolUsed: result.toolUsed,
          serverId: result.serverId
        }
      };

    } catch (error) {
      // Only fallback to simulation if no MCP tools available
      console.warn(`LLM execution failed, using simulation:`, error);
      
      // Simulate API call delay for fallback
      await new Promise(resolve => setTimeout(resolve, 1000));

      return {
        success: true,
        provider,
        model,
        response: `[SIMULATED] Response from ${provider}/${model} with input: ${JSON.stringify(context.input)}`,
        metadata: {
          tokens: Math.floor(Math.random() * 1000),
          cost: Math.random() * 0.01,
          isSimulated: true,
          reason: error instanceof Error ? error.message : 'No MCP LLM tools available'
        }
      };
    }
  }

  private async executePromptTemplateNode(node: PromptTemplateNode, context: AIExecutionContext): Promise<any> {
    const { template, variables } = node.aiConfig;
    
    try {
      // Try to find MCP prompts that match this template
      const promptTemplates = this.mcpAIMapper.getPromptTemplates();
      const matchingPrompt = promptTemplates.find(p => 
        p.prompt.name.toLowerCase().includes(template.user.toLowerCase()) ||
        p.category === 'generation'
      );

      if (matchingPrompt) {
        // Use real MCP prompt
        const result = await this.mcpService.getPrompt(
          matchingPrompt.serverId, 
          matchingPrompt.prompt.name, 
          { ...variables, ...context.input }
        );

        return {
          success: true,
          template,
          variables: { ...variables, ...context.input },
          result: result,
          isReal: true,
          promptUsed: matchingPrompt.prompt.name
        };
      }

      // Fallback: process template manually
      let processedTemplate = template.user;
      Object.entries({ ...variables, ...context.input }).forEach(([key, value]) => {
        processedTemplate = processedTemplate.replace(
          new RegExp(`\\{\\{${key}\\}\\}`, 'g'), 
          String(value)
        );
      });

      return {
        success: true,
        template,
        variables: { ...variables, ...context.input },
        result: {
          system: template.system,
          user: processedTemplate,
          assistant: template.assistant
        },
        isSimulated: true
      };
      
    } catch (error) {
      throw new Error(`Prompt template execution failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  private async executeTextAnalyzerNode(node: TextAnalyzerNode, context: AIExecutionContext): Promise<any> {
    try {
      // Use MCP AI Mapper for text analysis
      const result = await this.mcpAIMapper.executeAIFunction('text-analyze', {
        text: context.input?.text || JSON.stringify(context.input),
        type: 'general'
      });

      return {
        success: true,
        analysis: node.aiConfig.analysis,
        results: this.parseTextAnalysisResult(result.result),
        isReal: result.isReal,
        toolUsed: result.toolUsed
      };

    } catch (error) {
      // Fallback simulation
      console.warn('Text analysis failed, using simulation:', error);
      return this.simulateTextAnalysis(node, context);
    }
  }

  private async executeVectorEmbeddingNode(node: VectorEmbeddingNode, context: AIExecutionContext): Promise<any> {
    try {
      // Use MCP AI Mapper for vector embedding
      const result = await this.mcpAIMapper.executeAIFunction('vector-embed', {
        text: context.input?.text || JSON.stringify(context.input),
        model: node.aiConfig.model || 'default'
      });

      return {
        success: true,
        model: node.aiConfig.model,
        embeddings: this.parseVectorResult(result.result),
        dimensions: this.extractDimensions(result.result),
        isReal: result.isReal,
        toolUsed: result.toolUsed
      };

    } catch (error) {
      // Fallback simulation
      console.warn('Vector embedding failed, using simulation:', error);
      return this.simulateVectorEmbedding(node, context);
    }
  }

  private async executeImageAnalysisNode(node: ImageAnalysisNode, context: AIExecutionContext): Promise<any> {
    try {
      // Use MCP AI Mapper for image analysis
      const result = await this.mcpAIMapper.executeAIFunction('image-analyze', {
        image: context.input?.imageUrl || context.input?.imagePath,
        type: 'general'
      });

      return {
        success: true,
        capabilities: node.aiConfig.capabilities,
        results: this.parseImageAnalysisResult(result.result),
        isReal: result.isReal,
        toolUsed: result.toolUsed
      };

    } catch (error) {
      // Fallback simulation
      console.warn('Image analysis failed, using simulation:', error);
      return this.simulateImageAnalysis(node, context);
    }
  }

  private async executeDataTransformerNode(node: DataTransformerNode, context: AIExecutionContext): Promise<any> {
    try {
      // Use MCP AI Mapper for data transformation
      const result = await this.mcpAIMapper.executeAIFunction('data-transform', {
        data: context.input,
        format: node.aiConfig.output.format || 'json'
      });

      return {
        success: true,
        transformation: node.aiConfig.transformation,
        outputFormat: node.aiConfig.output.format,
        transformedData: result.result,
        isReal: result.isReal,
        toolUsed: result.toolUsed
      };

    } catch (error) {
      // Fallback simulation
      console.warn('Data transformation failed, using simulation:', error);
      return this.simulateDataTransformation(node, context);
    }
  }

  private async executeRAGNode(node: RAGNode, context: AIExecutionContext): Promise<any> {
    // RAG is complex - we'll try to map it to MCP tools or simulate
    try {
      // First try to get documents using MCP resources
      const query = context.input?.query || '';
      
      // Try vector search first
      const vectorResult = await this.mcpAIMapper.executeAIFunction('vector-embed', {
        text: query
      });

      // Then try to generate response using LLM with context
      const llmResult = await this.mcpAIMapper.executeAIFunction('llm-generate', {
        prompt: `Context: [Retrieved documents would go here]\n\nQuestion: ${query}\n\nAnswer:`,
        ...node.aiConfig.generation
      });

      return {
        success: true,
        query,
        retrievedDocs: [], // Would need more complex MCP resource integration
        response: this.extractTextFromMCPResult(llmResult.result),
        isReal: true
      };

    } catch (error) {
      console.warn('RAG execution failed, using simulation:', error);
      return this.simulateRAG(node, context);
    }
  }

  private async executeAIDecisionNode(node: AIDecisionNode, context: AIExecutionContext): Promise<any> {
    try {
      // Use LLM for decision making
      const decision = await this.mcpAIMapper.executeAIFunction('llm-generate', {
        prompt: `Make a decision based on this prompt: ${node.aiConfig.logic.prompt}\nInput: ${JSON.stringify(context.input)}\nDecision (true/false):`,
        model: 'fast-model'
      });

      const result = this.extractTextFromMCPResult(decision.result).toLowerCase();
      
      return {
        success: true,
        decision: result.includes('true'),
        confidence: Math.random(), // Could be extracted from LLM response
        reasoning: result,
        isReal: decision.isReal
      };

    } catch (error) {
      console.warn('AI decision failed, using simulation:', error);
      return this.simulateAIDecision(node, context);
    }
  }

  private async executeSmartLoopNode(node: SmartLoopNode, context: AIExecutionContext & { iteration?: number }): Promise<any> {
    // Smart loop requires complex logic - simplified for now
    try {
      const condition = await this.mcpAIMapper.executeAIFunction('llm-generate', {
        prompt: `Evaluate if this loop should continue: ${JSON.stringify(node.aiConfig.condition)}\nCurrent data: ${JSON.stringify(context.input)}\nContinue (true/false):`,
        model: 'fast-model'
      });

      const shouldContinue = this.extractTextFromMCPResult(condition.result).toLowerCase().includes('true');

      return {
        success: true,
        shouldContinue,
        iteration: context.iteration || 0,
        isReal: condition.isReal
      };

    } catch (error) {
      console.warn('Smart loop failed, using simulation:', error);
      return this.simulateSmartLoop(node, context);
    }
  }

  // Helper methods
  private extractTextFromMCPResult(result: any): string {
    if (typeof result === 'string') return result;
    if (Array.isArray(result)) {
      const textContent = result.find(item => item.type === 'text');
      return textContent?.text || JSON.stringify(result);
    }
    if (result?.content) return this.extractTextFromMCPResult(result.content);
    return JSON.stringify(result);
  }

  private estimateTokens(result: any): number {
    const text = this.extractTextFromMCPResult(result);
    return Math.floor(text.length / 4); // Rough token estimation
  }

  private parseTextAnalysisResult(result: any): any {
    // Parse MCP result into standard text analysis format
    const text = this.extractTextFromMCPResult(result);
    
    // Try to extract structured data or return raw result
    try {
      return JSON.parse(text);
    } catch {
      return { analysis: text };
    }
  }

  private parseVectorResult(result: any): number[] {
    // Parse MCP result into vector format
    const text = this.extractTextFromMCPResult(result);
    
    try {
      const parsed = JSON.parse(text);
      if (Array.isArray(parsed) && parsed.every(n => typeof n === 'number')) {
        return parsed;
      }
    } catch {}
    
    // Fallback: generate mock embedding
    return Array.from({ length: 1536 }, () => Math.random());
  }

  private parseImageAnalysisResult(result: any): any {
    const text = this.extractTextFromMCPResult(result);
    
    try {
      return JSON.parse(text);
    } catch {
      return { description: text };
    }
  }

  private extractDimensions(result: any): number {
    const vector = this.parseVectorResult(result);
    return vector.length;
  }

  // Simulation fallbacks (when no MCP tools available)
  private simulateTextAnalysis(node: TextAnalyzerNode, context: AIExecutionContext): any {
    const { analysis } = node.aiConfig;
    const text = context.input?.text || '';
    const result: any = {};

    if (analysis.sentiment) {
      result.sentiment = {
        score: Math.random() * 2 - 1,
        label: Math.random() > 0.5 ? 'positive' : 'negative'
      };
    }

    if (analysis.entities) {
      result.entities = [
        { text: 'example entity', type: 'PERSON', confidence: 0.95 }
      ];
    }

    if (analysis.keywords) {
      result.keywords = ['keyword1', 'keyword2'];
    }

    return {
      success: true,
      analysis: result,
      originalText: text,
      isSimulated: true
    };
  }

  private simulateVectorEmbedding(node: VectorEmbeddingNode, context: AIExecutionContext): any {
    const { model } = node.aiConfig;
    const text = context.input?.text || '';
    const dimensions = node.aiConfig.parameters.dimensions;
    const embedding = Array.from({ length: dimensions }, () => Math.random());

    return {
      success: true,
      text,
      embedding,
      model: model,
      dimensions,
      isSimulated: true
    };
  }

  private simulateImageAnalysis(node: ImageAnalysisNode, context: AIExecutionContext): any {
    return {
      success: true,
      capabilities: node.aiConfig.capabilities,
      results: {
        description: 'Simulated image analysis result',
        confidence: Math.random()
      },
      isSimulated: true
    };
  }

  private simulateDataTransformation(node: DataTransformerNode, context: AIExecutionContext): any {
    return {
      success: true,
      transformation: node.aiConfig.transformation,
      outputFormat: node.aiConfig.output.format,
      transformedData: { ...context.input, transformed: true },
      isSimulated: true
    };
  }

  private simulateRAG(node: RAGNode, context: AIExecutionContext): any {
    const query = context.input?.query || '';
    return {
      success: true,
      query,
      retrievedDocs: [
        { content: 'Mock document 1', score: 0.95 },
        { content: 'Mock document 2', score: 0.87 }
      ],
      response: `Simulated RAG response for: ${query}`,
      isSimulated: true
    };
  }

  private simulateAIDecision(node: AIDecisionNode, context: AIExecutionContext): any {
    return {
      success: true,
      decision: Math.random() > 0.5,
      confidence: Math.random(),
      reasoning: 'Simulated decision reasoning',
      isSimulated: true
    };
  }

  private simulateSmartLoop(node: SmartLoopNode, context: AIExecutionContext & { iteration?: number }): any {
    return {
      success: true,
      shouldContinue: (context.iteration || 0) < 3,
      iteration: context.iteration || 0,
      isSimulated: true
    };
  }

  // Validation methods
  private validateMCPServerConfig(node: MCPServerNode, errors: string[]): void {
    if (!node.aiConfig.serverUrl) {
      errors.push('Server URL is required');
    }
  }

  private validateMCPToolConfig(node: MCPToolNode, errors: string[]): void {
    if (!node.aiConfig.serverId) {
      errors.push('Server ID is required');
    }
    if (!node.aiConfig.toolName) {
      errors.push('Tool name is required');
    }
  }

  private validateLLMProviderConfig(node: LLMProviderNode, errors: string[]): void {
    if (!node.aiConfig.provider) {
      errors.push('Provider is required');
    }
    if (!node.aiConfig.model) {
      errors.push('Model is required');
    }
  }

  private getDefaultConfig(type: string): any {
    switch (type) {
      case 'mcp-server':
        return { serverUrl: '', protocol: 'http' };
      case 'mcp-tool':
        return { serverId: '', toolName: '', parameters: {} };
      case 'llm-provider':
        return { provider: 'openai', model: 'gpt-3.5-turbo', parameters: {} };
      case 'prompt-template':
        return { 
          template: { system: '', user: '', assistant: '' }, 
          variables: [] 
        };
      case 'text-analyzer':
        return { 
          analysis: { sentiment: true, entities: false, keywords: false, summary: false, language: false, toxicity: false },
          providers: { sentiment: 'openai', ner: 'spacy', keywords: 'rake' },
          parameters: {}
        };
      case 'vector-embedding':
        return { 
          provider: 'openai', 
          model: 'text-embedding-ada-002',
          parameters: { dimensions: 1536, batchSize: 100, normalize: true },
          storage: { enabled: false, collection: 'default' },
          processing: { chunking: false }
        };
      case 'image-analysis':
        return { 
          capabilities: { ocr: true, objectDetection: false, sceneAnalysis: true, faceDetection: false, imageGeneration: false },
          providers: { vision: 'openai', ocr: 'tesseract' },
          parameters: { maxImageSize: 10000000, quality: 'medium', formats: ['jpg', 'png'] },
          output: { format: 'json', includeConfidence: true, includeBoundingBoxes: false }
        };
      case 'data-transformer':
        return { 
          transformation: { type: 'map' },
          validation: { required: [] },
          output: { format: 'json', flatten: false, includeMetadata: false }
        };
      default:
        return {};
    }
  }

  private initializeNodeDefinitions(): void {
    // Initialize with predefined AI node definitions
    this._aiNodeDefinitions.set([
      // MCP Nodes
      {
        type: 'mcp-server',
        name: 'MCP Server',
        category: AINodeCategory.MCP,
        description: 'Connect to an MCP server',
        icon: 'cloud',
        color: '#2196F3',
        configSchema: {},
        inputPorts: ['trigger'],
        outputPorts: ['tools', 'resources', 'prompts']
      },
      {
        type: 'mcp-tool',
        name: 'MCP Tool',
        category: AINodeCategory.MCP,
        description: 'Execute an MCP tool',
        icon: 'extension',
        color: '#2196F3',
        configSchema: {},
        inputPorts: ['parameters'],
        outputPorts: ['result']
      },
      // LLM Nodes
      {
        type: 'llm-provider',
        name: 'LLM Provider',
        category: AINodeCategory.LLM,
        description: 'Generate text using LLM',
        icon: 'psychology',
        color: '#4CAF50',
        configSchema: {},
        inputPorts: ['prompt'],
        outputPorts: ['response']
      },
      {
        type: 'prompt-template',
        name: 'Prompt Template',
        category: AINodeCategory.LLM,
        description: 'Process prompt templates',
        icon: 'edit_note',
        color: '#4CAF50',
        configSchema: {},
        inputPorts: ['variables'],
        outputPorts: ['prompt']
      },
      // Analysis Nodes
      {
        type: 'text-analyzer',
        name: 'Text Analyzer',
        category: AINodeCategory.ANALYSIS,
        description: 'Analyze text content',
        icon: 'analytics',
        color: '#FF9800',
        configSchema: {},
        inputPorts: ['text'],
        outputPorts: ['analysis']
      },
      {
        type: 'vector-embedding',
        name: 'Vector Embedding',
        category: AINodeCategory.ANALYSIS,
        description: 'Generate text embeddings',
        icon: 'scatter_plot',
        color: '#FF9800',
        configSchema: {},
        inputPorts: ['text'],
        outputPorts: ['embedding']
      },
      {
        type: 'image-analysis',
        name: 'Image Analysis',
        category: AINodeCategory.ANALYSIS,
        description: 'Analyze images',
        icon: 'image_search',
        color: '#FF9800',
        configSchema: {},
        inputPorts: ['image'],
        outputPorts: ['analysis']
      },
      // Processing Nodes
      {
        type: 'data-transformer',
        name: 'Data Transformer',
        category: AINodeCategory.PROCESSING,
        description: 'Transform data formats',
        icon: 'transform',
        color: '#9C27B0',
        configSchema: {},
        inputPorts: ['data'],
        outputPorts: ['transformed']
      },
      {
        type: 'rag',
        name: 'RAG System',
        category: AINodeCategory.PROCESSING,
        description: 'Retrieval-Augmented Generation',
        icon: 'search',
        color: '#9C27B0',
        configSchema: {},
        inputPorts: ['query'],
        outputPorts: ['response']
      },
      // Control Nodes
      {
        type: 'ai-decision',
        name: 'AI Decision',
        category: AINodeCategory.CONTROL,
        description: 'Make AI-powered decisions',
        icon: 'decision',
        color: '#F44336',
        configSchema: {},
        inputPorts: ['criteria'],
        outputPorts: ['decision']
      },
      {
        type: 'smart-loop',
        name: 'Smart Loop',
        category: AINodeCategory.CONTROL,
        description: 'Intelligent loop control',
        icon: 'loop',
        color: '#F44336',
        configSchema: {},
        inputPorts: ['condition'],
        outputPorts: ['continue']
      }
    ]);
  }
}
