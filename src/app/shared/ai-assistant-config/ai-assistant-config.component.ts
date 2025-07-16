import { Component, ChangeDetectionStrategy, signal, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogRef, MatDialogModule, MatDialog } from '@angular/material/dialog';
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
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { FormsModule } from '@angular/forms';
import { AIProviderService } from '../../core/ai/ai-provider.service';
import { AIProviderConfig } from '../../core/ai/ai-providers';
import { AIAssistantService } from '../../core/services/ai-assistant.service';
import { MCPService } from '../../core/services/mcp.service';
import { MCPServer } from '../../core/types/mcp.types';
import { MCPServerDialogComponent } from '../mcp-server-dialog/mcp-server-dialog.component';

interface MCPServerFormData {
  name: string;
  url: string;
  protocol: 'websocket' | 'stdio' | 'http' | 'sse';
  description?: string;
  autoConnect?: boolean;
  timeout?: number;
  retries?: number;
  authentication?: {
    type: 'bearer' | 'api-key' | 'basic';
    token?: string;
    username?: string;
    password?: string;
  };
}

@Component({
  selector: 'app-ai-assistant-config',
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
    MatSnackBarModule,
    MatTooltipModule,
    FormsModule
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ai-config-dialog">
      <h2 mat-dialog-title>
        <mat-icon>psychology</mat-icon>
        AI Assistant Configuration
      </h2>

      <mat-dialog-content class="dialog-content">
        
        <mat-tab-group class="config-tabs">
          <mat-tab label="Assistant Mode">
            <div class="config-section">
              <h3>
                <mat-icon>psychology</mat-icon>
                Dual-Mode Configuration
              </h3>
              <p class="section-description">
                Configure how the AI Assistant operates: using MCP tools, direct AI providers, or both with intelligent fallback.
              </p>
              
              <!-- Current Status Cards -->
              <div class="status-cards">
                <mat-card class="status-card">
                  <mat-card-header>
                    <mat-card-title>
                      <mat-icon [color]="hasMCPCapabilities() ? 'primary' : 'warn'">
                        {{ hasMCPCapabilities() ? 'link' : 'link_off' }}
                      </mat-icon>
                      MCP Integration
                    </mat-card-title>
                  </mat-card-header>
                  <mat-card-content>
                    <div class="capability-info">
                      @if (hasMCPCapabilities()) {
                        <mat-chip color="primary">{{ connectedMCPServers().length }} Server(s)</mat-chip>
                        <span class="capability-details">{{ totalMCPTools() }} tools available</span>
                      } @else {
                        <mat-chip color="warn">No Servers</mat-chip>
                        <span class="capability-details">Configure MCP servers in the next tab</span>
                      }
                    </div>
                  </mat-card-content>
                </mat-card>

                <mat-card class="status-card">
                  <mat-card-header>
                    <mat-card-title>
                      <mat-icon [color]="hasDirectAICapabilities() ? 'primary' : 'warn'">
                        smart_toy
                      </mat-icon>
                      Direct AI
                    </mat-card-title>
                  </mat-card-header>
                  <mat-card-content>
                    <div class="capability-info">
                      @if (hasDirectAICapabilities()) {
                        <mat-chip color="primary">Active</mat-chip>
                        <span class="capability-details">{{ currentAIProvider() }}</span>
                      } @else {
                        <mat-chip color="warn">Not Configured</mat-chip>
                        <span class="capability-details">Configure AI providers in the last tab</span>
                      }
                    </div>
                  </mat-card-content>
                </mat-card>
              </div>

              <!-- Mode Configuration -->
              <div class="mode-configuration">
                <h4>Primary Method</h4>
                
                <mat-form-field appearance="outline" class="full-width">
                  <mat-label>Preferred Assistant Mode</mat-label>
                  <mat-select [value]="assistantConfig().preferMCP ? 'mcp' : 'direct'"
                             (selectionChange)="updateAssistantConfig('preferMCP', $event.value === 'mcp')">
                    <mat-option value="mcp">
                      <div class="select-option">
                        <mat-icon>link</mat-icon>
                        <div>
                          <div class="option-title">MCP Tools First</div>
                          <div class="option-subtitle">Use specialized tools when available</div>
                        </div>
                      </div>
                    </mat-option>
                    <mat-option value="direct">
                      <div class="select-option">
                        <mat-icon>smart_toy</mat-icon>
                        <div>
                          <div class="option-title">Direct AI First</div>
                          <div class="option-subtitle">Use AI providers directly</div>
                        </div>
                      </div>
                    </mat-option>
                  </mat-select>
                  <mat-hint>Choose which method to attempt first for analysis and suggestions</mat-hint>
                </mat-form-field>

                <div class="fallback-options">
                  <h5>Intelligent Fallback</h5>
                  
                  <div class="toggle-option">
                    <mat-slide-toggle 
                      [checked]="assistantConfig().fallbackToAI"
                      (change)="updateAssistantConfig('fallbackToAI', $event.checked)">
                      <div class="toggle-label">
                        <span>Fallback to Direct AI</span>
                        <small>If MCP tools fail or are unavailable</small>
                      </div>
                    </mat-slide-toggle>
                  </div>
                  
                  <div class="toggle-option">
                    <mat-slide-toggle 
                      [checked]="assistantConfig().fallbackToMCP"
                      (change)="updateAssistantConfig('fallbackToMCP', $event.checked)">
                      <div class="toggle-label">
                        <span>Fallback to MCP Tools</span>
                        <small>If Direct AI fails or is unavailable</small>
                      </div>
                    </mat-slide-toggle>
                  </div>
                </div>

                <div class="timeout-settings">
                  <h5>Timeout Configuration</h5>
                  
                  <div class="timeout-row">
                    <mat-form-field appearance="outline">
                      <mat-label>MCP Timeout</mat-label>
                      <input matInput 
                             type="number"
                             [value]="assistantConfig().mcpTimeout"
                             (input)="updateAssistantConfig('mcpTimeout', +$any($event.target).value)"
                             min="1000" max="30000">
                      <span matSuffix>ms</span>
                      <mat-hint>Time to wait for MCP tools</mat-hint>
                    </mat-form-field>
                    
                    <mat-form-field appearance="outline">
                      <mat-label>AI Timeout</mat-label>
                      <input matInput 
                             type="number"
                             [value]="assistantConfig().directAITimeout"
                             (input)="updateAssistantConfig('directAITimeout', +$any($event.target).value)"
                             min="1000" max="60000">
                      <span matSuffix>ms</span>
                      <mat-hint>Time to wait for AI responses</mat-hint>
                    </mat-form-field>
                  </div>
                </div>

                <!-- Real-time Effectiveness Indicator -->
                <div class="effectiveness-indicator">
                  <h5>Current Performance</h5>
                  <div class="performance-metrics">
                    <div class="metric">
                      <mat-icon>speed</mat-icon>
                      <span>Last Analysis: {{ lastAnalysisSource() | titlecase }}</span>
                    </div>
                    <div class="metric">
                      <mat-icon>timer</mat-icon>
                      <span>Average Response: {{ averageResponseTime() }}ms</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </mat-tab>
          
          <mat-tab label="MCP Servers">
            <div class="config-section">
              <div class="section-header">
                <h3>
                  <mat-icon>dns</mat-icon>
                  Model Context Protocol Servers
                </h3>
                <button mat-raised-button color="primary" (click)="openAddServerDialog()">
                  <mat-icon>add</mat-icon>
                  Add Server
                </button>
              </div>
              <p class="section-description">
                Configure MCP servers to provide specialized tools, resources, and prompts to the AI Assistant.
              </p>

              @if (mcpServers().length === 0) {
                <div class="empty-state">
                  <mat-icon class="empty-icon">dns</mat-icon>
                  <h4>No MCP Servers Configured</h4>
                  <p>Add MCP servers to extend the AI Assistant with specialized capabilities like code analysis, file operations, web scraping, and more.</p>
                  <button mat-raised-button color="primary" (click)="openAddServerDialog()">
                    <mat-icon>add</mat-icon>
                    Add Your First Server
                  </button>
                </div>
              } @else {
                <div class="servers-list">
                  @for (server of mcpServers(); track server.id) {
                    <mat-card class="server-card">
                      <mat-card-header>
                        <mat-card-title class="server-title">
                          <div class="server-info">
                            <mat-icon [color]="getServerStatusColor(server.id)">
                              {{ getServerStatusIcon(server.id) }}
                            </mat-icon>
                            <div class="server-details">
                              <span class="server-name">{{ server.name }}</span>
                              <span class="server-url">{{ server.url }}</span>
                            </div>
                          </div>
                          <div class="server-actions">
                            <button mat-icon-button 
                                    (click)="toggleServerConnection(server.id)" 
                                    [disabled]="isConnectingToServer(server.id)"
                                    [matTooltip]="isServerConnected(server.id) ? 'Disconnect' : 'Connect'">
                              @if (isConnectingToServer(server.id)) {
                                <mat-spinner diameter="16"></mat-spinner>
                              } @else {
                                <mat-icon>{{ isServerConnected(server.id) ? 'pause' : 'play_arrow' }}</mat-icon>
                              }
                            </button>
                            <button mat-icon-button (click)="editMCPServer(server)" matTooltip="Edit">
                              <mat-icon>edit</mat-icon>
                            </button>
                            <button mat-icon-button (click)="removeMCPServer(server.id)" 
                                    color="warn" matTooltip="Remove">
                              <mat-icon>delete</mat-icon>
                            </button>
                          </div>
                        </mat-card-title>
                        <mat-card-subtitle>
                          {{ server.protocol.toUpperCase() }} • {{ server.description || 'No description' }}
                        </mat-card-subtitle>
                      </mat-card-header>
                      <mat-card-content>
                        <div class="server-status-content">
                          @if (isServerConnected(server.id)) {
                            <div class="server-capabilities">
                              <mat-chip-listbox>
                                @if (getServerTools(server.id).length > 0) {
                                  <mat-chip-option>
                                    <mat-icon matChipAvatar>build</mat-icon>
                                    {{ getServerTools(server.id).length }} Tools
                                  </mat-chip-option>
                                }
                                @if (getServerResources(server.id).length > 0) {
                                  <mat-chip-option>
                                    <mat-icon matChipAvatar>folder</mat-icon>
                                    {{ getServerResources(server.id).length }} Resources
                                  </mat-chip-option>
                                }
                                @if (getServerPrompts(server.id).length > 0) {
                                  <mat-chip-option>
                                    <mat-icon matChipAvatar>chat</mat-icon>
                                    {{ getServerPrompts(server.id).length }} Prompts
                                  </mat-chip-option>
                                }
                              </mat-chip-listbox>
                              
                              @if (getServerTools(server.id).length > 0) {
                                <div class="tools-preview">
                                  <h6>Available Tools:</h6>
                                  <div class="tools-list">
                                    @for (tool of getServerTools(server.id).slice(0, 3); track tool.name) {
                                      <mat-chip class="tool-chip">{{ tool.name }}</mat-chip>
                                    }
                                    @if (getServerTools(server.id).length > 3) {
                                      <mat-chip class="more-chip">+{{ getServerTools(server.id).length - 3 }} more</mat-chip>
                                    }
                                  </div>
                                </div>
                              }
                            </div>
                          } @else {
                            <div class="server-disconnected">
                              <mat-icon color="warn">warning</mat-icon>
                              <span>{{ getServerStatusText(server.id) }}</span>
                            </div>
                          }
                        </div>
                      </mat-card-content>
                    </mat-card>
                  }
                </div>
              }
            </div>
          </mat-tab>
          
          <mat-tab label="AI Providers">
            <div class="config-section">
              <h3>
                <mat-icon>smart_toy</mat-icon>
                Direct AI Providers
              </h3>
              <p class="section-description">
                Configure AI providers like OpenAI, Anthropic, and local models for direct communication.
              </p>
              
              <!-- Active Provider Selection -->
              <div class="provider-selection">
                <mat-form-field appearance="outline" class="full-width">
                  <mat-label>Active AI Provider</mat-label>
                  <mat-select [(value)]="activeProvider" (selectionChange)="onActiveProviderChange($event.value)">
                    @for (provider of availableProviders; track provider.id) {
                      <mat-option [value]="provider.id">
                        <div class="provider-option">
                          <span>{{ provider.name }}</span>
                          @if (connectionStatus()[provider.id]) {
                            <mat-icon class="connected-icon" color="primary">check_circle</mat-icon>
                          }
                        </div>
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
                    @if (info.isConfigured && !info.isConnected) {
                      <button mat-button color="primary" (click)="testConnection(activeProvider())">
                        <mat-icon>wifi_protected_setup</mat-icon>
                        Test Connection
                      </button>
                    }
                  </div>
                }
              </div>

              <!-- Provider Configuration Forms -->
              <div class="provider-configs">
                @for (provider of availableProviders; track provider.id) {
                  @if (provider.id === activeProvider()) {
                    <div class="provider-config" [attr.data-provider]="provider.type">
                      
                      @if (provider.type === 'openai') {
                        <div class="config-form">
                          <h4>OpenAI Configuration</h4>
                          <mat-form-field appearance="outline" class="full-width">
                            <mat-label>API Key</mat-label>
                            <input matInput 
                                   type="password"
                                   [ngModel]="providerSettings().providers[provider.id].apiKey || ''"
                                   (ngModelChange)="updateProviderConfig(provider.id, 'apiKey', $event)"
                                   placeholder="sk-...">
                            <mat-icon matSuffix>vpn_key</mat-icon>
                            <mat-hint>Your OpenAI API key</mat-hint>
                          </mat-form-field>
                          
                          <mat-form-field appearance="outline" class="full-width">
                            <mat-label>Model</mat-label>
                            <mat-select [value]="providerSettings().providers[provider.id].model || ''"
                                       (selectionChange)="updateProviderConfig(provider.id, 'model', $event.value)">
                              @for (model of getModelsForProvider(provider.type); track model) {
                                <mat-option [value]="model">{{ model }}</mat-option>
                              }
                            </mat-select>
                            <mat-hint>Choose the GPT model to use</mat-hint>
                          </mat-form-field>
                        </div>
                      }

                      @if (provider.type === 'anthropic') {
                        <div class="config-form">
                          <h4>Anthropic Configuration</h4>
                          <mat-form-field appearance="outline" class="full-width">
                            <mat-label>API Key</mat-label>
                            <input matInput 
                                   type="password"
                                   [ngModel]="providerSettings().providers[provider.id].apiKey || ''"
                                   (ngModelChange)="updateProviderConfig(provider.id, 'apiKey', $event)"
                                   placeholder="sk-ant-...">
                            <mat-icon matSuffix>vpn_key</mat-icon>
                            <mat-hint>Your Anthropic API key</mat-hint>
                          </mat-form-field>
                          
                          <mat-form-field appearance="outline" class="full-width">
                            <mat-label>Model</mat-label>
                            <mat-select [value]="providerSettings().providers[provider.id].model || ''"
                                       (selectionChange)="updateProviderConfig(provider.id, 'model', $event.value)">
                              @for (model of getModelsForProvider(provider.type); track model) {
                                <mat-option [value]="model">{{ model }}</mat-option>
                              }
                            </mat-select>
                            <mat-hint>Choose the Claude model to use</mat-hint>
                          </mat-form-field>
                        </div>
                      }

                      @if (provider.type === 'ollama') {
                        <div class="config-form">
                          <h4>Ollama Configuration</h4>
                          <mat-form-field appearance="outline" class="full-width">
                            <mat-label>Base URL</mat-label>
                            <input matInput 
                                   [ngModel]="providerSettings().providers[provider.id].baseUrl || 'http://localhost:11434'"
                                   (ngModelChange)="updateProviderConfig(provider.id, 'baseUrl', $event)"
                                   placeholder="http://localhost:11434">
                            <mat-icon matSuffix>link</mat-icon>
                            <mat-hint>Ollama server URL</mat-hint>
                          </mat-form-field>
                          
                          <mat-form-field appearance="outline" class="full-width">
                            <mat-label>Model</mat-label>
                            <mat-select [value]="providerSettings().providers[provider.id].model || ''"
                                       (selectionChange)="updateProviderConfig(provider.id, 'model', $event.value)">
                              @for (model of getModelsForProvider(provider.type); track model) {
                                <mat-option [value]="model">{{ model }}</mat-option>
                              }
                            </mat-select>
                            <mat-hint>Choose the local model to use</mat-hint>
                          </mat-form-field>
                        </div>
                      }

                      <!-- Common Configuration -->
                      <div class="common-config">
                        <h5>Advanced Settings</h5>
                        
                        <div class="config-row">
                          <mat-form-field appearance="outline">
                            <mat-label>Temperature</mat-label>
                            <input matInput 
                                   type="number"
                                   step="0.1"
                                   min="0"
                                   max="2"
                                   [value]="providerSettings().providers[provider.id].temperature || 0.7"
                                   (input)="updateProviderConfig(provider.id, 'temperature', +$any($event.target).value)">
                            <mat-hint>Response creativity (0-2)</mat-hint>
                          </mat-form-field>
                          
                          <mat-form-field appearance="outline">
                            <mat-label>Max Tokens</mat-label>
                            <input matInput 
                                   type="number"
                                   min="100"
                                   max="8000"
                                   [value]="providerSettings().providers[provider.id].maxTokens || 2000"
                                   (input)="updateProviderConfig(provider.id, 'maxTokens', +$any($event.target).value)">
                            <mat-hint>Maximum response length</mat-hint>
                          </mat-form-field>
                        </div>
                      </div>
                    </div>
                  }
                }
              </div>

              <!-- Fallback Configuration -->
              <mat-divider></mat-divider>
              <div class="fallback-config">
                <h4>Fallback Settings</h4>
                
                <mat-slide-toggle 
                  [checked]="enableFallback()"
                  (change)="enableFallback.set($event.checked); updateFallbackSettings()">
                  Enable fallback provider
                </mat-slide-toggle>
                
                @if (enableFallback()) {
                  <mat-form-field appearance="outline" class="full-width">
                    <mat-label>Fallback Provider</mat-label>
                    <mat-select [value]="fallbackProvider()" 
                               (selectionChange)="fallbackProvider.set($event.value); updateFallbackSettings()">
                      @for (provider of availableProviders; track provider.id) {
                        @if (provider.id !== activeProvider()) {
                          <mat-option [value]="provider.id">{{ provider.name }}</mat-option>
                        }
                      }
                    </mat-select>
                    <mat-hint>Used when primary provider fails</mat-hint>
                  </mat-form-field>
                }
              </div>
            </div>
          </mat-tab>
        </mat-tab-group>
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button mat-button (click)="onCancel()">Cancel</button>
        <button mat-button (click)="resetToDefaults()" color="warn">Reset to Defaults</button>
        <button mat-raised-button color="primary" (click)="onSave()">
          <mat-icon>check</mat-icon>
          Save Configuration
        </button>
      </mat-dialog-actions>
    </div>
  `,
  styles: [`
    .ai-config-dialog {
      width: 100%;
      max-width: 800px;
    }

    .dialog-content {
      padding: 0;
      margin: 0;
      max-height: 70vh;
      overflow-y: auto;
    }

    .config-tabs {
      width: 100%;
    }

    .config-section {
      padding: 24px;
    }

    .section-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
    }

    .section-description {
      color: rgba(0, 0, 0, 0.6);
      margin-bottom: 24px;
    }

    .status-cards {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      margin-bottom: 24px;
    }

    .status-card {
      .mat-mdc-card-header {
        padding-bottom: 8px;
      }
      
      .mat-mdc-card-title {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 16px;
      }
    }

    .capability-info {
      display: flex;
      flex-direction: column;
      gap: 4px;
      
      .capability-details {
        font-size: 12px;
        color: rgba(0, 0, 0, 0.6);
      }
    }

    .mode-configuration {
      h4, h5 {
        margin: 16px 0 8px 0;
        color: rgba(0, 0, 0, 0.87);
      }
    }

    .select-option {
      display: flex;
      align-items: center;
      gap: 12px;
      
      .option-title {
        font-weight: 500;
      }
      
      .option-subtitle {
        font-size: 12px;
        color: rgba(0, 0, 0, 0.6);
      }
    }

    .fallback-options {
      margin: 16px 0;
      
      .toggle-option {
        margin: 12px 0;
        
        .toggle-label {
          span {
            font-weight: 500;
          }
          
          small {
            display: block;
            color: rgba(0, 0, 0, 0.6);
            font-size: 12px;
          }
        }
      }
    }

    .timeout-settings {
      .timeout-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
      }
    }

    .effectiveness-indicator {
      margin-top: 24px;
      padding: 16px;
      background: rgba(0, 0, 0, 0.04);
      border-radius: 8px;
      
      .performance-metrics {
        display: flex;
        gap: 24px;
        
        .metric {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 14px;
        }
      }
    }

    .empty-state {
      text-align: center;
      padding: 48px 24px;
      color: rgba(0, 0, 0, 0.6);
      
      .empty-icon {
        font-size: 48px;
        width: 48px;
        height: 48px;
        margin-bottom: 16px;
        color: rgba(0, 0, 0, 0.4);
      }
      
      h4 {
        margin: 16px 0 8px 0;
        color: rgba(0, 0, 0, 0.87);
      }
    }

    .servers-list {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .server-card {
      .server-title {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin: 0;
      }
      
      .server-info {
        display: flex;
        align-items: center;
        gap: 12px;
        
        .server-details {
          display: flex;
          flex-direction: column;
          
          .server-name {
            font-weight: 500;
          }
          
          .server-url {
            font-size: 12px;
            color: rgba(0, 0, 0, 0.6);
          }
        }
      }
      
      .server-actions {
        display: flex;
        gap: 4px;
      }
    }

    .server-status-content {
      .server-capabilities {
        .tools-preview {
          margin-top: 16px;
          
          h6 {
            margin: 0 0 8px 0;
            font-size: 12px;
            color: rgba(0, 0, 0, 0.6);
          }
          
          .tools-list {
            display: flex;
            flex-wrap: wrap;
            gap: 4px;
            
            .tool-chip {
              font-size: 11px;
              height: 24px;
            }
            
            .more-chip {
              font-size: 11px;
              height: 24px;
              background: rgba(0, 0, 0, 0.1);
            }
          }
        }
      }
      
      .server-disconnected {
        display: flex;
        align-items: center;
        gap: 8px;
        color: rgba(0, 0, 0, 0.6);
      }
    }

    .provider-selection {
      margin-bottom: 24px;
      
      .provider-option {
        display: flex;
        justify-content: space-between;
        align-items: center;
        width: 100%;
      }
      
      .provider-status {
        display: flex;
        gap: 8px;
        margin-top: 8px;
        align-items: center;
      }
    }

    .provider-configs {
      .provider-config {
        margin-bottom: 24px;
        
        .config-form {
          h4 {
            margin: 0 0 16px 0;
            color: rgba(0, 0, 0, 0.87);
          }
        }
        
        .common-config {
          margin-top: 24px;
          padding-top: 16px;
          border-top: 1px solid rgba(0, 0, 0, 0.12);
          
          h5 {
            margin: 0 0 16px 0;
            font-size: 14px;
            color: rgba(0, 0, 0, 0.6);
          }
          
          .config-row {
            display: grid;
            grid-template-columns: 1fr 1fr;
            gap: 16px;
          }
        }
      }
    }

    .fallback-config {
      margin-top: 24px;
      padding-top: 16px;
      
      h4 {
        margin: 0 0 16px 0;
        color: rgba(0, 0, 0, 0.87);
      }
    }

    .full-width {
      width: 100%;
    }

    .connected-icon {
      margin-left: 8px;
    }
  `]
})
export class AIAssistantConfigComponent {
  private readonly dialogRef = inject(MatDialogRef<AIAssistantConfigComponent>);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly aiProvider = inject(AIProviderService);
  private readonly aiAssistant = inject(AIAssistantService);
  private readonly mcpService = inject(MCPService);

  // Local state signals
  readonly selectedTabIndex = signal(0);
  readonly enableFallback = signal(true);
  readonly fallbackProvider = signal<string>('ollama');
  readonly activeProvider = signal<string>('openai');

  // Computed properties from services
  readonly availableProviders = this.aiProvider.getAvailableProviders();
  readonly connectionStatus = this.aiProvider.connectionStatus;
  readonly isTestingConnection = this.aiProvider.isTestingConnection;
  readonly providerSettings = this.aiProvider.settings;
  readonly currentProviderInfo = this.aiProvider.getCurrentProviderInfo;

  // AI Assistant configuration
  readonly assistantConfig = this.aiAssistant.config;
  readonly hasMCPCapabilities = this.aiAssistant.hasMCPCapabilities;
  readonly hasDirectAICapabilities = this.aiAssistant.hasDirectAICapabilities;

  // MCP-related computed properties
  readonly mcpServers = this.mcpService.servers;
  readonly connectedMCPServers = this.mcpService.connectedServers;
  readonly totalMCPTools = computed(() => this.mcpService.allTools().length);

  // UI state
  readonly currentAIProvider = computed(() => {
    const settings = this.providerSettings();
    const activeId = settings.activeProvider;
    const provider = this.availableProviders.find(p => p.id === activeId);
    return provider?.name || 'None';
  });

  readonly lastAnalysisSource = signal('Local');
  readonly averageResponseTime = signal(1250);

  constructor() {
    // Initialize with current settings
    const settings = this.aiProvider.settings();
    this.activeProvider.set(settings.activeProvider);
    this.enableFallback.set(settings.enableFallback);
    this.fallbackProvider.set(settings.fallbackProvider || 'ollama');
  }

  // AI Provider methods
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

  // AI Assistant configuration methods
  updateAssistantConfig(key: string, value: any): void {
    this.aiAssistant.configureAssistantMode({ [key]: value });
  }

  // MCP Server methods
  openAddServerDialog(): void {
    const dialogRef = this.dialog.open(MCPServerDialogComponent, {
      width: '600px',
      data: { mode: 'add' }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result?.action === 'save') {
        this.mcpService.addServer(result.server);
        this.snackBar.open('MCP server added successfully', 'OK', { duration: 3000 });
      }
    });
  }

  editMCPServer(server: MCPServer): void {
    const dialogRef = this.dialog.open(MCPServerDialogComponent, {
      width: '600px',
      data: { 
        mode: 'edit', 
        server: server 
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result?.action === 'save') {
        const updatedServer: MCPServer = { ...server, ...result.server };
        this.mcpService.updateServer(updatedServer);
        this.snackBar.open('MCP server updated successfully', 'OK', { duration: 3000 });
      }
    });
  }

  async toggleServerConnection(serverId: string): Promise<void> {
    const isConnected = this.isServerConnected(serverId);
    try {
      if (isConnected) {
        await this.mcpService.disconnectServer(serverId);
      } else {
        await this.mcpService.connectServer(serverId);
      }
    } catch (error) {
      this.snackBar.open(`Failed to ${isConnected ? 'disconnect from' : 'connect to'} server`, 'OK', { duration: 3000 });
    }
  }

  removeMCPServer(serverId: string): void {
    if (confirm('Are you sure you want to remove this MCP server?')) {
      this.mcpService.removeServer(serverId);
    }
  }

  // MCP Server status methods
  isServerConnected(serverId: string): boolean {
    const status = this.mcpService.serverStatuses()[serverId];
    return status?.connected || false;
  }

  isConnectingToServer(serverId: string): boolean {
    const status = this.mcpService.serverStatuses()[serverId];
    return status?.connecting || false;
  }

  getServerStatusColor(serverId: string): 'primary' | 'warn' | 'accent' {
    if (this.isConnectingToServer(serverId)) return 'accent';
    return this.isServerConnected(serverId) ? 'primary' : 'warn';
  }

  getServerStatusIcon(serverId: string): string {
    if (this.isConnectingToServer(serverId)) return 'sync';
    return this.isServerConnected(serverId) ? 'link' : 'link_off';
  }

  getServerStatusText(serverId: string): string {
    const status = this.mcpService.serverStatuses()[serverId];
    if (status?.connecting) return 'Connecting...';
    if (status?.connected) return 'Connected';
    if (status?.error) return status.lastError || 'Connection failed';
    return 'Disconnected';
  }

  getServerTools(serverId: string): any[] {
    return this.mcpService.getServerTools(serverId);
  }

  getServerResources(serverId: string): any[] {
    return this.mcpService.getServerResources(serverId);
  }

  getServerPrompts(serverId: string): any[] {
    return this.mcpService.getServerPrompts(serverId);
  }

  // Dialog actions
  resetToDefaults(): void {
    if (confirm('Are you sure you want to reset all AI Assistant settings to defaults?')) {
      this.aiProvider.resetToDefaults();
      
      // Reset AI Assistant config to defaults
      this.aiAssistant.configureAssistantMode({
        preferMCP: true,
        fallbackToAI: true,
        fallbackToMCP: true,
        directAIProvider: 'openai'
      });
      
      // Reset local state
      const settings = this.aiProvider.settings();
      this.activeProvider.set(settings.activeProvider);
      this.enableFallback.set(settings.enableFallback);
      this.fallbackProvider.set(settings.fallbackProvider || 'ollama');
      
      this.snackBar.open('Settings reset to defaults', 'OK', { duration: 3000 });
    }
  }

  onCancel(): void {
    this.dialogRef.close();
  }

  onSave(): void {
    // Settings are saved automatically through signals
    this.snackBar.open('Configuration saved successfully', 'OK', { duration: 3000 });
    this.dialogRef.close({ saved: true });
  }
}
