/**
 * AI Node Types for Advanced Workflow Automation
 */

import { WorkflowNode } from '../services/workflow.service';
import { MCPTool, MCPResource, MCPPrompt } from './mcp.types';

// Base AI Node
export interface AINode extends WorkflowNode {
  aiType: 'mcp-server' | 'mcp-tool' | 'llm-provider' | 'prompt-template' | 
          'text-analyzer' | 'vector-embedding' | 'rag' | 'ai-decision' | 
          'smart-loop' | 'image-analysis' | 'data-transformer';
  aiConfig: Record<string, any>;
}

// MCP Server Node
export interface MCPServerNode extends AINode {
  aiType: 'mcp-server';
  aiConfig: {
    serverUrl: string;
    protocol: 'stdio' | 'websocket' | 'http' | 'sse';
    authentication?: {
      type: 'bearer' | 'api-key' | 'basic';
      credentials: Record<string, string>;
    };
    timeout: number;
    autoDiscovery: boolean;
    discovered?: {
      tools: MCPTool[];
      resources: MCPResource[];
      prompts: MCPPrompt[];
    };
  };
}

// MCP Tool Node
export interface MCPToolNode extends AINode {
  aiType: 'mcp-tool';
  aiConfig: {
    serverId: string;
    toolName: string;
    parameters: Record<string, any>;
    dynamicSchema: boolean;
    execution: {
      retries: number;
      timeout: number;
      caching: boolean;
      cacheTTL?: number;
    };
  };
}

// LLM Provider Node
export interface LLMProviderNode extends AINode {
  aiType: 'llm-provider';
  aiConfig: {
    provider: 'openai' | 'anthropic' | 'ollama' | 'azure' | 'custom';
    model: string;
    parameters: {
      temperature: number;
      maxTokens: number;
      topP?: number;
      frequencyPenalty?: number;
      presencePenalty?: number;
      systemPrompt?: string;
    };
    credentials: {
      apiKey?: string;
      endpoint?: string;
    };
    rateLimiting: {
      rpm: number; // requests per minute
      tpm: number; // tokens per minute
    };
    costTracking: {
      enabled: boolean;
      inputTokenCost: number;
      outputTokenCost: number;
    };
  };
}

// Prompt Template Node
export interface PromptTemplateNode extends AINode {
  aiType: 'prompt-template';
  aiConfig: {
    template: {
      system?: string;
      user: string;
      assistant?: string;
    };
    variables: Array<{
      name: string;
      type: 'string' | 'number' | 'boolean' | 'array' | 'object';
      required: boolean;
      defaultValue?: any;
      description?: string;
    }>;
    chaining: {
      useContext: boolean;
      contextWindow: number;
      contextStrategy: 'sliding' | 'summarize' | 'truncate';
    };
    formatting: {
      outputFormat: 'text' | 'json' | 'markdown' | 'html';
      escapeHtml: boolean;
    };
  };
}

// Text Analyzer Node
export interface TextAnalyzerNode extends AINode {
  aiType: 'text-analyzer';
  aiConfig: {
    analysis: {
      sentiment: boolean;
      entities: boolean;
      keywords: boolean;
      summary: boolean;
      language: boolean;
      toxicity: boolean;
    };
    providers: {
      sentiment: 'openai' | 'textblob' | 'vader' | 'custom';
      ner: 'spacy' | 'openai' | 'azure' | 'custom';
      keywords: 'rake' | 'yake' | 'openai' | 'custom';
    };
    parameters: {
      language?: string;
      confidence?: number;
      maxKeywords?: number;
    };
  };
}

// Vector Embedding Node
export interface VectorEmbeddingNode extends AINode {
  aiType: 'vector-embedding';
  aiConfig: {
    provider: 'openai' | 'huggingface' | 'sentence-transformers' | 'custom';
    model: string;
    parameters: {
      dimensions: number;
      batchSize: number;
      normalize: boolean;
    };
    storage: {
      enabled: boolean;
      vectorDb?: 'pinecone' | 'weaviate' | 'chroma' | 'qdrant';
      collection: string;
      metadata?: Record<string, any>;
    };
    processing: {
      chunking: boolean;
      chunkSize?: number;
      overlap?: number;
    };
  };
}

