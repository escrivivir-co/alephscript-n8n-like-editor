export interface AIProvider {
  name: string;
  type: 'openai' | 'anthropic' | 'ollama' | 'groq' | 'custom';
  config: AIProviderConfig;
}

export interface AIProviderConfig {
  baseUrl?: string;
  apiKey?: string;
  model: string;
  maxTokens?: number;
  temperature?: number;
  timeout?: number;
}

export interface AIRequest {
  prompt: string;
  systemPrompt?: string;
  context?: any;
  maxTokens?: number;
  temperature?: number;
}

export interface AIResponse {
  content: string;
  usage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  model?: string;
}

export abstract class BaseAIProvider {
  abstract name: string;
  abstract type: AIProvider['type'];
  protected config: AIProviderConfig;

  constructor(config: AIProviderConfig) {
    this.config = config;
  }

  abstract generateCompletion(request: AIRequest): Promise<AIResponse>;
  abstract isConfigured(): boolean;
  abstract testConnection(): Promise<boolean>;
}

// OpenAI Provider
export class OpenAIProvider extends BaseAIProvider {
  name = 'OpenAI';
  type: AIProvider['type'] = 'openai';

  async generateCompletion(request: AIRequest): Promise<AIResponse> {
    if (!this.isConfigured()) {
      throw new Error('OpenAI provider is not configured');
    }

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.config.apiKey}`
      },
      body: JSON.stringify({
        model: this.config.model || 'gpt-4',
        messages: [
          ...(request.systemPrompt ? [{ role: 'system', content: request.systemPrompt }] : []),
          { role: 'user', content: request.prompt }
        ],
        max_tokens: request.maxTokens || this.config.maxTokens || 1000,
        temperature: request.temperature ?? this.config.temperature ?? 0.7
      })
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.statusText}`);
    }

    const data = await response.json();
    
    return {
      content: data.choices[0]?.message?.content || '',
      usage: {
        promptTokens: data.usage?.prompt_tokens || 0,
        completionTokens: data.usage?.completion_tokens || 0,
        totalTokens: data.usage?.total_tokens || 0
      },
      model: data.model
    };
  }

  isConfigured(): boolean {
    return !!(this.config.apiKey && this.config.model);
  }

  async testConnection(): Promise<boolean> {
    try {
      await this.generateCompletion({ 
        prompt: 'Test connection', 
        maxTokens: 10 
      });
      return true;
    } catch {
      return false;
    }
  }
}

// Anthropic Provider
export class AnthropicProvider extends BaseAIProvider {
  name = 'Anthropic';
  type: AIProvider['type'] = 'anthropic';

  async generateCompletion(request: AIRequest): Promise<AIResponse> {
    if (!this.isConfigured()) {
      throw new Error('Anthropic provider is not configured');
    }

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.config.apiKey!,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: this.config.model || 'claude-3-sonnet-20240229',
        max_tokens: request.maxTokens || this.config.maxTokens || 1000,
        messages: [
          { role: 'user', content: request.prompt }
        ],
        ...(request.systemPrompt && { system: request.systemPrompt })
      })
    });

    if (!response.ok) {
      throw new Error(`Anthropic API error: ${response.statusText}`);
    }

    const data = await response.json();
    
    return {
      content: data.content[0]?.text || '',
      usage: {
        promptTokens: data.usage?.input_tokens || 0,
        completionTokens: data.usage?.output_tokens || 0,
        totalTokens: (data.usage?.input_tokens || 0) + (data.usage?.output_tokens || 0)
      },
      model: data.model
    };
  }

  isConfigured(): boolean {
    return !!(this.config.apiKey && this.config.model);
  }

  async testConnection(): Promise<boolean> {
    try {
      await this.generateCompletion({ 
        prompt: 'Test connection', 
        maxTokens: 10 
      });
      return true;
    } catch {
      return false;
    }
  }
}

// Ollama Provider
export class OllamaProvider extends BaseAIProvider {
  name = 'Ollama';
  type: AIProvider['type'] = 'ollama';

