import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogRef, MatDialogModule, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatStepperModule } from '@angular/material/stepper';
import { FormsModule, ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { MCPServer, MCPServerProtocol } from '../../core/types/mcp.types';

interface DialogData {
  server?: MCPServer;
  mode: 'add' | 'edit';
}

@Component({
  selector: 'app-mcp-server-dialog',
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
    MatStepperModule,
    FormsModule,
    ReactiveFormsModule
  ],
  template: `
    <div class="mcp-server-dialog">
      <h2 mat-dialog-title>
        <mat-icon>{{ data.mode === 'add' ? 'add' : 'edit' }}</mat-icon>
        {{ data.mode === 'add' ? 'Add MCP Server' : 'Edit MCP Server' }}
      </h2>

      <mat-dialog-content class="dialog-content">
        <form [formGroup]="serverForm" class="server-form">
          
          <!-- Basic Information -->
          <div class="form-section">
            <h3>Basic Information</h3>
            
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Server Name</mat-label>
              <input matInput 
                     formControlName="name"
                     placeholder="My MCP Server"
                     required>
              <mat-icon matSuffix>label</mat-icon>
              <mat-error *ngIf="serverForm.get('name')?.errors?.['required']">
                Name is required
              </mat-error>
            </mat-form-field>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Description</mat-label>
              <textarea matInput 
                        formControlName="description"
                        placeholder="Optional description of what this server provides"
                        rows="2">
              </textarea>
              <mat-icon matSuffix>description</mat-icon>
            </mat-form-field>
          </div>

          <!-- Connection Details -->
          <div class="form-section">
            <h3>Connection Details</h3>
            
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Protocol</mat-label>
              <mat-select formControlName="protocol" required>
                <mat-option value="websocket">
                  <div class="protocol-option">
                    <mat-icon>wifi</mat-icon>
                    <div>
                      <div class="option-title">WebSocket</div>
                      <div class="option-subtitle">Real-time bidirectional communication</div>
                    </div>
                  </div>
                </mat-option>
                <mat-option value="http">
                  <div class="protocol-option">
                    <mat-icon>http</mat-icon>
                    <div>
                      <div class="option-title">HTTP</div>
                      <div class="option-subtitle">Request-response communication</div>
                    </div>
                  </div>
                </mat-option>
                <mat-option value="sse">
                  <div class="protocol-option">
                    <mat-icon>stream</mat-icon>
                    <div>
                      <div class="option-title">Server-Sent Events</div>
                      <div class="option-subtitle">Server-to-client streaming</div>
                    </div>
                  </div>
                </mat-option>
                <mat-option value="stdio">
                  <div class="protocol-option">
                    <mat-icon>terminal</mat-icon>
                    <div>
                      <div class="option-title">Standard I/O</div>
                      <div class="option-subtitle">Direct process communication</div>
                    </div>
                  </div>
                </mat-option>
              </mat-select>
              <mat-error *ngIf="serverForm.get('protocol')?.errors?.['required']">
                Protocol is required
              </mat-error>
            </mat-form-field>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Server URL</mat-label>
              <input matInput 
                     formControlName="url"
                     [placeholder]="getUrlPlaceholder()"
                     required>
              <mat-icon matSuffix>link</mat-icon>
              <mat-hint>{{ getUrlHint() }}</mat-hint>
              <mat-error *ngIf="serverForm.get('url')?.errors?.['required']">
                URL is required
              </mat-error>
              <mat-error *ngIf="serverForm.get('url')?.errors?.['pattern']">
                Invalid URL format
              </mat-error>
            </mat-form-field>
          </div>

          <!-- Authentication (Optional) -->
          <div class="form-section">
            <h3>Authentication (Optional)</h3>
            
            <mat-slide-toggle 
              [checked]="hasAuthentication()" 
              (change)="toggleAuthentication($event.checked)">
              Enable Authentication
            </mat-slide-toggle>

            @if (hasAuthentication()) {
              <div class="auth-config">
                <mat-form-field appearance="outline" class="full-width">
                  <mat-label>Authentication Type</mat-label>
                  <mat-select formControlName="authType">
                    <mat-option value="bearer">
                      <div class="auth-option">
                        <mat-icon>security</mat-icon>
                        <span>Bearer Token</span>
                      </div>
                    </mat-option>
                    <mat-option value="api-key">
                      <div class="auth-option">
                        <mat-icon>vpn_key</mat-icon>
                        <span>API Key</span>
                      </div>
                    </mat-option>
                    <mat-option value="basic">
                      <div class="auth-option">
                        <mat-icon>account_circle</mat-icon>
                        <span>Basic Auth</span>
                      </div>
                    </mat-option>
                  </mat-select>
                </mat-form-field>

                @if (serverForm.get('authType')?.value === 'bearer' || serverForm.get('authType')?.value === 'api-key') {
                  <mat-form-field appearance="outline" class="full-width">
                    <mat-label>{{ serverForm.get('authType')?.value === 'bearer' ? 'Bearer Token' : 'API Key' }}</mat-label>
                    <input matInput 
                           type="password"
                           formControlName="authToken"
                           [placeholder]="getAuthPlaceholder()">
                    <mat-icon matSuffix>vpn_key</mat-icon>
                  </mat-form-field>
                }

                @if (serverForm.get('authType')?.value === 'basic') {
                  <div class="basic-auth-row">
                    <mat-form-field appearance="outline">
                      <mat-label>Username</mat-label>
                      <input matInput formControlName="authUsername">
                      <mat-icon matSuffix>person</mat-icon>
                    </mat-form-field>
                    
                    <mat-form-field appearance="outline">
                      <mat-label>Password</mat-label>
                      <input matInput 
                             type="password"
                             formControlName="authPassword">
                      <mat-icon matSuffix>lock</mat-icon>
                    </mat-form-field>
                  </div>
                }
              </div>
            }
          </div>

          <!-- Advanced Settings -->
          <div class="form-section">
            <h3>Advanced Settings</h3>
            
            <div class="advanced-row">
              <mat-form-field appearance="outline">
                <mat-label>Connection Timeout</mat-label>
                <input matInput 
                       type="number"
                       formControlName="timeout"
                       min="1000" 
                       max="60000"
                       step="1000">
                <span matSuffix>ms</span>
                <mat-hint>Connection timeout in milliseconds</mat-hint>
              </mat-form-field>
              
              <mat-form-field appearance="outline">
                <mat-label>Retry Attempts</mat-label>
                <input matInput 
                       type="number"
                       formControlName="retries"
                       min="0" 
                       max="10"
                       step="1">
                <mat-hint>Number of retry attempts</mat-hint>
              </mat-form-field>
            </div>
            
            <mat-slide-toggle formControlName="autoConnect">
              Auto-connect on startup
            </mat-slide-toggle>
          </div>
        </form>
      </mat-dialog-content>

      <mat-dialog-actions align="end">
        <button mat-button (click)="onCancel()">Cancel</button>
        <button mat-button 
                color="primary" 
                (click)="onTestConnection()"
                [disabled]="!canTestConnection()">
          <mat-icon>wifi_protected_setup</mat-icon>
          Test Connection
        </button>
        <button mat-raised-button 
                color="primary" 
                (click)="onSave()"
                [disabled]="!serverForm.valid">
          <mat-icon>{{ data.mode === 'add' ? 'add' : 'save' }}</mat-icon>
          {{ data.mode === 'add' ? 'Add Server' : 'Save Changes' }}
        </button>
      </mat-dialog-actions>
    </div>
  `,
  styles: [`
    .mcp-server-dialog {
      width: 100%;
      max-width: 600px;
    }

    .dialog-content {
      max-height: 70vh;
      overflow-y: auto;
    }

    .server-form {
      display: flex;
      flex-direction: column;
      gap: 24px;
    }

    .form-section {
      h3 {
        margin: 0 0 16px 0;
        color: rgba(0, 0, 0, 0.87);
        font-size: 16px;
        font-weight: 500;
      }
    }

    .protocol-option, .auth-option {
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

    .auth-config {
      margin-top: 16px;
      padding: 16px;
      background: rgba(0, 0, 0, 0.04);
      border-radius: 8px;
    }

    .basic-auth-row, .advanced-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 16px;
      margin-top: 16px;
    }

    .full-width {
      width: 100%;
    }
  `]
})
export class MCPServerDialogComponent {
  private readonly dialogRef = inject(MatDialogRef<MCPServerDialogComponent>);
  private readonly fb = inject(FormBuilder);
  readonly data = inject<DialogData>(MAT_DIALOG_DATA);

