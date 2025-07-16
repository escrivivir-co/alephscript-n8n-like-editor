import { Component, ChangeDetectionStrategy, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogRef, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatTabsModule } from '@angular/material/tabs';
import { MatChipsModule } from '@angular/material/chips';
import { MatDividerModule } from '@angular/material/divider';
import { MatListModule } from '@angular/material/list';
import { MatCardModule } from '@angular/material/card';
import { FormsModule } from '@angular/forms';
import { AIProviderService } from '../../core/ai/ai-provider.service';
import { AIProviderConfig } from '../../core/ai/ai-providers';
import { AIAssistantService } from '../../core/services/ai-assistant.service';
import { MCPService } from '../../core/services/mcp.service';

@Component({
  selector: 'app-ai-provider-config',
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatProgressSpinnerModule,
    MatTabsModule,
    MatChipsModule,
    MatDividerModule,
    MatListModule,
    MatCardModule,
    FormsModule
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ai-config-dialog">
      <h2 mat-dialog-title>
        <mat-icon>smart_toy</mat-icon>
        AI Provider Configuration
      </h2>

      <mat-dialog-content class="dialog-content">
        
        <!-- Active Provider Selection -->
        <div class="config-section">
          <h3>Active Provider</h3>
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>AI Provider</mat-label>
            <mat-select [(value)]="activeProvider" (selectionChange)="onActiveProviderChange($event.value)">
              @for (provider of availableProviders; track provider.id) {
                <mat-option [value]="provider.id">
                  {{ provider.name }}
                  @if (connectionStatus()[provider.id]) {
                    <mat-icon class="connected-icon">check_circle</mat-icon>
                  }
                </mat-option>
              }
            </mat-select>
          </mat-form-field>
          
          @if (currentProviderInfo(); as info) {
            <div class="provider-status">
              <mat-chip 
                [color]="info.isConfigured ? 'primary' : 'warn'"
                [disabled]="!info.isConfigured">
                {{ info.isConfigured ? 'Configured' : 'Not Configured' }}
              </mat-chip>
              <mat-chip 
                [color]="info.isConnected ? 'primary' : 'warn'"
                [disabled]="!info.isConnected">
                {{ info.isConnected ? 'Connected' : 'Disconnected' }}
              </mat-chip>
            </div>
          }
        </div>

        <!-- Provider Configurations -->
        <mat-tab-group class="provider-tabs" [(selectedIndex)]="selectedTabIndex">
          @for (provider of availableProviders; track provider.id) {
            <mat-tab [label]="provider.name">
              <div class="provider-config">
                
                @if (provider.type === 'openai') {
                  <mat-form-field appearance="outline" class="full-width">
                    <mat-label>API Key</mat-label>
                    <input matInput 
                           type="password"
                           [ngModel]="providerSettings().providers[provider.id].apiKey || ''"
                           (ngModelChange)="updateProviderConfig(provider.id, 'apiKey', $event)"
                           placeholder="sk-...">
                    <mat-icon matSuffix>vpn_key</mat-icon>
                  </mat-form-field>
                  
                  <mat-form-field appearance="outline" class="full-width">
                    <mat-label>Model</mat-label>
                    <mat-select [value]="providerSettings().providers[provider.id].model || ''"
                               (selectionChange)="updateProviderConfig(provider.id, 'model', $event.value)">
                      @for (model of getModelsForProvider(provider.type); track model) {
                        <mat-option [value]="model">{{ model }}</mat-option>
                      }
                    </mat-select>
                  </mat-form-field>
                }

                @if (provider.type === 'anthropic') {
                  <mat-form-field appearance="outline" class="full-width">
                    <mat-label>API Key</mat-label>
                    <input matInput 
                           type="password"
                           [ngModel]="providerSettings().providers[provider.id].apiKey || ''"
                           (ngModelChange)="updateProviderConfig(provider.id, 'apiKey', $event)"
                           placeholder="sk-ant-...">
                    <mat-icon matSuffix>vpn_key</mat-icon>
                  </mat-form-field>
                  
                  <mat-form-field appearance="outline" class="full-width">
                    <mat-label>Model</mat-label>
                    <mat-select [value]="providerSettings().providers[provider.id].model || ''"
                               (selectionChange)="updateProviderConfig(provider.id, 'model', $event.value)">
                      @for (model of getModelsForProvider(provider.type); track model) {
                        <mat-option [value]="model">{{ model }}</mat-option>
                      }
                    </mat-select>
                  </mat-form-field>
                }

                @if (provider.type === 'ollama') {
                  <mat-form-field appearance="outline" class="full-width">
                    <mat-label>Base URL</mat-label>
                    <input matInput 
                           [ngModel]="providerSettings().providers[provider.id].baseUrl || 'http://localhost:11434'"
                           (ngModelChange)="updateProviderConfig(provider.id, 'baseUrl', $event)"
                           placeholder="http://localhost:11434">
                    <mat-icon matSuffix>link</mat-icon>
                  </mat-form-field>
                  
                  <mat-form-field appearance="outline" class="full-width">
                    <mat-label>Model</mat-label>
                    <mat-select [value]="providerSettings().providers[provider.id].model || ''"
                               (selectionChange)="updateProviderConfig(provider.id, 'model', $event.value)">
                      @for (model of getModelsForProvider(provider.type); track model) {
                        <mat-option [value]="model">{{ model }}</mat-option>
                      }
                    </mat-select>
                  </mat-form-field>
                }

                @if (provider.type === 'groq') {
                  <mat-form-field appearance="outline" class="full-width">
                    <mat-label>API Key</mat-label>
                    <input matInput 
                           type="password"
                           [ngModel]="providerSettings().providers[provider.id].apiKey || ''"
                           (ngModelChange)="updateProviderConfig(provider.id, 'apiKey', $event)"
                           placeholder="gsk_...">
                    <mat-icon matSuffix>vpn_key</mat-icon>
                  </mat-form-field>
                  
                  <mat-form-field appearance="outline" class="full-width">
                    <mat-label>Model</mat-label>
                    <mat-select [value]="providerSettings().providers[provider.id].model || ''"
                               (selectionChange)="updateProviderConfig(provider.id, 'model', $event.value)">
                      @for (model of getModelsForProvider(provider.type); track model) {
                        <mat-option [value]="model">{{ model }}</mat-option>
                      }
                    </mat-select>
                  </mat-form-field>
                }

                <!-- Common Settings -->
                <div class="common-settings">
                  <mat-form-field appearance="outline">
                    <mat-label>Max Tokens</mat-label>
                    <input matInput 
                           type="number"
                           [ngModel]="providerSettings().providers[provider.id].maxTokens || 2000"
                           (ngModelChange)="updateProviderConfig(provider.id, 'maxTokens', $event)"
                           placeholder="2000">
                  </mat-form-field>

                  <mat-form-field appearance="outline">
                    <mat-label>Temperature</mat-label>
                    <input matInput 
                           type="number"
                           step="0.1"
                           min="0"
                           max="1"
                           [ngModel]="providerSettings().providers[provider.id].temperature || 0.7"
                           (ngModelChange)="updateProviderConfig(provider.id, 'temperature', $event)"
                           placeholder="0.7">
                  </mat-form-field>
                </div>

                <!-- Test Connection -->
                <div class="test-section">
                  <button mat-stroked-button 
                          (click)="testConnection(provider.id)"
                          [disabled]="isTestingConnection()">
                    @if (isTestingConnection()) {
                      <mat-spinner diameter="16"></mat-spinner>
                    } @else {
                      <mat-icon>wifi</mat-icon>
                    }
                    Test Connection
                  </button>
                  
                  @if (connectionStatus()[provider.id] !== undefined) {
                    <span class="test-result" 
                          [class.success]="connectionStatus()[provider.id]"
                          [class.error]="!connectionStatus()[provider.id]">
                      {{ connectionStatus()[provider.id] ? 'Connected!' : 'Connection failed' }}
                    </span>
                  }
                </div>

              </div>
            </mat-tab>
          }
        </mat-tab-group>

        <!-- Fallback Settings -->
        <div class="config-section">
          <h3>Fallback Settings</h3>
          
          <mat-slide-toggle [ngModel]="enableFallback()" 
                           (ngModelChange)="enableFallback.set($event); updateFallbackSettings()">
            Enable Fallback Provider
          </mat-slide-toggle>
          
          @if (enableFallback()) {
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Fallback Provider</mat-label>
              <mat-select [value]="fallbackProvider()" 
                         (selectionChange)="fallbackProvider.set($event.value); updateFallbackSettings()">
                @for (provider of availableProviders; track provider.id) {
                  <mat-option [value]="provider.id">{{ provider.name }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
          }
        </div>

      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button mat-button (click)="resetToDefaults()">
          <mat-icon>restore</mat-icon>
          Reset to Defaults
        </button>
        <button mat-button (click)="onCancel()">Cancel</button>
        <button mat-raised-button color="primary" (click)="onSave()">
          <mat-icon>save</mat-icon>
          Save Configuration
        </button>
      </mat-dialog-actions>
    </div>
  `,
  styles: [`
    .ai-config-dialog {
      width: 600px;
      max-width: 90vw;
      max-height: 80vh;
    }

    .dialog-content {
      max-height: 60vh;
      overflow-y: auto;
    }

    .config-section {
      margin-bottom: 24px;
      
      h3 {
        margin: 0 0 16px 0;
        color: var(--text-primary);
        font-size: 16px;
        font-weight: 500;
      }
    }

    .full-width {
      width: 100%;
      margin-bottom: 16px;
    }

    .provider-status {
      display: flex;
      gap: 8px;
      margin-top: 8px;
    }

    .connected-icon {
      color: #4caf50;
      font-size: 16px;
      margin-left: 8px;
    }

    .provider-tabs {
      margin: 24px 0;
    }

    .provider-config {
      padding: 16px 0;
    }

    .common-settings {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      margin: 16px 0;
    }

    .test-section {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-top: 16px;
      padding-top: 16px;
      border-top: 1px solid var(--border-color);
    }

    .test-result {
      font-size: 14px;
      font-weight: 500;
      
      &.success {
        color: #4caf50;
      }
      
      &.error {
        color: #f44336;
      }
    }

    mat-dialog-title {
      display: flex;
      align-items: center;
      gap: 8px;
      
      mat-icon {
        color: var(--primary-color);
      }
    }
  `]
})
export class AIProviderConfigComponent {
  private readonly dialogRef = inject(MatDialogRef<AIProviderConfigComponent>);
  private readonly aiProvider = inject(AIProviderService);

  // Local state
  readonly selectedTabIndex = signal(0);
  readonly enableFallback = signal(true);
  readonly fallbackProvider = signal<string>('ollama');
  readonly activeProvider = signal<string>('openai');

  // Provider service state
  readonly availableProviders = this.aiProvider.getAvailableProviders();
  readonly connectionStatus = this.aiProvider.connectionStatus;
  readonly isTestingConnection = this.aiProvider.isTestingConnection;
  readonly providerSettings = this.aiProvider.settings;
  readonly currentProviderInfo = this.aiProvider.getCurrentProviderInfo;

  constructor() {
    // Initialize with current settings
    const settings = this.aiProvider.settings();
    this.activeProvider.set(settings.activeProvider);
    this.enableFallback.set(settings.enableFallback);
    this.fallbackProvider.set(settings.fallbackProvider || 'ollama');
  }

  onActiveProviderChange(providerId: string): void {
    this.activeProvider.set(providerId);
    this.aiProvider.setActiveProvider(providerId);
  }

  updateProviderConfig(providerId: string, key: string, value: any): void {
    const update: Partial<AIProviderConfig> = { [key]: value };
    this.aiProvider.updateProviderConfig(providerId, update);
  }

  updateFallbackSettings(): void {
    this.aiProvider.updateSettings({
      enableFallback: this.enableFallback(),
      fallbackProvider: this.fallbackProvider()
    });
  }

  async testConnection(providerId: string): Promise<void> {
    await this.aiProvider.testProviderConnection(providerId);
  }

  getModelsForProvider(providerType: string): string[] {
    return this.aiProvider.getAvailableModels(providerType as any);
  }

  resetToDefaults(): void {
    if (confirm('Are you sure you want to reset all AI provider settings to defaults?')) {
      this.aiProvider.resetToDefaults();
      
      // Reset local state
      const settings = this.aiProvider.settings();
      this.activeProvider.set(settings.activeProvider);
      this.enableFallback.set(settings.enableFallback);
      this.fallbackProvider.set(settings.fallbackProvider || 'ollama');
    }
  }

  onCancel(): void {
    this.dialogRef.close();
  }

  onSave(): void {
    // Settings are saved automatically through signals
    this.dialogRef.close({ saved: true });
  }
}
