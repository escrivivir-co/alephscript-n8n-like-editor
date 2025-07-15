import { Component, ChangeDetectionStrategy, computed, effect, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatTabsModule } from '@angular/material/tabs';
import { FormsModule } from '@angular/forms';
import { WorkflowService, WorkflowNode } from '../../core/services/workflow.service';
import { ExecutionService } from '../../core/services/execution.service';
import { AINodeService } from '../../core/services/ai-node.service';
import { MCPSelectorComponent, MCPSelection } from '../mcp-selector/mcp-selector.component';
import { AINode } from '../../core/types/ai-nodes.types';

@Component({
  selector: 'app-property-panel',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule,
    MatButtonModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatTabsModule,
    FormsModule,
    MCPSelectorComponent
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="property-panel">
      @if (selectedNode()) {
        <div class="panel-header">
          <div class="node-info">
            <div class="node-icon" [style.background-color]="getNodeColor(selectedNode()!)">
              {{ getNodeIcon(selectedNode()!) }}
            </div>
            <div class="node-details">
              <h3>{{ selectedNode()?.name }}</h3>
              <span class="node-type">{{ selectedNode()?.type }}</span>
            </div>
          </div>
          <button mat-icon-button (click)="closePanel()" class="close-btn">
            <mat-icon>close</mat-icon>
          </button>
        </div>

        <div class="panel-content">
          <mat-tab-group>
            <!-- Configuration Tab -->
            <mat-tab label="Configuration">
              <div class="tab-content">
                <mat-card class="config-section">
                  <mat-card-header>
                    <mat-card-title>Settings</mat-card-title>
                  </mat-card-header>
                  <mat-card-content>
                    <div class="form-group">
                      <mat-form-field appearance="outline">
                        <mat-label>Node Name</mat-label>
                        <input matInput 
                               [value]="selectedNode()!.name" 
                               #nameInput
                               (input)="updateNodeName(nameInput.value)" />
                      </mat-form-field>
                    </div>

                    <!-- Dynamic fields based on node type -->
                    @switch (selectedNode()?.type) {
                      @case ('start') {
                        <div class="form-group">
                          <mat-form-field appearance="outline">
                            <mat-label>Trigger Type</mat-label>
                            <mat-select value="manual">
                              <mat-option value="manual">Manual</mat-option>
                              <mat-option value="webhook">Webhook</mat-option>
                              <mat-option value="schedule">Schedule</mat-option>
                            </mat-select>
                          </mat-form-field>
                        </div>
                      }
                      @case ('code') {
                        <div class="form-group">
                          <mat-form-field appearance="outline">
                            <mat-label>Language</mat-label>
                            <mat-select value="javascript">
                              <mat-option value="javascript">JavaScript</mat-option>
                              <mat-option value="python">Python</mat-option>
                            </mat-select>
                          </mat-form-field>
                        </div>
                        <div class="form-group">
                          <mat-form-field appearance="outline">
                            <mat-label>Code</mat-label>
                            <textarea matInput rows="10" placeholder="Enter your code here..."></textarea>
                          </mat-form-field>
                        </div>
                      }
                      @case ('email') {
                        <div class="form-group">
                          <mat-form-field appearance="outline">
                            <mat-label>To</mat-label>
                            <input matInput placeholder="recipient@example.com" />
                          </mat-form-field>
                        </div>
                        <div class="form-group">
                          <mat-form-field appearance="outline">
                            <mat-label>Subject</mat-label>
                            <input matInput placeholder="Email subject" />
                          </mat-form-field>
                        </div>
                        <div class="form-group">
                          <mat-form-field appearance="outline">
                            <mat-label>Body</mat-label>
                            <textarea matInput rows="6" placeholder="Email body"></textarea>
                          </mat-form-field>
                        </div>
                      }
                      @case ('http') {
                        <div class="form-group">
                          <mat-form-field appearance="outline">
                            <mat-label>Method</mat-label>
                            <mat-select value="GET">
                              <mat-option value="GET">GET</mat-option>
                              <mat-option value="POST">POST</mat-option>
                              <mat-option value="PUT">PUT</mat-option>
                              <mat-option value="DELETE">DELETE</mat-option>
                            </mat-select>
                          </mat-form-field>
                        </div>
                        <div class="form-group">
                          <mat-form-field appearance="outline">
                            <mat-label>URL</mat-label>
                            <input matInput placeholder="https://api.example.com" />
                          </mat-form-field>
                        </div>
                      }
                      @default {
                        <!-- Check if it's an AI node -->
                        @if (isAINode(selectedNode()!)) {
                          <div class="ai-node-config">
                            @switch (getAINodeType(selectedNode()!)) {
                              @case ('mcp-server') {
                                <div class="form-group">
                                  <mat-form-field appearance="outline">
                                    <mat-label>Server URL</mat-label>
                                    <input matInput 
                                           [value]="getAIConfig('serverUrl')"
                                           (input)="updateAIConfig('serverUrl', $any($event.target).value)"
                                           placeholder="ws://localhost:8080" />
                                  </mat-form-field>
                                </div>
                                <div class="form-group">
                                  <mat-form-field appearance="outline">
                                    <mat-label>Protocol</mat-label>
                                    <mat-select [value]="getAIConfig('protocol') || 'websocket'"
                                               (selectionChange)="updateAIConfig('protocol', $event.value)">
                                      <mat-option value="websocket">WebSocket</mat-option>
                                      <mat-option value="stdio">STDIO</mat-option>
                                      <mat-option value="http">HTTP</mat-option>
                                      <mat-option value="sse">Server-Sent Events</mat-option>
                                    </mat-select>
                                  </mat-form-field>
                                </div>
                              }
                              @case ('mcp-tool') {
                                <app-mcp-selector 
                                  title="Select MCP Tool"
                                  [allowedTypes]="['tool']"
                                  [preselectedServerId]="getAIConfig('serverId')"
                                  [preselectedType]="'tool'"
                                  (selectionChange)="onMCPSelectionChange($event)">
                                </app-mcp-selector>
                              }
                              @case ('llm-provider') {
                                <div class="form-group">
                                  <mat-form-field appearance="outline">
                                    <mat-label>Provider</mat-label>
                                    <mat-select [value]="getAIConfig('provider') || 'openai'"
                                               (selectionChange)="updateAIConfig('provider', $event.value)">
                                      <mat-option value="openai">OpenAI</mat-option>
                                      <mat-option value="anthropic">Anthropic</mat-option>
                                      <mat-option value="ollama">Ollama</mat-option>
                                      <mat-option value="azure">Azure OpenAI</mat-option>
                                      <mat-option value="custom">Custom</mat-option>
                                    </mat-select>
                                  </mat-form-field>
                                </div>
                                <div class="form-group">
                                  <mat-form-field appearance="outline">
                                    <mat-label>Model</mat-label>
                                    <input matInput 
                                           [value]="getAIConfig('model')"
                                           (input)="updateAIConfig('model', $any($event.target).value)"
                                           placeholder="gpt-4" />
                                  </mat-form-field>
                                </div>
                                <div class="form-group">
                                  <mat-form-field appearance="outline">
                                    <mat-label>Temperature</mat-label>
                                    <input matInput 
                                           type="number"
                                           min="0"
                                           max="2"
                                           step="0.1"
                                           [value]="getAIConfig('temperature') || 0.7"
                                           (input)="updateAIConfig('temperature', this.parseFloat($any($event.target).value))"
                                           placeholder="0.7" />
                                  </mat-form-field>
                                </div>
                                <div class="form-group">
                                  <mat-form-field appearance="outline">
                                    <mat-label>Max Tokens</mat-label>
                                    <input matInput 
                                           type="number"
                                           min="1"
                                           [value]="getAIConfig('maxTokens') || 2048"
                                           (input)="updateAIConfig('maxTokens', this.parseInt($any($event.target).value))"
                                           placeholder="2048" />
                                  </mat-form-field>
                                </div>
                              }
                              @case ('prompt-template') {
                                <div class="form-group">
                                  <mat-form-field appearance="outline">
                                    <mat-label>System Prompt</mat-label>
                                    <textarea matInput 
                                              rows="3"
                                              [value]="getAIConfig('systemPrompt')"
                                              (input)="updateAIConfig('systemPrompt', $any($event.target).value)"
                                              placeholder="You are a helpful assistant..."></textarea>
                                  </mat-form-field>
                                </div>
                                <div class="form-group">
                                  <mat-form-field appearance="outline">
                                    <mat-label>User Template</mat-label>
                                    <textarea matInput 
                                              rows="4"
                                              [value]="getAIConfig('userTemplate')"
                                              (input)="updateAIConfig('userTemplate', $any($event.target).value)"
                                              placeholder="Please analyze: { {input} }"></textarea>
                                  </mat-form-field>
                                </div>
                              }
                              @default {
                                <div class="ai-node-info">
                                  <mat-icon>smart_toy</mat-icon>
                                  <h4>AI Node: {{ getAINodeType(selectedNode()!) }}</h4>
                                  <p>This is an AI-powered node. Configuration coming soon.</p>
                                </div>
                              }
                            }
                          </div>
                        } @else {
                          <p class="no-config">No specific configuration available for this node type.</p>
                        }
                      }
                    }
                  </mat-card-content>
                </mat-card>

                <!-- Node Actions -->
                <mat-card class="actions-section">
                  <mat-card-content>
                    <div class="action-buttons">
                      <button mat-stroked-button (click)="duplicateNode()" color="primary">
                        <mat-icon>content_copy</mat-icon>
                        Duplicate
                      </button>
                      <button mat-stroked-button (click)="deleteNode()" color="warn">
                        <mat-icon>delete</mat-icon>
                        Delete
                      </button>
                    </div>
                  </mat-card-content>
                </mat-card>
              </div>
            </mat-tab>

            <!-- Execution Results Tab -->
            <mat-tab label="Output" [disabled]="!hasExecutionResults()">
              <div class="tab-content">
                @if (hasExecutionResults()) {
                  <mat-card class="results-section">
                    <mat-card-header>
                      <mat-card-title>Execution Results</mat-card-title>
                      <div class="execution-status" [attr.data-status]="getExecutionStatus()">
                        @switch (getExecutionStatus()) {
                          @case ('success') {
                            <mat-icon class="status-icon success">check_circle</mat-icon>
                            <span>Success</span>
                          }
                          @case ('error') {
                            <mat-icon class="status-icon error">error</mat-icon>
                            <span>Error</span>
                          }
                          @case ('running') {
                            <mat-icon class="status-icon running">sync</mat-icon>
                            <span>Running</span>
                          }
                        }
                      </div>
                    </mat-card-header>
                    <mat-card-content>
                      @if (getExecutionResults()) {
                        <div class="results-content">
                          @if (getExecutionResults()!.error) {
                            <div class="error-message">
                              <h4>Error Details:</h4>
                              <pre>{{ getExecutionResults()!.error }}</pre>
                            </div>
                          } @else {
                            <div class="output-data">
                              <div class="data-header">
                                <h4>Output Data ({{ getExecutionResults()!.data.length }} items)</h4>
                                <span class="execution-time">
                                  Executed in {{ formatDuration(getExecutionResults()!.duration) }}
                                </span>
                              </div>
                              <div class="data-preview">
                                <pre>{{ formatExecutionData(getExecutionResults()!.data) }}</pre>
                              </div>
                            </div>
                          }
                        </div>
                      }
                    </mat-card-content>
                  </mat-card>
                } @else {
                  <div class="no-results">
                    <mat-icon>play_circle_outline</mat-icon>
                    <h3>No execution results</h3>
                    <p>Execute the workflow to see output data from this node</p>
                  </div>
                }
              </div>
            </mat-tab>
          </mat-tab-group>
        </div>
      } @else {
        <div class="no-selection">
          <div class="no-selection-content">
            <mat-icon>touch_app</mat-icon>
            <h3>No node selected</h3>
            <p>Select a node to view and edit its properties</p>
          </div>
        </div>
      }
    </div>
  `,
  styles: [`
    .property-panel {
      width: 100%;
      height: 100%;
      background-color: var(--n8n-bg-sidebar);
      border-left: 1px solid var(--n8n-border-light);
      display: flex;
      flex-direction: column;
    }

    .panel-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 16px;
      border-bottom: 1px solid var(--n8n-border-light);
      background-color: var(--n8n-bg-card);
    }

    .node-info {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .node-icon {
      width: 40px;
      height: 40px;
      border-radius: var(--n8n-radius-md);
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
      font-size: 20px;
    }

    .node-details h3 {
      margin: 0;
      color: var(--n8n-text-primary);
      font-size: 16px;
      font-weight: 600;
    }

    .node-type {
      color: var(--n8n-text-secondary);
      font-size: 12px;
      text-transform: uppercase;
      font-weight: 500;
    }

    .close-btn {
      color: var(--n8n-text-secondary);
    }

    .panel-content {
      flex: 1;
      overflow: hidden;
    }

    .tab-content {
      padding: 16px;
      height: calc(100vh - 140px);
      overflow-y: auto;
    }

    .config-section,
    .actions-section,
    .results-section {
      margin-bottom: 16px;
    }

    .form-group {
      margin-bottom: 16px;
    }

    .form-group mat-form-field {
      width: 100%;
    }

    .no-config {
      color: var(--n8n-text-secondary);
      font-style: italic;
      margin: 16px 0;
    }

    .action-buttons {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
    }

    .action-buttons button {
      flex: 1;
      min-width: 120px;
    }

    /* Execution Results Styles */
    .execution-status {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      border-radius: 16px;
      font-size: 12px;
      font-weight: 600;

      &[data-status="success"] {
        background-color: var(--n8n-success-light);
        color: var(--n8n-success);
      }

      &[data-status="error"] {
        background-color: var(--n8n-error-light);
        color: var(--n8n-error);
      }

      &[data-status="running"] {
        background-color: var(--n8n-warning-light);
        color: var(--n8n-warning);
      }
    }

    .status-icon {
      font-size: 16px !important;
      
      &.running {
        animation: spin 1s linear infinite;
      }
    }

    .results-content {
      margin-top: 16px;
    }

    .error-message {
      padding: 16px;
      background-color: var(--n8n-error-light);
      border-left: 4px solid var(--n8n-error);
      border-radius: 4px;

      h4 {
        margin: 0 0 8px 0;
        color: var(--n8n-error);
      }

      pre {
        margin: 0;
        color: var(--n8n-error);
        white-space: pre-wrap;
        word-break: break-word;
      }
    }

    .output-data {
      .data-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 12px;

        h4 {
          margin: 0;
          color: var(--n8n-text-primary);
        }

        .execution-time {
          font-size: 12px;
          color: var(--n8n-text-secondary);
        }
      }

      .data-preview {
        background-color: var(--n8n-bg-canvas);
        border: 1px solid var(--n8n-border-light);
        border-radius: 8px;
        padding: 16px;
        max-height: 400px;
        overflow: auto;

        pre {
          margin: 0;
          font-size: 12px;
          color: var(--n8n-text-primary);
          white-space: pre-wrap;
          word-break: break-word;
        }
      }
    }

    .no-results {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 300px;
      text-align: center;
      color: var(--n8n-text-secondary);

      mat-icon {
        font-size: 48px;
        width: 48px;
        height: 48px;
        margin-bottom: 16px;
        opacity: 0.5;
      }

      h3 {
        margin: 0 0 8px 0;
        color: var(--n8n-text-primary);
      }

      p {
        margin: 0;
        font-size: 14px;
      }
    }

    .no-selection {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 32px;
    }

    .no-selection-content {
      text-align: center;
      color: var(--n8n-text-secondary);

      mat-icon {
        font-size: 64px;
        width: 64px;
        height: 64px;
        margin-bottom: 16px;
        opacity: 0.3;
      }

      h3 {
        margin: 0 0 8px 0;
        color: var(--n8n-text-primary);
        font-size: 18px;
      }

      p {
        margin: 0;
        font-size: 14px;
      }
    }

    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }
  `]
})
export class PropertyPanelComponent {
  private workflowService = inject(WorkflowService);
  private executionService = inject(ExecutionService);
  private aiNodeService = inject(AINodeService);

  // Computed signals for reactive data
  selectedNode = this.workflowService.selectedNode;

  // Update node name
  updateNodeName(name: string): void {
    const selected = this.selectedNode();
    if (selected) {
      this.workflowService.updateNode(selected.id, { name });
    }
  }

  // Node actions
  duplicateNode(): void {
    const selected = this.selectedNode();
    if (selected) {
      this.workflowService.duplicateNode(selected.id);
    }
  }

  deleteNode(): void {
    const selected = this.selectedNode();
    if (selected) {
      // Confirm deletion
      if (confirm(`Are you sure you want to delete "${selected.name}"?`)) {
        this.workflowService.deleteNode(selected.id);
      }
    }
  }

  closePanel(): void {
    this.workflowService.selectNode(null);
  }

  // AI Node methods
  isAINode(node: WorkflowNode): boolean {
    return 'aiType' in node && 'aiConfig' in node;
  }

  getAINodeType(node: WorkflowNode): string {
    if (this.isAINode(node)) {
      return (node as AINode).aiType;
    }
    return '';
  }

  getAIConfig(key: string): any {
    const selected = this.selectedNode();
    if (selected && this.isAINode(selected)) {
      const aiNode = selected as AINode;
      return aiNode.aiConfig?.[key];
    }
    return undefined;
  }

  updateAIConfig(key: string, value: any): void {
    const selected = this.selectedNode();
    if (selected && this.isAINode(selected)) {
      const currentConfig = (selected as AINode).aiConfig || {};
      const updatedConfig = {
        ...currentConfig,
        [key]: value
      };
      
      // Update the AI config directly on the node
      (selected as any).aiConfig = updatedConfig;
      
      // Notify the service of the change
      this.workflowService.updateNode(selected.id, { name: selected.name });
    }
  }

  onMCPSelectionChange(selection: MCPSelection | null): void {
    if (selection) {
      this.updateAIConfig('serverId', selection.serverId);
      this.updateAIConfig('toolName', selection.item.name);
      this.updateAIConfig('parameters', selection.parameters);
    }
  }

  // Helper methods for template
  parseFloat(value: string): number {
    return parseFloat(value);
  }

  parseInt(value: string): number {
    return parseInt(value, 10);
  }

  // Execution results methods
  hasExecutionResults(): boolean {
    const selected = this.selectedNode();
    if (!selected) return false;

    const currentExecution = this.executionService.currentExecution();
    if (!currentExecution) return false;

    return !!currentExecution.nodeResults[selected.id];
  }

  getExecutionResults() {
    const selected = this.selectedNode();
    if (!selected) return null;

    const currentExecution = this.executionService.currentExecution();
    if (!currentExecution) return null;

    return currentExecution.nodeResults[selected.id] || null;
  }

  getExecutionStatus(): 'success' | 'error' | 'running' | 'idle' {
    const results = this.getExecutionResults();
    if (!results) return 'idle';

    const nodeStates = this.executionService.nodeExecutionStates();
    const selected = this.selectedNode();
    
    if (selected) {
      const nodeState = nodeStates.get(selected.id);
      if (nodeState?.status === 'running') {
        return 'running';
      }
    }

    return results.success ? 'success' : 'error';
  }

  formatDuration(ms: number): string {
    if (ms < 1000) {
      return `${ms}ms`;
    }
    return `${(ms / 1000).toFixed(1)}s`;
  }

  formatExecutionData(data: any[]): string {
    if (data.length === 0) {
      return 'No data';
    }
    
    if (data.length === 1) {
      return JSON.stringify(data[0], null, 2);
    }
    
    return `[\n${data.slice(0, 3).map(item => 
      '  ' + JSON.stringify(item, null, 2).split('\n').join('\n  ')
    ).join(',\n')}\n${data.length > 3 ? `  ... ${data.length - 3} more items\n` : ''}]`;
  }

  // Utility methods for node styling
  getNodeColor(node: WorkflowNode): string {
    const colors: Record<string, string> = {
      start: '#00D4AA',
      email: '#EA4B71',
      code: '#FF6D5A',
      http: '#0288D1',
      webhook: '#FFA726',
      schedule: '#9C27B0'
    };
    return colors[node.type] || '#666';
  }

  getNodeIcon(node: WorkflowNode): string {
    const icons: Record<string, string> = {
      start: '▶️',
      email: '📧',
      code: '⚡',
      http: '🌐',
      webhook: '🔗',
      schedule: '⏰'
    };
    return icons[node.type] || '⚙️';
  }
}
