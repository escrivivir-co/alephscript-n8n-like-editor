import { Injectable, signal, effect, Inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { 
  AIProvider, 
  AIProviderConfig, 
  BaseAIProvider, 
  OpenAIProvider, 
  AnthropicProvider, 
  OllamaProvider, 
  GroqProvider,
  AIRequest,
  AIResponse,
  AI_PROVIDER_PRESETS
} from './ai-providers';

export interface AIProviderSettings {
  activeProvider: string;
  providers: Record<string, AIProviderConfig>;
  fallbackProvider?: string;
  enableFallback: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class AIProviderService {
  private readonly STORAGE_KEY = 'ai-provider-settings';
  
  // Default settings
  private readonly defaultSettings: AIProviderSettings = {
    activeProvider: 'openai',
    providers: {
      openai: { model: 'gpt-4', maxTokens: 2000, temperature: 0.7 },
      anthropic: { model: 'claude-3-sonnet-20240229', maxTokens: 2000, temperature: 0.7 },
      ollama: { model: 'llama2', baseUrl: 'http://localhost:11434', maxTokens: 2000, temperature: 0.7 },
      groq: { model: 'mixtral-8x7b-32768', maxTokens: 4000, temperature: 0.7 }
    },
    enableFallback: true,
    fallbackProvider: 'ollama'
  };

  // Reactive state
  readonly settings = signal<AIProviderSettings>(this.loadSettings());
  readonly activeProvider = signal<BaseAIProvider | null>(null);
  readonly connectionStatus = signal<Record<string, boolean>>({});
  readonly isTestingConnection = signal(false);

  constructor(@Inject(PLATFORM_ID) private platformId: Object) {
    // Initialize active provider when settings change
    effect(() => {
      this.initializeActiveProvider();
    }, { allowSignalWrites: true });

    // Auto-save settings
    effect(() => {
      this.saveSettings(this.settings());
    });
  }

  // Generate AI completion using active provider
  async generateCompletion(request: AIRequest): Promise<AIResponse> {
    const provider = this.activeProvider();
    if (!provider) {
      throw new Error('No AI provider configured');
    }

    try {
      return await provider.generateCompletion(request);
    } catch (error) {
      // Try fallback provider if enabled
      const fallbackProviderId = this.settings().fallbackProvider;
      if (this.settings().enableFallback && fallbackProviderId) {
        const fallbackProvider = this.createProvider(
          fallbackProviderId,
          this.settings().providers[fallbackProviderId]
        );
        
        if (fallbackProvider && fallbackProvider.isConfigured()) {
          console.warn(`Primary provider failed, using fallback: ${fallbackProviderId}`);
          return await fallbackProvider.generateCompletion(request);
        }
      }
      throw error;
    }
  }

  // Update settings
  updateSettings(settings: Partial<AIProviderSettings>): void {
    this.settings.update(current => ({ ...current, ...settings }));
  }

  // Update specific provider config
  updateProviderConfig(providerId: string, config: Partial<AIProviderConfig>): void {
    this.settings.update(current => ({
      ...current,
      providers: {
        ...current.providers,
        [providerId]: { ...current.providers[providerId], ...config }
      }
    }));
  }

  // Set active provider
  setActiveProvider(providerId: string): void {
    this.updateSettings({ activeProvider: providerId });
  }

  // Test provider connection
  async testProviderConnection(providerId: string): Promise<boolean> {
    this.isTestingConnection.set(true);
    
    try {
      const config = this.settings().providers[providerId];
      if (!config) return false;

      const provider = this.createProvider(providerId, config);
      if (!provider) return false;

      const isConnected = await provider.testConnection();
      
      this.connectionStatus.update(status => ({
        ...status,
        [providerId]: isConnected
      }));
      
      return isConnected;
    } catch (error) {
      console.error(`Failed to test connection for ${providerId}:`, error);
      this.connectionStatus.update(status => ({
        ...status,
        [providerId]: false
      }));
      return false;
    } finally {
      this.isTestingConnection.set(false);
    }
  }

  // Test all configured providers
  async testAllConnections(): Promise<void> {
    const providers = Object.keys(this.settings().providers);
    await Promise.all(providers.map(id => this.testProviderConnection(id)));
  }

  // Get available provider types
  getAvailableProviders(): Array<{ id: string; name: string; type: AIProvider['type'] }> {
    return [
      { id: 'openai', name: 'OpenAI', type: 'openai' },
      { id: 'anthropic', name: 'Anthropic', type: 'anthropic' },
      { id: 'ollama', name: 'Ollama', type: 'ollama' },
      { id: 'groq', name: 'Groq', type: 'groq' }
    ];
  }

  // Get available models for a provider type
  getAvailableModels(providerType: AIProvider['type']): string[] {
    switch (providerType) {
      case 'openai':
        return ['gpt-4', 'gpt-4-turbo', 'gpt-3.5-turbo'];
      case 'anthropic':
        return ['claude-3-opus-20240229', 'claude-3-sonnet-20240229', 'claude-3-haiku-20240307'];
      case 'groq':
        return ['mixtral-8x7b-32768', 'llama2-70b-4096'];
      case 'ollama':
        return ['llama2', 'codellama', 'mistral', 'dolphin-mixtral', 'neural-chat'];
      default:
        return [];
    }
  }

  // Apply preset configuration
  applyPreset(providerId: string, presetName: string): void {
    const preset = AI_PROVIDER_PRESETS[presetName];
    if (preset) {
      this.updateProviderConfig(providerId, preset);
    }
  }

  // Get current provider info
  getCurrentProviderInfo(): { id: string; name: string; isConfigured: boolean; isConnected: boolean } | null {
    const activeId = this.settings().activeProvider;
    const provider = this.activeProvider();
    
    if (!provider) return null;

    return {
      id: activeId,
      name: provider.name,
      isConfigured: provider.isConfigured(),
      isConnected: this.connectionStatus()[activeId] ?? false
    };
  }

  // Reset to defaults
  resetToDefaults(): void {
    this.settings.set(this.defaultSettings);
    if (isPlatformBrowser(this.platformId)) {
      localStorage.removeItem(this.STORAGE_KEY);
    }
  }

  // Private methods
  private createProvider(providerId: string, config: AIProviderConfig): BaseAIProvider | null {
    switch (providerId) {
      case 'openai':
        return new OpenAIProvider(config);
      case 'anthropic':
        return new AnthropicProvider(config);
      case 'ollama':
        return new OllamaProvider(config);
      case 'groq':
        return new GroqProvider(config);
      default:
        return null;
    }
  }

  private initializeActiveProvider(): void {
    const settings = this.settings();
    const config = settings.providers[settings.activeProvider];
    
    if (config) {
      const provider = this.createProvider(settings.activeProvider, config);
      this.activeProvider.set(provider);
    } else {
      this.activeProvider.set(null);
    }
  }

  private loadSettings(): AIProviderSettings {
    if (!isPlatformBrowser(this.platformId)) {
      return this.defaultSettings;
    }

    try {
      const stored = localStorage.getItem(this.STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        // Merge with defaults to ensure all properties exist
        return { ...this.defaultSettings, ...parsed };
      }
    } catch (error) {
      console.error('Failed to load AI provider settings:', error);
    }
    return this.defaultSettings;
  }

  private saveSettings(settings: AIProviderSettings): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    try {
      localStorage.setItem(this.STORAGE_KEY, JSON.stringify(settings));
    } catch (error) {
      console.error('Failed to save AI provider settings:', error);
    }
  }
}