// RAG Node
export interface RAGNode extends AINode {
  aiType: 'rag';
  aiConfig: {
    retrieval: {
      vectorStore: string;
      topK: number;
      threshold: number;
      reranking: boolean;
      rerankingModel?: string;
    };
    generation: {
      llmProvider: string;
      contextTemplate: string;
      maxContextTokens: number;
      citeSources: boolean;
    };
    optimization: {
      caching: boolean;
      compression: boolean;
      fallback: 'web-search' | 'default-response' | 'error';
    };
  };
}

// AI Decision Node
export interface AIDecisionNode extends AINode {
  aiType: 'ai-decision';
  aiConfig: {
    logic: {
      prompt: string;
      options: Array<{
        value: string;
        label: string;
        description?: string;
      }>;
      confidence: number;
      reasoning: boolean;
    };
    fallback: {
      defaultOption: string;
      humanReview: boolean;
      escalation?: {
        webhook?: string;
        email?: string;
      };
    };
    validation: {
      multipleAttempts: boolean;
      maxAttempts: number;
      consensusRequired?: number;
    };
  };
}

// Smart Loop Node
export interface SmartLoopNode extends AINode {
  aiType: 'smart-loop';
  aiConfig: {
    condition: {
      type: 'ai-evaluated' | 'rule-based' | 'count-based';
      aiPrompt?: string;
      rules?: Array<{
        field: string;
        operator: 'equals' | 'contains' | 'greater' | 'less';
        value: any;
      }>;
      maxIterations: number;
    };
    optimization: {
      earlyExit: boolean;
      progressTracking: boolean;
      adaptiveThreshold: boolean;
    };
    outputs: {
      aggregation: 'collect' | 'summarize' | 'count' | 'custom';
      customAggregation?: string;
    };
  };
}

// Image Analysis Node
export interface ImageAnalysisNode extends AINode {
  aiType: 'image-analysis';
  aiConfig: {
    capabilities: {
      ocr: boolean;
      objectDetection: boolean;
      sceneAnalysis: boolean;
      faceDetection: boolean;
      imageGeneration: boolean;
    };
    providers: {
      vision: 'openai' | 'google' | 'azure' | 'aws' | 'custom';
      ocr: 'tesseract' | 'azure' | 'google' | 'aws';
    };
    parameters: {
      maxImageSize: number;
      quality: 'low' | 'medium' | 'high';
      formats: string[];
    };
    output: {
      format: 'json' | 'text' | 'structured';
      includeConfidence: boolean;
      includeBoundingBoxes: boolean;
    };
  };
}

// Data Transformer Node
export interface DataTransformerNode extends AINode {
  aiType: 'data-transformer';
  aiConfig: {
    transformation: {
      type: 'map' | 'filter' | 'reduce' | 'group' | 'sort' | 'ai-transform';
      aiPrompt?: string;
      mapping?: Record<string, string>;
      filterCondition?: string;
    };
    validation: {
      schema?: object;
      required: string[];
      customValidation?: string;
    };
    output: {
      format: 'json' | 'csv' | 'xml' | 'yaml';
      flatten: boolean;
      includeMetadata: boolean;
    };
  };
}

// AI Node Categories for UI
export enum AINodeCategory {
  MCP = 'MCP Integration',
  LLM = 'Language Models',
  PROCESSING = 'Data Processing', 
  ANALYSIS = 'Analysis & Understanding',
  CONTROL = 'Control Flow',
  MULTIMEDIA = 'Multimedia',
  TRANSFORMATION = 'Data Transformation'
}

// AI Node Registry
export interface AINodeDefinition {
  type: string;
  category: AINodeCategory;
  name: string;
  description: string;
  icon: string;
  color: string;
  configSchema: object;
  inputPorts: string[];
  outputPorts: string[];
  requiredCapabilities?: string[];
}

// Execution Context for AI Nodes
export interface AIExecutionContext {
  nodeId: string;
  executionId: string;
  input: any;
  previousResults?: Record<string, any>;
  metadata: {
    timestamp: Date;
    userId?: string;
    workflow: {
      id: string;
      name: string;
    };
  };
  costs?: {
    tokens: number;
    estimatedCost: number;
  };
}