  readonly hasAuth = signal(false);

  serverForm = this.fb.group({
    name: ['', [Validators.required]],
    description: [''],
    protocol: ['websocket' as MCPServerProtocol, [Validators.required]],
    url: ['', [Validators.required]],
    authType: ['bearer'],
    authToken: [''],
    authUsername: [''],
    authPassword: [''],
    timeout: [10000, [Validators.min(1000), Validators.max(60000)]],
    retries: [3, [Validators.min(0), Validators.max(10)]],
    autoConnect: [true]
  });

  constructor() {
    // If editing, populate form with existing data
    if (this.data.mode === 'edit' && this.data.server) {
      const server = this.data.server;
      this.serverForm.patchValue({
        name: server.name,
        description: server.description || '',
        protocol: server.protocol,
        url: server.url,
        timeout: server.timeout || 10000,
        retries: server.retries || 3,
        autoConnect: server.autoConnect || false
      });

      if (server.authentication) {
        this.hasAuth.set(true);
        this.serverForm.patchValue({
          authType: server.authentication.type,
          authToken: server.authentication.token || '',
          authUsername: server.authentication.username || '',
          authPassword: server.authentication.password || ''
        });
      }
    }
  }

  hasAuthentication(): boolean {
    return this.hasAuth();
  }

  toggleAuthentication(enabled: boolean): void {
    this.hasAuth.set(enabled);
    if (!enabled) {
      // Clear auth fields
      this.serverForm.patchValue({
        authType: 'bearer',
        authToken: '',
        authUsername: '',
        authPassword: ''
      });
    }
  }

