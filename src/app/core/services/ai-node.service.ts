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

@Injectable({
  providedIn: 'root'
})
export class AINodeService {
  private mcpService = inject(MCPService);
  private workflowService = inject(WorkflowService);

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
    // Mock implementation - in real app, integrate with actual LLM providers
    const { provider, model, parameters } = node.aiConfig;
    
    // Simulate API call delay
    await new Promise(resolve => setTimeout(resolve, 1000));

    return {
      success: true,
      provider,
      model,
      response: `Mock response from ${provider}/${model} with input: ${JSON.stringify(context.input)}`,
      metadata: {
        tokens: Math.floor(Math.random() * 1000),
        cost: Math.random() * 0.01
      }
    };
  }

  private async executePromptTemplateNode(node: PromptTemplateNode, context: AIExecutionContext): Promise<any> {
    const { template, variables } = node.aiConfig;
    
    // Process template variables
    let processedPrompt = template.user;
    
    variables.forEach(variable => {
      const value = context.input[variable.name] || variable.defaultValue || '';
      processedPrompt = processedPrompt.replace(`{{${variable.name}}}`, String(value));
    });

    return {
      success: true,
      prompt: {
        system: template.system,
        user: processedPrompt,
        assistant: template.assistant
      },
      variables: variables.map(v => ({
        name: v.name,
        value: context.input[v.name] || v.defaultValue
      }))
    };
  }

  private async executeTextAnalyzerNode(node: TextAnalyzerNode, context: AIExecutionContext): Promise<any> {
    const { analysis } = node.aiConfig;
    const text = context.input.text || '';

    // Mock text analysis
    const result: any = {};

    if (analysis.sentiment) {
      result.sentiment = {
        score: Math.random() * 2 - 1, // -1 to 1
        label: Math.random() > 0.5 ? 'positive' : 'negative'
      };
    }

    if (analysis.entities) {
      result.entities = [
        { text: 'example entity', type: 'PERSON', confidence: 0.95 },
        { text: 'another entity', type: 'ORG', confidence: 0.87 }
      ];
    }

    if (analysis.keywords) {
      result.keywords = ['keyword1', 'keyword2', 'keyword3'];
    }

    if (analysis.summary) {
      result.summary = `Summary of: ${text.substring(0, 100)}...`;
    }

    return {
      success: true,
      analysis: result,
      originalText: text
    };
  }

  private async executeVectorEmbeddingNode(node: VectorEmbeddingNode, context: AIExecutionContext): Promise<any> {
    const { provider, model, parameters } = node.aiConfig;
    const text = context.input.text || '';

    // Mock embedding generation
    const embedding = Array.from({ length: parameters.dimensions }, () => Math.random());

    return {
      success: true,
      text,
      embedding,
      provider,
      model,
      metadata: {
        dimensions: parameters.dimensions,
        model: model
      }
    };
  }

  private async executeRAGNode(node: RAGNode, context: AIExecutionContext): Promise<any> {
    const { retrieval, generation } = node.aiConfig;
    const query = context.input.query || '';

    // Mock RAG pipeline
    const retrievedDocs = [
      { content: 'Mock document 1', score: 0.95 },
      { content: 'Mock document 2', score: 0.87 },
      { content: 'Mock document 3', score: 0.73 }
    ].slice(0, retrieval.topK);

    const generatedResponse = `Based on the retrieved documents, here's the answer to "${query}": Mock generated response using the context.`;

    return {
      success: true,
      query,
      retrievedDocuments: retrievedDocs,
      generatedResponse,
      metadata: {
        retrievalScore: Math.max(...retrievedDocs.map(d => d.score)),
        contextLength: retrievedDocs.reduce((acc, doc) => acc + doc.content.length, 0)
      }
    };
  }

  private async executeAIDecisionNode(node: AIDecisionNode, context: AIExecutionContext): Promise<any> {
    const { logic, fallback } = node.aiConfig;
    const input = context.input;

    // Mock AI decision making
    const decision = logic.options[Math.floor(Math.random() * logic.options.length)];
    const confidence = Math.random();

    if (confidence < logic.confidence) {
      return {
        success: true,
        decision: fallback.defaultOption,
        confidence,
        reasoning: 'Fell back to default due to low confidence',
        requiresHumanReview: fallback.humanReview
      };
    }

    return {
      success: true,
      decision: decision.value,
      confidence,
      reasoning: `Selected ${decision.label} based on input analysis`,
      requiresHumanReview: false
    };
  }

  private async executeSmartLoopNode(node: SmartLoopNode, context: AIExecutionContext): Promise<any> {
    const { condition, optimization } = node.aiConfig;
    
    // Mock smart loop execution
    const iterations = Math.floor(Math.random() * condition.maxIterations) + 1;
    const results = [];

    for (let i = 0; i < iterations; i++) {
      results.push({
        iteration: i + 1,
        result: `Mock result ${i + 1}`,
        shouldContinue: i < iterations - 1
      });

      if (optimization.earlyExit && Math.random() > 0.7) {
        break;
      }
    }

    return {
      success: true,
      iterations: results.length,
      results,
      terminated: results.length < condition.maxIterations ? 'early_exit' : 'max_iterations'
    };
  }

  private async executeImageAnalysisNode(node: ImageAnalysisNode, context: AIExecutionContext): Promise<any> {
    const { capabilities, providers } = node.aiConfig;
    const imageUrl = context.input.imageUrl || context.input.image;

    const analysis: any = {};

    if (capabilities.ocr) {
      analysis.ocr = {
        text: 'Mock extracted text from image',
        confidence: 0.92
      };
    }

    if (capabilities.objectDetection) {
      analysis.objects = [
        { label: 'person', confidence: 0.95, bbox: [10, 20, 100, 200] },
        { label: 'car', confidence: 0.87, bbox: [150, 50, 250, 150] }
      ];
    }

    if (capabilities.sceneAnalysis) {
      analysis.scene = {
        description: 'A street scene with people and vehicles',
        tags: ['outdoor', 'urban', 'daytime']
      };
    }

    return {
      success: true,
      imageUrl,
      analysis,
      provider: providers.vision
    };
  }

  private async executeDataTransformerNode(node: DataTransformerNode, context: AIExecutionContext): Promise<any> {
    const { transformation, output } = node.aiConfig;
    const data = context.input.data || context.input;

    let transformedData = data;

    switch (transformation.type) {
      case 'map':
        if (transformation.mapping && Array.isArray(data)) {
          transformedData = data.map(item => {
            const mapped: any = {};
            Object.entries(transformation.mapping!).forEach(([key, value]) => {
              mapped[key] = item[value];
            });
            return mapped;
          });
        }
        break;

      case 'filter':
        if (transformation.filterCondition && Array.isArray(data)) {
          // Mock filtering - in real implementation, use proper expression evaluation
          transformedData = data.filter(() => Math.random() > 0.3);
        }
        break;

      case 'ai-transform':
        // Mock AI transformation
        transformedData = {
          original: data,
          transformed: `AI-transformed version of the data`,
          aiPrompt: transformation.aiPrompt
        };
        break;
    }

    return {
      success: true,
      originalData: data,
      transformedData,
      transformation: transformation.type,
      outputFormat: output.format
    };
  }

  // Validation methods

  private validateMCPServerConfig(node: MCPServerNode, errors: string[]): void {
    if (!node.aiConfig.serverUrl) {
      errors.push('Server URL is required');
    }
    if (!node.aiConfig.protocol) {
      errors.push('Protocol is required');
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
    if (!node.aiConfig.credentials?.apiKey && node.aiConfig.provider !== 'ollama') {
      errors.push('API key is required for this provider');
    }
  }

  private getDefaultConfig(type: string): any {
    const defaults: Record<string, any> = {
      'mcp-server': {
        serverUrl: '',
        protocol: 'http',
        timeout: 30000,
        autoDiscovery: true
      },
      'mcp-tool': {
        serverId: '',
        toolName: '',
        parameters: {},
        dynamicSchema: true,
        execution: {
          retries: 3,
          timeout: 30000,
          caching: false
        }
      },
      'llm-provider': {
        provider: 'openai',
        model: 'gpt-3.5-turbo',
        parameters: {
          temperature: 0.7,
          maxTokens: 1000
        },
        credentials: {},
        rateLimiting: {
          rpm: 1000,
          tpm: 60000
        },
        costTracking: {
          enabled: true,
          inputTokenCost: 0.0015,
          outputTokenCost: 0.002
        }
      },
      'prompt-template': {
        template: {
          user: 'Please analyze: {{input}}'
        },
        variables: [
          {
            name: 'input',
            type: 'string',
            required: true,
            description: 'Input text to analyze'
          }
        ],
        chaining: {
          useContext: false,
          contextWindow: 5,
          contextStrategy: 'sliding'
        },
        formatting: {
          outputFormat: 'text',
          escapeHtml: true
        }
      }
    };

    return defaults[type] || {};
  }

  private initializeNodeDefinitions(): void {
    const definitions: AINodeDefinition[] = [
      // MCP Integration
      {
        type: 'mcp-server',
        category: AINodeCategory.MCP,
        name: 'MCP Server',
        description: 'Connect to a Model Context Protocol server',
        icon: 'dns',
        color: '#4285f4',
        configSchema: {},
        inputPorts: [],
        outputPorts: ['tools', 'resources', 'prompts']
      },
      {
        type: 'mcp-tool',
        category: AINodeCategory.MCP,
        name: 'MCP Tool',
        description: 'Execute a tool from an MCP server',
        icon: 'build',
        color: '#34a853',
        configSchema: {},
        inputPorts: ['parameters'],
        outputPorts: ['result']
      },

      // Language Models
      {
        type: 'llm-provider',
        category: AINodeCategory.LLM,
        name: 'LLM Provider',
        description: 'Connect to a language model provider (OpenAI, Anthropic, etc.)',
        icon: 'psychology',
        color: '#ea4335',
        configSchema: {},
        inputPorts: ['prompt'],
        outputPorts: ['response', 'metadata']
      },
      {
        type: 'prompt-template',
        category: AINodeCategory.LLM,
        name: 'Prompt Template',
        description: 'Create dynamic prompts with variables',
        icon: 'article',
        color: '#fbbc04',
        configSchema: {},
        inputPorts: ['variables'],
        outputPorts: ['prompt']
      },

      // Analysis & Understanding
      {
        type: 'text-analyzer',
        category: AINodeCategory.ANALYSIS,
        name: 'Text Analyzer',
        description: 'Analyze text for sentiment, entities, keywords',
        icon: 'text_fields',
        color: '#9c27b0',
        configSchema: {},
        inputPorts: ['text'],
        outputPorts: ['analysis']
      },
      {
        type: 'vector-embedding',
        category: AINodeCategory.ANALYSIS,
        name: 'Vector Embedding',
        description: 'Generate vector embeddings for text',
        icon: 'scatter_plot',
        color: '#00bcd4',
        configSchema: {},
        inputPorts: ['text'],
        outputPorts: ['embedding']
      },
      {
        type: 'rag',
        category: AINodeCategory.ANALYSIS,
        name: 'RAG Pipeline',
        description: 'Retrieval Augmented Generation',
        icon: 'search',
        color: '#ff5722',
        configSchema: {},
        inputPorts: ['query'],
        outputPorts: ['answer', 'sources']
      },

      // Control Flow
      {
        type: 'ai-decision',
        category: AINodeCategory.CONTROL,
        name: 'AI Decision',
        description: 'Make decisions using AI',
        icon: 'alt_route',
        color: '#795548',
        configSchema: {},
        inputPorts: ['data'],
        outputPorts: ['decision', 'reasoning']
      },
      {
        type: 'smart-loop',
        category: AINodeCategory.CONTROL,
        name: 'Smart Loop',
        description: 'AI-controlled iteration and looping',
        icon: 'loop',
        color: '#607d8b',
        configSchema: {},
        inputPorts: ['data'],
        outputPorts: ['results']
      },

      // Multimedia
      {
        type: 'image-analysis',
        category: AINodeCategory.MULTIMEDIA,
        name: 'Image Analysis',
        description: 'Analyze images with AI vision',
        icon: 'image_search',
        color: '#e91e63',
        configSchema: {},
        inputPorts: ['image'],
        outputPorts: ['analysis']
      },

      // Data Transformation
      {
        type: 'data-transformer',
        category: AINodeCategory.TRANSFORMATION,
        name: 'Data Transformer',
        description: 'Transform data with AI assistance',
        icon: 'transform',
        color: '#3f51b5',
        configSchema: {},
        inputPorts: ['data'],
        outputPorts: ['transformed']
      }
    ];

    this._aiNodeDefinitions.set(definitions);
  }
}