  async generateCompletion(request: AIRequest): Promise<AIResponse> {
    if (!this.isConfigured()) {
      throw new Error('Ollama provider is not configured');
    }

    const baseUrl = this.config.baseUrl || 'http://localhost:11434';
    const response = await fetch(`${baseUrl}/api/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: this.config.model,
        prompt: request.systemPrompt ? 
          `${request.systemPrompt}\n\nUser: ${request.prompt}` : 
          request.prompt,
        stream: false,
        options: {
          temperature: request.temperature ?? this.config.temperature ?? 0.7,
          num_predict: request.maxTokens || this.config.maxTokens || 1000
        }
      })
    });

    if (!response.ok) {
      throw new Error(`Ollama API error: ${response.statusText}`);
    }

    const data = await response.json();
    
    return {
      content: data.response || '',
      usage: {
        promptTokens: 0, // Ollama doesn't provide token counts
        completionTokens: 0,
        totalTokens: 0
      },
      model: data.model
    };
  }

  isConfigured(): boolean {
    return !!(this.config.model);
  }

  async testConnection(): Promise<boolean> {
    try {
      const baseUrl = this.config.baseUrl || 'http://localhost:11434';
      const response = await fetch(`${baseUrl}/api/tags`);
      return response.ok;
    } catch {
      return false;
    }
  }
}

// Groq Provider
export class GroqProvider extends BaseAIProvider {
  name = 'Groq';
  type: AIProvider['type'] = 'groq';

  async generateCompletion(request: AIRequest): Promise<AIResponse> {
    if (!this.isConfigured()) {
      throw new Error('Groq provider is not configured');
    }

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.config.apiKey}`
      },
      body: JSON.stringify({
        model: this.config.model || 'mixtral-8x7b-32768',
        messages: [
          ...(request.systemPrompt ? [{ role: 'system', content: request.systemPrompt }] : []),
          { role: 'user', content: request.prompt }
        ],
        max_tokens: request.maxTokens || this.config.maxTokens || 1000,
        temperature: request.temperature ?? this.config.temperature ?? 0.7
      })
    });

    if (!response.ok) {
      throw new Error(`Groq API error: ${response.statusText}`);
    }

    const data = await response.json();
    
    return {
      content: data.choices[0]?.message?.content || '',
      usage: {
        promptTokens: data.usage?.prompt_tokens || 0,
        completionTokens: data.usage?.completion_tokens || 0,
        totalTokens: data.usage?.total_tokens || 0
      },
      model: data.model
    };
  }

  isConfigured(): boolean {
    return !!(this.config.apiKey && this.config.model);
  }

  async testConnection(): Promise<boolean> {
    try {
      await this.generateCompletion({ 
        prompt: 'Test connection', 
        maxTokens: 10 
      });
      return true;
    } catch {
      return false;
    }
  }
}

// Presets for common models
export const AI_PROVIDER_PRESETS: Record<string, Partial<AIProviderConfig>> = {
  // OpenAI
  'gpt-4': { model: 'gpt-4', maxTokens: 2000, temperature: 0.7 },
  'gpt-4-turbo': { model: 'gpt-4-turbo-preview', maxTokens: 4000, temperature: 0.7 },
  'gpt-3.5-turbo': { model: 'gpt-3.5-turbo', maxTokens: 1000, temperature: 0.7 },
  
  // Anthropic
  'claude-3-opus': { model: 'claude-3-opus-20240229', maxTokens: 2000, temperature: 0.7 },
  'claude-3-sonnet': { model: 'claude-3-sonnet-20240229', maxTokens: 2000, temperature: 0.7 },
  'claude-3-haiku': { model: 'claude-3-haiku-20240307', maxTokens: 1000, temperature: 0.7 },
  
  // Groq
  'mixtral-8x7b': { model: 'mixtral-8x7b-32768', maxTokens: 8000, temperature: 0.7 },
  'llama2-70b': { model: 'llama2-70b-4096', maxTokens: 4000, temperature: 0.7 },
  
  // Ollama (common models)
  'llama2': { model: 'llama2', maxTokens: 2000, temperature: 0.7 },
  'codellama': { model: 'codellama', maxTokens: 2000, temperature: 0.3 },
  'mistral': { model: 'mistral', maxTokens: 2000, temperature: 0.7 },
  'dolphin-mixtral': { model: 'dolphin-mixtral', maxTokens: 2000, temperature: 0.7 }
};