  getUrlPlaceholder(): string {
    const protocol = this.serverForm.get('protocol')?.value;
    switch (protocol) {
      case 'websocket': return 'ws://localhost:8080/mcp';
      case 'http': return 'http://localhost:8080/mcp';
      case 'sse': return 'http://localhost:8080/events';
      case 'stdio': return '/path/to/mcp-server';
      default: return 'Enter server URL';
    }
  }

  getUrlHint(): string {
    const protocol = this.serverForm.get('protocol')?.value;
    switch (protocol) {
      case 'websocket': return 'WebSocket URL (ws:// or wss://)';
      case 'http': return 'HTTP URL (http:// or https://)';
      case 'sse': return 'Server-Sent Events endpoint';
      case 'stdio': return 'Path to executable or command';
      default: return '';
    }
  }

  getAuthPlaceholder(): string {
    const authType = this.serverForm.get('authType')?.value;
    switch (authType) {
      case 'bearer': return 'Bearer token...';
      case 'api-key': return 'API key...';
      default: return '';
    }
  }

  canTestConnection(): boolean {
    const name = this.serverForm.get('name')?.value;
    const url = this.serverForm.get('url')?.value;
    const protocol = this.serverForm.get('protocol')?.value;
    return !!(name && url && protocol);
  }

  onTestConnection(): void {
    if (!this.canTestConnection()) return;

    // TODO: Implement actual connection test
    console.log('Testing connection to:', this.serverForm.value);
    // This would call MCPService to test the connection
  }

  onCancel(): void {
    this.dialogRef.close();
  }

  onSave(): void {
    if (!this.serverForm.valid) return;

    const formValue = this.serverForm.value;
    const serverData: Partial<MCPServer> = {
      name: formValue.name!,
      description: formValue.description || undefined,
      protocol: formValue.protocol!,
      url: formValue.url!,
      timeout: formValue.timeout || 10000,
      retries: formValue.retries || 3,
      autoConnect: formValue.autoConnect || false
    };

    // Add authentication if enabled
    if (this.hasAuthentication()) {
      serverData.authentication = {
        type: formValue.authType as any,
        token: formValue.authToken || undefined,
        username: formValue.authUsername || undefined,
        password: formValue.authPassword || undefined
      };
    }

    this.dialogRef.close({
      action: 'save',
      server: serverData
    });
  }
}
