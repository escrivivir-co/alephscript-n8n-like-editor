import { Component, ChangeDetectionStrategy, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTabsModule } from '@angular/material/tabs';
import { MatListModule } from '@angular/material/list';
import { MatBadgeModule } from '@angular/material/badge';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { MCPService } from '../../core/services/mcp.service';
import { MCPServer, MCPServerProtocol } from '../../core/types/mcp.types';

@Component({
  selector: 'app-mcp-servers-modal',
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    MatTabsModule,
    MatListModule,
    MatBadgeModule,
    MatTooltipModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    ReactiveFormsModule
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mcp-servers-modal">
      <div mat-dialog-title class="modal-header">
        <h2>MCP Servers Management</h2>
        <button mat-icon-button 
                mat-dialog-close 
                class="close-button">
          <mat-icon>close</mat-icon>
        </button>
      </div>

      <div mat-dialog-content class="modal-content">
        <mat-tab-group [selectedIndex]="selectedTabIndex()" 
                       (selectedIndexChange)="selectedTabIndex.set($event)">
          
          <!-- Servers List Tab -->
          <mat-tab label="Servers">
            <ng-template matTabContent>
              <div class="servers-list-container">
                <div class="servers-header">
                  <h3>Connected Servers</h3>
                  <button mat-raised-button 
                          color="primary" 
                          (click)="selectedTabIndex.set(1)">
                    <mat-icon>add</mat-icon>
                    Add Server
                  </button>
                </div>

                <div class="servers-list">
                  @if (servers().length === 0) {
                    <div class="empty-state">
                      <mat-icon>cloud_off</mat-icon>
                      <h4>No MCP servers configured</h4>
                      <p>Add your first MCP server to enable AI tool integration</p>
                      <button mat-raised-button 
                              color="primary" 
                              (click)="selectedTabIndex.set(1)">
                        Get Started
                      </button>
                    </div>
                  } @else {
                    @for (server of servers(); track server.id) {
                      <mat-card class="server-card" 
                                [class.connected]="getServerStatusObject(server.id).connected"
                                [class.error]="getServerStatusObject(server.id).error">
                        <mat-card-header>
                          <div mat-card-avatar 
                               class="server-avatar"
                               [class.connected]="getServerStatusObject(server.id).connected"
                               [class.error]="getServerStatusObject(server.id).error">
                            <mat-icon>{{ getServerIcon(server.protocol) }}</mat-icon>
                          </div>
                          <mat-card-title>{{ server.name }}</mat-card-title>
                          <mat-card-subtitle>{{ server.url }}</mat-card-subtitle>
                          
                          <div class="server-actions">
                            @if (getServerStatusObject(server.id).connected) {
                              <button mat-icon-button 
                                      color="warn"
                                      matTooltip="Disconnect"
                                      (click)="disconnectServer(server.id)">
                                <mat-icon>link_off</mat-icon>
                              </button>
                            } @else {
                              <button mat-icon-button 
                                      color="primary"
                                      matTooltip="Connect"
                                      [disabled]="getServerStatusObject(server.id).connecting"
                                      (click)="connectServer(server.id)">
                                @if (getServerStatusObject(server.id).connecting) {
                                  <mat-spinner diameter="20"></mat-spinner>
                                } @else {
                                  <mat-icon>link</mat-icon>
                                }
                              </button>
                            }
                            
                            <button mat-icon-button 
                                    matTooltip="Edit"
                                    (click)="editServer(server)">
                              <mat-icon>edit</mat-icon>
                            </button>
                            
                            <button mat-icon-button 
                                    color="warn"
                                    matTooltip="Delete"
                                    (click)="deleteServer(server.id)">
                              <mat-icon>delete</mat-icon>
                            </button>
                          </div>
                        </mat-card-header>
                        
                        <mat-card-content>
                          <div class="server-details">
                            <div class="detail-item">
                              <span class="label">Protocol:</span>
                              <span class="value">{{ server.protocol }}</span>
                            </div>
                            <div class="detail-item">
                              <span class="label">Status:</span>
                              <span class="value" 
                                    [class.connected]="getServerStatusObject(server.id).connected"
                                    [class.error]="getServerStatusObject(server.id).error">
                                {{ getServerStatus(server.id) }}
                              </span>
                            </div>
                            @if (getServerStatusObject(server.id).connected) {
                              <div class="capabilities">
                                <div class="capability" 
                                     matTooltip="{{ getServerTools(server.id).length }} tools available">
                                  <mat-icon>build</mat-icon>
                                  <span [matBadge]="getServerTools(server.id).length" 
                                        matBadgeColor="accent">Tools</span>
                                </div>
                                <div class="capability" 
                                     matTooltip="{{ getServerResources(server.id).length }} resources available">
                                  <mat-icon>folder</mat-icon>
                                  <span [matBadge]="getServerResources(server.id).length" 
                                        matBadgeColor="accent">Resources</span>
                                </div>
                                <div class="capability" 
                                     matTooltip="{{ getServerPrompts(server.id).length }} prompts available">
                                  <mat-icon>psychology</mat-icon>
                                  <span [matBadge]="getServerPrompts(server.id).length" 
                                        matBadgeColor="accent">Prompts</span>
                                </div>
                              </div>
                            }
                          </div>
                        </mat-card-content>
                      </mat-card>
                    }
                  }
                </div>
              </div>
            </ng-template>
          </mat-tab>

          <!-- Add/Edit Server Tab -->
          <mat-tab [label]="editingServer() ? 'Edit Server' : 'Add Server'">
            <ng-template matTabContent>
              <div class="server-form-container">
                <form [formGroup]="serverForm" (ngSubmit)="saveServer()">
                  <h3>{{ editingServer() ? 'Edit' : 'Add New' }} MCP Server</h3>
                  
                  <mat-form-field appearance="outline" class="full-width">
                    <mat-label>Server Name</mat-label>
                    <input matInput 
                           formControlName="name" 
                           placeholder="e.g., My AI Tools Server">
                    <mat-error *ngIf="serverForm.get('name')?.hasError('required')">
                      Server name is required
                    </mat-error>
                  </mat-form-field>

                  <mat-form-field appearance="outline" class="full-width">
                    <mat-label>Server URL</mat-label>
                    <input matInput 
                           formControlName="url" 
                           placeholder="e.g., ws://localhost:8080">
                    <mat-error *ngIf="serverForm.get('url')?.hasError('required')">
                      Server URL is required
                    </mat-error>
                  </mat-form-field>

                  <mat-form-field appearance="outline" class="full-width">
                    <mat-label>Protocol</mat-label>
                    <mat-select formControlName="protocol">
                      <mat-option value="websocket">WebSocket</mat-option>
                      <mat-option value="stdio">STDIO</mat-option>
                      <mat-option value="http">HTTP</mat-option>
                      <mat-option value="sse">Server-Sent Events</mat-option>
                    </mat-select>
                  </mat-form-field>

                  <mat-form-field appearance="outline" class="full-width">
                    <mat-label>Description (Optional)</mat-label>
                    <textarea matInput 
                              formControlName="description" 
                              rows="3"
                              placeholder="Describe what this server provides..."></textarea>
                  </mat-form-field>

                  <mat-slide-toggle formControlName="autoConnect" class="full-width">
                    Auto-connect on startup
                  </mat-slide-toggle>

                  <div class="form-actions">
                    <button type="button" 
                            mat-button 
                            (click)="cancelEdit()">
                      Cancel
                    </button>
                    <button type="submit" 
                            mat-raised-button 
                            color="primary"
                            [disabled]="serverForm.invalid || saving()">
                      @if (saving()) {
                        <mat-spinner diameter="20"></mat-spinner>
                        Saving...
                      } @else {
                        {{ editingServer() ? 'Update' : 'Add' }} Server
                      }
                    </button>
                  </div>
                </form>
              </div>
            </ng-template>
          </mat-tab>

          <!-- Server Discovery Tab -->
          <mat-tab label="Discovery">
            <ng-template matTabContent>
              <div class="discovery-container">
                <h3>Discover MCP Servers</h3>
                <p>Scan your local network for available MCP servers</p>
                
                <div class="discovery-actions">
                  <button mat-raised-button 
                          color="primary" 
                          [disabled]="discovering()"
                          (click)="discoverServers()">
                    @if (discovering()) {
                      <mat-spinner diameter="20"></mat-spinner>
                      Discovering...
                    } @else {
                      <ng-container>
                        <mat-icon>search</mat-icon>
                        Scan Network
                      </ng-container>
                    }
                  </button>
                </div>

                @if (discoveredServers().length > 0) {
                  <div class="discovered-servers">
                    <h4>Found Servers</h4>
                    @for (server of discoveredServers(); track server.url) {
                      <mat-card class="discovered-server-card">
                        <mat-card-header>
                          <mat-card-title>{{ server.name || 'Unknown Server' }}</mat-card-title>
                          <mat-card-subtitle>{{ server.url }}</mat-card-subtitle>
                        </mat-card-header>
                        <mat-card-actions>
                          <button mat-button 
                                  color="primary"
                                  (click)="addDiscoveredServer(server)">
                            Add Server
                          </button>
                        </mat-card-actions>
                      </mat-card>
                    }
                  </div>
                }
              </div>
            </ng-template>
          </mat-tab>
        </mat-tab-group>
      </div>

      <div mat-dialog-actions class="modal-actions">
        <button mat-button mat-dialog-close>Close</button>
      </div>
    </div>
  `,
  styles: [`
    .mcp-servers-modal {
      width: 800px;
      max-height: 80vh;
      display: flex;
      flex-direction: column;
    }

    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0 0 16px 0;
      border-bottom: 1px solid var(--n8n-border-light);

      h2 {
        margin: 0;
        color: var(--n8n-text-primary);
      }
    }

    .modal-content {
      flex: 1;
      overflow: hidden;
      padding: 0;
    }

    .modal-actions {
      padding: 16px 0 0 0;
      border-top: 1px solid var(--n8n-border-light);
    }

    // Servers List Styles
    .servers-list-container {
      padding: 24px;
      height: 500px;
      overflow-y: auto;
    }

    .servers-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 24px;

      h3 {
        margin: 0;
        color: var(--n8n-text-primary);
      }
    }

    .empty-state {
      text-align: center;
      padding: 60px 20px;
      color: var(--n8n-text-secondary);

      mat-icon {
        font-size: 64px;
        width: 64px;
        height: 64px;
        margin-bottom: 16px;
        opacity: 0.5;
      }

      h4 {
        margin: 0 0 8px 0;
        color: var(--n8n-text-primary);
      }

      p {
        margin: 0 0 24px 0;
        font-size: 14px;
      }
    }

    .server-card {
      margin-bottom: 16px;
      border: 2px solid transparent;
      transition: all 0.2s ease;

      &.connected {
        border-color: #22C55E;
        background: linear-gradient(135deg, var(--n8n-bg-card) 0%, rgba(34, 197, 94, 0.05) 100%);
      }

      &.error {
        border-color: #EF4444;
        background: linear-gradient(135deg, var(--n8n-bg-card) 0%, rgba(239, 68, 68, 0.05) 100%);
      }
    }

    .server-avatar {
      background-color: var(--n8n-bg-secondary);
      color: var(--n8n-text-secondary);

      &.connected {
        background-color: #22C55E;
        color: white;
      }

      &.error {
        background-color: #EF4444;
        color: white;
      }
    }

    .server-actions {
      margin-left: auto;
      display: flex;
      gap: 8px;
    }

    .server-details {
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

          &.connected {
            color: #22C55E;
          }

          &.error {
            color: #EF4444;
          }
        }
      }

      .capabilities {
        display: flex;
        gap: 16px;
        margin-top: 16px;

        .capability {
          display: flex;
          align-items: center;
          gap: 8px;
          color: var(--n8n-text-secondary);
          font-size: 14px;

          mat-icon {
            font-size: 16px;
            width: 16px;
            height: 16px;
          }
        }
      }
    }

    // Form Styles
    .server-form-container {
      padding: 24px;
      height: 500px;
      overflow-y: auto;

      h3 {
        margin: 0 0 24px 0;
        color: var(--n8n-text-primary);
      }

      .full-width {
        width: 100%;
        margin-bottom: 16px;
      }

      .form-actions {
        display: flex;
        gap: 12px;
        margin-top: 24px;
        padding-top: 16px;
        border-top: 1px solid var(--n8n-border-light);
      }
    }

    // Discovery Styles
    .discovery-container {
      padding: 24px;
      height: 500px;
      overflow-y: auto;

      h3 {
        margin: 0 0 8px 0;
        color: var(--n8n-text-primary);
      }

      p {
        margin: 0 0 24px 0;
        color: var(--n8n-text-secondary);
      }

      .discovery-actions {
        margin-bottom: 24px;
      }

      .discovered-servers {
        h4 {
          margin: 0 0 16px 0;
          color: var(--n8n-text-primary);
        }

        .discovered-server-card {
          margin-bottom: 12px;
        }
      }
    }
  `]
})
export class MCPServersModalComponent {
  private dialogRef = inject(MatDialogRef<MCPServersModalComponent>);
  private mcpService = inject(MCPService);
  private fb = inject(FormBuilder);
  private snackBar = inject(MatSnackBar);

  // Signals
  selectedTabIndex = signal(0);
  editingServer = signal<MCPServer | null>(null);
  saving = signal(false);
  discovering = signal(false);
  discoveredServers = signal<Partial<MCPServer>[]>([]);

  // Form
  serverForm: FormGroup;

  // Computed signals
  servers = computed(() => this.mcpService.servers());
  serverStatuses = computed(() => this.mcpService.serverStatuses());

  constructor() {
    this.serverForm = this.fb.group({
      name: ['', Validators.required],
      url: ['', Validators.required],
      protocol: ['websocket' as MCPServerProtocol, Validators.required],
      description: [''],
      autoConnect: [false]
    });
  }

  // Server management methods
  async connectServer(serverId: string): Promise<void> {
    try {
      await this.mcpService.connectServer(serverId);
      this.snackBar.open('Server connected successfully', 'Close', { duration: 3000 });
    } catch (error) {
      this.snackBar.open(
        `Failed to connect: ${error instanceof Error ? error.message : 'Unknown error'}`, 
        'Close', 
        { duration: 5000 }
      );
    }
  }

  async disconnectServer(serverId: string): Promise<void> {
    try {
      await this.mcpService.disconnectServer(serverId);
      this.snackBar.open('Server disconnected', 'Close', { duration: 3000 });
    } catch (error) {
      this.snackBar.open(
        `Failed to disconnect: ${error instanceof Error ? error.message : 'Unknown error'}`, 
        'Close', 
        { duration: 5000 }
      );
    }
  }

  deleteServer(serverId: string): void {
    if (confirm('Are you sure you want to delete this server?')) {
      this.mcpService.removeServer(serverId);
      this.snackBar.open('Server deleted', 'Close', { duration: 3000 });
    }
  }

  editServer(server: MCPServer): void {
    this.editingServer.set(server);
    this.serverForm.patchValue({
      name: server.name,
      url: server.url,
      protocol: server.protocol,
      description: server.description || '',
      autoConnect: server.autoConnect || false
    });
    this.selectedTabIndex.set(1);
  }

  async saveServer(): Promise<void> {
    if (this.serverForm.invalid) return;

    this.saving.set(true);
    try {
      const formValue = this.serverForm.value;
      const serverData: Omit<MCPServer, 'id'> = {
        name: formValue.name,
        url: formValue.url,
        protocol: formValue.protocol,
        description: formValue.description,
        autoConnect: formValue.autoConnect,
        capabilities: []
      };

      if (this.editingServer()) {
        // Update existing server
        const updatedServer: MCPServer = {
          ...serverData,
          id: this.editingServer()!.id
        };
        this.mcpService.updateServer(updatedServer);
        this.snackBar.open('Server updated successfully', 'Close', { duration: 3000 });
      } else {
        // Add new server
        const newServer = this.mcpService.addServer(serverData);
        this.snackBar.open('Server added successfully', 'Close', { duration: 3000 });
        
        // Auto-connect if requested
        if (formValue.autoConnect) {
          await this.connectServer(newServer.id);
        }
      }

      this.cancelEdit();
      this.selectedTabIndex.set(0);
    } catch (error) {
      this.snackBar.open(
        `Failed to save server: ${error instanceof Error ? error.message : 'Unknown error'}`, 
        'Close', 
        { duration: 5000 }
      );
    } finally {
      this.saving.set(false);
    }
  }

  cancelEdit(): void {
    this.editingServer.set(null);
    this.serverForm.reset({
      name: '',
      url: '',
      protocol: 'websocket',
      description: '',
      autoConnect: false
    });
  }

  // Discovery methods
  async discoverServers(): Promise<void> {
    this.discovering.set(true);
    try {
      // Mock discovery for now - in real implementation, this would scan the network
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      const mockDiscovered: Partial<MCPServer>[] = [
        {
          name: 'Local AI Tools',
          url: 'ws://localhost:8080',
          protocol: 'websocket'
        },
        {
          name: 'Development Server',
          url: 'http://localhost:3000',
          protocol: 'http'
        }
      ];
      
      this.discoveredServers.set(mockDiscovered);
      this.snackBar.open(
        `Found ${mockDiscovered.length} servers`, 
        'Close', 
        { duration: 3000 }
      );
    } catch (error) {
      this.snackBar.open(
        `Discovery failed: ${error instanceof Error ? error.message : 'Unknown error'}`, 
        'Close', 
        { duration: 5000 }
      );
    } finally {
      this.discovering.set(false);
    }
  }

  addDiscoveredServer(server: Partial<MCPServer>): void {
    this.serverForm.patchValue({
      name: server.name || '',
      url: server.url || '',
      protocol: server.protocol || 'websocket',
      description: `Discovered server from ${server.url}`,
      autoConnect: false
    });
    this.selectedTabIndex.set(1);
  }

  // Utility methods
  getServerIcon(protocol: MCPServerProtocol): string {
    const icons = {
      websocket: 'wifi',
      stdio: 'terminal',
      http: 'http',
      sse: 'stream'
    };
    return icons[protocol] || 'cloud';
  }

  getServerStatus(serverId: string): string {
    const status = this.serverStatuses()[serverId];
    if (!status) return 'Not configured';
    if (status.connecting) return 'Connecting...';
    if (status.connected) return 'Connected';
    if (status.error) return 'Error';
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

  // Helper method to safely get server status object
  getServerStatusObject(serverId: string) {
    return this.serverStatuses()[serverId] || { connected: false, error: false, connecting: false };
  }
}
