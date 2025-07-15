import { Component, ChangeDetectionStrategy, input, output, signal, computed, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { MatInputModule } from '@angular/material/input';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatChipsModule } from '@angular/material/chips';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { ReactiveFormsModule, FormControl } from '@angular/forms';
import { MCPService } from '../../core/services/mcp.service';
import { MCPTool, MCPResource, MCPPrompt } from '../../core/types/mcp.types';

export interface MCPSelection {
  type: 'tool' | 'resource' | 'prompt';
  serverId: string;
  item: MCPTool | MCPResource | MCPPrompt;
  parameters?: Record<string, any>;
}

@Component({
  selector: 'app-mcp-selector',
  standalone: true,
  imports: [
    CommonModule,
    MatFormFieldModule,
    MatSelectModule,
    MatInputModule,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatExpansionModule,
    MatChipsModule,
    MatTooltipModule,
    MatProgressSpinnerModule,
    ReactiveFormsModule
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mcp-selector">
      <h4>{{ title() || 'Select MCP Item' }}</h4>

      <!-- Server Selection -->
      <mat-form-field appearance="outline" class="full-width">
        <mat-label>MCP Server</mat-label>
        <mat-select [formControl]="serverControl" (selectionChange)="onServerChange()">
          @for (server of availableServers(); track server.id) {
            <mat-option [value]="server.id">
              <div class="server-option">
                <span class="server-name">{{ server.name }}</span>
                <mat-icon class="server-status" 
                         [class.connected]="getServerStatus(server.id).connected">
                  {{ getServerStatus(server.id).connected ? 'wifi' : 'wifi_off' }}
                </mat-icon>
              </div>
            </mat-option>
          }
        </mat-select>
        @if (availableServers().length === 0) {
          <mat-hint>No MCP servers available. Please configure servers first.</mat-hint>
        }
      </mat-form-field>

      @if (selectedServerId()) {
        <!-- Type Selection -->
        <mat-form-field appearance="outline" class="full-width">
          <mat-label>Item Type</mat-label>
          <mat-select [formControl]="typeControl" (selectionChange)="onTypeChange()">
            @if (serverTools().length > 0) {
              <mat-option value="tool">
                Tools ({{ serverTools().length }})
              </mat-option>
            }
            @if (serverResources().length > 0) {
              <mat-option value="resource">
                Resources ({{ serverResources().length }})
              </mat-option>
            }
            @if (serverPrompts().length > 0) {
              <mat-option value="prompt">
                Prompts ({{ serverPrompts().length }})
              </mat-option>
            }
          </mat-select>
        </mat-form-field>

        @if (selectedType()) {
          <!-- Item Selection -->
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>{{ getItemTypeLabel() }}</mat-label>
            <mat-select [formControl]="itemControl" (selectionChange)="onItemChange()">
              @for (item of currentItems(); track item.name) {
                <mat-option [value]="item">
                  <div class="item-option">
                    <div class="item-header">
                      <span class="item-name">{{ item.name }}</span>
                      @if (item.description) {
                        <mat-icon matTooltip="{{ item.description }}" class="info-icon">
                          info
                        </mat-icon>
                      }
                    </div>
                    @if (item.description) {
                      <span class="item-description">{{ item.description }}</span>
                    }
                  </div>
                </mat-option>
              }
            </mat-select>
          </mat-form-field>

          @if (selectedItem()) {
            <!-- Item Details -->
            <mat-card class="item-details">
              <mat-card-header>
                <mat-card-title>{{ selectedItem()!.name }}</mat-card-title>
                @if (selectedItem()!.description) {
                  <mat-card-subtitle>{{ selectedItem()!.description }}</mat-card-subtitle>
                }
              </mat-card-header>
              
              <mat-card-content>
                @if (selectedType() === 'tool') {
                  <div class="tool-details">
                    @if (getToolInputSchema()) {
                      <h5>Input Parameters</h5>
                      <div class="parameter-form">
                        @for (param of getToolParameters(); track param.name) {
                          <mat-form-field appearance="outline" class="parameter-field">
                            <mat-label>{{ param.name }}{{ param.required ? ' *' : '' }}</mat-label>
                            <input matInput 
                                   [placeholder]="param.description || ''"
                                   [value]="parameterValues()[param.name] || ''"
                                   (input)="updateParameter(param.name, $any($event.target).value)">
                            @if (param.description) {
                              <mat-hint>{{ param.description }}</mat-hint>
                            }
                          </mat-form-field>
                        }
                      </div>
                    }
                  </div>
                }

                @if (selectedType() === 'resource') {
                  <div class="resource-details">
                    <div class="detail-item">
                      <span class="label">URI:</span>
                      <span class="value">{{ getResourceUri() }}</span>
                    </div>
                    @if (getResourceMimeType()) {
                      <div class="detail-item">
                        <span class="label">MIME Type:</span>
                        <span class="value">{{ getResourceMimeType() }}</span>
                      </div>
                    }
                  </div>
                }

                @if (selectedType() === 'prompt') {
                  <div class="prompt-details">
                    @if (getPromptArguments().length > 0) {
                      <h5>Arguments</h5>
                      <div class="argument-chips">
                        @for (arg of getPromptArguments(); track arg.name) {
                          <mat-chip-set>
                            <mat-chip>
                              {{ arg.name }}{{ arg.required ? ' *' : '' }}
                              @if (arg.description) {
                                <mat-icon matTooltip="{{ arg.description }}">info</mat-icon>
                              }
                            </mat-chip>
                          </mat-chip-set>
                        }
                      </div>
                    }
                  </div>
                }
              </mat-card-content>
            </mat-card>
          }
        }
      }

      @if (loading()) {
        <div class="loading-state">
          <mat-spinner diameter="32"></mat-spinner>
          <span>Loading {{ selectedType() }}s...</span>
        </div>
      }

      @if (error()) {
        <div class="error-state">
          <mat-icon>error</mat-icon>
          <span>{{ error() }}</span>
        </div>
      }
    </div>
  `,
  styles: [`
    .mcp-selector {
      display: flex;
      flex-direction: column;
      gap: 16px;

      h4 {
        margin: 0;
        color: var(--n8n-text-primary);
        font-size: 16px;
        font-weight: 600;
      }

      .full-width {
        width: 100%;
      }
    }

    .server-option {
      display: flex;
      justify-content: space-between;
      align-items: center;
      width: 100%;

      .server-status {
        font-size: 16px;
        color: var(--n8n-text-secondary);

        &.connected {
          color: #22C55E;
        }
      }
    }

    .item-option {
      .item-header {
        display: flex;
        align-items: center;
        gap: 8px;

        .item-name {
          font-weight: 500;
        }

        .info-icon {
          font-size: 16px;
          color: var(--n8n-text-secondary);
        }
      }

      .item-description {
        display: block;
        font-size: 12px;
        color: var(--n8n-text-secondary);
        margin-top: 4px;
      }
    }

    .item-details {
      margin-top: 8px;

      h5 {
        margin: 0 0 12px 0;
        color: var(--n8n-text-primary);
        font-size: 14px;
        font-weight: 600;
      }

      .parameter-form {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }

      .parameter-field {
        width: 100%;
      }

      .detail-item {
        display: flex;
        justify-content: space-between;
        margin-bottom: 8px;

        .label {
          font-weight: 500;
          color: var(--n8n-text-secondary);
        }

        .value {
          color: var(--n8n-text-primary);
          font-family: monospace;
          font-size: 12px;
        }
      }

      .argument-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;

        mat-chip {
          display: flex;
          align-items: center;
          gap: 4px;

          mat-icon {
            font-size: 14px;
            width: 14px;
            height: 14px;
          }
        }
      }
    }

    .loading-state {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 12px;
      padding: 24px;
      color: var(--n8n-text-secondary);
    }

    .error-state {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 16px;
      background-color: rgba(239, 68, 68, 0.1);
      border: 1px solid rgba(239, 68, 68, 0.3);
      border-radius: var(--n8n-radius-md);
      color: #EF4444;

      mat-icon {
        font-size: 20px;
      }
    }
  `]
})
export class MCPSelectorComponent implements OnInit {
  private mcpService = inject(MCPService);

  // Inputs
  title = input<string>();
  allowedTypes = input<('tool' | 'resource' | 'prompt')[]>(['tool', 'resource', 'prompt']);
  preselectedServerId = input<string>();
  preselectedType = input<'tool' | 'resource' | 'prompt'>();
  preselectedItem = input<MCPTool | MCPResource | MCPPrompt>();

  // Outputs
  selectionChange = output<MCPSelection | null>();

  // Form Controls
  serverControl = new FormControl<string>('');
  typeControl = new FormControl<'tool' | 'resource' | 'prompt' | ''>('');
  itemControl = new FormControl<MCPTool | MCPResource | MCPPrompt | null>(null);

  // Signals
  loading = signal(false);
  error = signal<string | null>(null);
  parameterValues = signal<Record<string, any>>({});

  // Computed signals
  availableServers = computed(() => {
    return this.mcpService.servers().filter(server => 
      this.mcpService.serverStatuses()[server.id]?.connected
    );
  });

  serverStatuses = computed(() => this.mcpService.serverStatuses());

  selectedServerId = computed(() => this.serverControl.value || '');
  selectedType = computed(() => this.typeControl.value || '');
  selectedItem = computed(() => this.itemControl.value);

  serverTools = computed(() => {
    const serverId = this.selectedServerId();
    return serverId ? this.mcpService.getServerTools(serverId) : [];
  });

  serverResources = computed(() => {
    const serverId = this.selectedServerId();
    return serverId ? this.mcpService.getServerResources(serverId) : [];
  });

  serverPrompts = computed(() => {
    const serverId = this.selectedServerId();
    return serverId ? this.mcpService.getServerPrompts(serverId) : [];
  });

  currentItems = computed(() => {
    const type = this.selectedType();
    switch (type) {
      case 'tool':
        return this.serverTools();
      case 'resource':
        return this.serverResources();
      case 'prompt':
        return this.serverPrompts();
      default:
        return [];
    }
  });

  ngOnInit(): void {
    // Set preselected values if provided
    if (this.preselectedServerId()) {
      this.serverControl.setValue(this.preselectedServerId()!);
    }
    if (this.preselectedType()) {
      this.typeControl.setValue(this.preselectedType()!);
    }
    if (this.preselectedItem()) {
      this.itemControl.setValue(this.preselectedItem()!);
    }
  }

  onServerChange(): void {
    // Reset type and item when server changes
    this.typeControl.setValue('');
    this.itemControl.setValue(null);
    this.parameterValues.set({});
    this.emitSelection();
  }

  onTypeChange(): void {
    // Reset item when type changes
    this.itemControl.setValue(null);
    this.parameterValues.set({});
    this.emitSelection();
  }

  onItemChange(): void {
    // Reset parameters when item changes
    this.parameterValues.set({});
    this.emitSelection();
  }

  updateParameter(name: string, value: any): void {
    const current = this.parameterValues();
    this.parameterValues.set({
      ...current,
      [name]: value
    });
    this.emitSelection();
  }

  private emitSelection(): void {
    const serverId = this.selectedServerId();
    const type = this.selectedType();
    const item = this.selectedItem();

    if (serverId && type && item) {
      const selection: MCPSelection = {
        type: type as 'tool' | 'resource' | 'prompt',
        serverId,
        item,
        parameters: this.parameterValues()
      };
      this.selectionChange.emit(selection);
    } else {
      this.selectionChange.emit(null);
    }
  }

  getItemTypeLabel(): string {
    const type = this.selectedType();
    switch (type) {
      case 'tool':
        return 'Tool';
      case 'resource':
        return 'Resource';
      case 'prompt':
        return 'Prompt';
      default:
        return 'Item';
    }
  }

  getToolInputSchema(): any {
    const item = this.selectedItem();
    if (this.selectedType() === 'tool' && item) {
      return (item as MCPTool).parameters;
    }
    return null;
  }

  getToolParameters(): Array<{name: string; type: string; description?: string; required: boolean}> {
    const schema = this.getToolInputSchema();
    if (!schema?.properties) return [];

    return Object.entries(schema.properties).map(([name, prop]: [string, any]) => ({
      name,
      type: prop.type || 'string',
      description: prop.description,
      required: schema.required?.includes(name) || false
    }));
  }

  getPromptArguments(): Array<{name: string; description?: string; required: boolean}> {
    const item = this.selectedItem();
    if (this.selectedType() === 'prompt' && item) {
      return (item as MCPPrompt).arguments?.map(arg => ({
        name: arg.name,
        description: arg.description,
        required: arg.required || false
      })) || [];
    }
    return [];
  }

  getResourceUri(): string {
    const item = this.selectedItem();
    if (this.selectedType() === 'resource' && item) {
      return (item as MCPResource).uri || '';
    }
    return '';
  }

  getResourceMimeType(): string {
    const item = this.selectedItem();
    if (this.selectedType() === 'resource' && item) {
      return (item as MCPResource).mimeType || '';
    }
    return '';
  }

  // Helper method to safely get server status
  getServerStatus(serverId: string) {
    return this.serverStatuses()[serverId] || { connected: false, error: false, connecting: false };
  }
}
