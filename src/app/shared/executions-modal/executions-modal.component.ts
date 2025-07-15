import { Component, ChangeDetectionStrategy, signal, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatTableModule } from '@angular/material/table';
import { MatTabsModule } from '@angular/material/tabs';
import { ExecutionService, ExecutionResult } from '../../core/services/execution.service';

@Component({
  selector: 'app-executions-modal',
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    MatIconModule,
    MatButtonModule,
    MatTableModule,
    MatTabsModule
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="executions-modal">
      <div class="modal-header">
        <h2 mat-dialog-title>Executions</h2>
        <button mat-icon-button mat-dialog-close class="close-button">
          <mat-icon>close</mat-icon>
        </button>
      </div>

      <div mat-dialog-content class="modal-content">
        @if (executionHistory().length === 0) {
          <div class="empty-state">
            <div class="empty-icon">📊</div>
            <h3>No executions yet</h3>
            <p>Start executing workflows to see their history here</p>
          </div>
        } @else {
          <div class="executions-list">
            @for (execution of executionHistory(); track execution.id) {
              <div class="execution-item" 
                   [class.selected]="selectedExecution()?.id === execution.id"
                   (click)="selectExecution(execution)">
                <div class="execution-header">
                  <div class="execution-status" [attr.data-status]="execution.status">
                    @switch (execution.status) {
                      @case ('running') {
                        <div class="status-icon running">🔄</div>
                      }
                      @case ('success') {
                        <div class="status-icon success">✅</div>
                      }
                      @case ('error') {
                        <div class="status-icon error">❌</div>
                      }
                      @case ('cancelled') {
                        <div class="status-icon cancelled">⏹️</div>
                      }
                    }
                  </div>
                  <div class="execution-info">
                    <div class="execution-title">{{ execution.workflowName }}</div>
                    <div class="execution-meta">
                      <span class="execution-date">{{ formatDate(execution.startedAt) }}</span>
                      @if (execution.duration) {
                        <span class="execution-duration">{{ formatDuration(execution.duration) }}</span>
                      }
                    </div>
                  </div>
                  <div class="execution-stats">
                    <span class="stat">{{ execution.successfulNodes }}/{{ execution.totalNodes }} nodes</span>
                  </div>
                </div>
              </div>
            }
          </div>

          @if (selectedExecution()) {
            <div class="execution-details">
              <mat-tab-group>
                <mat-tab label="Overview">
                  <div class="tab-content">
                    <div class="detail-row">
                      <label>Workflow:</label>
                      <span>{{ selectedExecution()!.workflowName }}</span>
                    </div>
                    <div class="detail-row">
                      <label>Status:</label>
                      <span class="status-badge" [attr.data-status]="selectedExecution()!.status">
                        {{ selectedExecution()!.status | titlecase }}
                      </span>
                    </div>
                    <div class="detail-row">
                      <label>Started:</label>
                      <span>{{ formatDateTime(selectedExecution()!.startedAt) }}</span>
                    </div>                      @if (selectedExecution()!.finishedAt) {
                        <div class="detail-row">
                          <label>Finished:</label>
                          <span>{{ formatDateTime(selectedExecution()!.finishedAt!) }}</span>
                        </div>
                      }                      @if (selectedExecution()!.duration) {
                        <div class="detail-row">
                          <label>Duration:</label>
                          <span>{{ formatDuration(selectedExecution()!.duration!) }}</span>
                        </div>
                      }
                  </div>
                </mat-tab>
                
                <mat-tab label="Node Results">
                  <div class="tab-content">
                    <div class="node-results">
                      @for (nodeResult of getNodeResults(selectedExecution()!); track $index) {
                        <div class="node-result" [attr.data-status]="nodeResult.success ? 'success' : 'error'">
                          <div class="node-result-header">
                            <span class="node-name">{{ nodeResult.nodeId }}</span>
                            <span class="node-status">
                              {{ nodeResult.success ? '✅ Success' : '❌ Error' }}
                            </span>
                            <span class="node-duration">{{ formatDuration(nodeResult.duration) }}</span>
                          </div>
                          @if (nodeResult.error) {
                            <div class="node-error">
                              <strong>Error:</strong> {{ nodeResult.error }}
                            </div>
                          } @else {
                            <div class="node-data">
                              <strong>Output ({{ nodeResult.data.length }} items):</strong>
                              <pre class="data-preview">{{ formatData(nodeResult.data) }}</pre>
                            </div>
                          }
                        </div>
                      }
                    </div>
                  </div>
                </mat-tab>
              </mat-tab-group>
            </div>
          }
        }
      </div>

      <div mat-dialog-actions class="modal-actions">
        <button mat-button mat-dialog-close>Close</button>
        @if (executionHistory().length > 0) {
          <button mat-stroked-button (click)="clearHistory()" color="warn">
            Clear History
          </button>
        }
      </div>
    </div>
  `,
  styles: [`
    .executions-modal {
      width: 800px;
      max-width: 90vw;
      height: 600px;
      max-height: 90vh;
      display: flex;
      flex-direction: column;
    }

    .modal-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0 24px;
      border-bottom: 1px solid var(--n8n-border-light);
    }

    .modal-header h2 {
      margin: 0;
      font-size: 20px;
      font-weight: 600;
    }

    .close-button {
      margin-left: auto;
    }

    .modal-content {
      flex: 1;
      padding: 0;
      display: flex;
      gap: 1px;
      background-color: var(--n8n-border-light);
    }

    .empty-state {
      flex: 1;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 40px;
      text-align: center;
      background-color: var(--n8n-bg-primary);
    }

    .empty-icon {
      font-size: 64px;
      margin-bottom: 16px;
    }

    .empty-state h3 {
      margin: 0 0 8px 0;
      font-size: 18px;
      color: var(--n8n-text-primary);
    }

    .empty-state p {
      margin: 0;
      color: var(--n8n-text-secondary);
    }

    .executions-list {
      flex: 1;
      background-color: var(--n8n-bg-primary);
      overflow-y: auto;
      min-width: 350px;
    }

    .execution-item {
      padding: 16px;
      border-bottom: 1px solid var(--n8n-border-light);
      cursor: pointer;
      transition: background-color 0.2s ease;

      &:hover {
        background-color: var(--n8n-bg-secondary);
      }

      &.selected {
        background-color: var(--n8n-primary-light);
        border-left: 4px solid var(--n8n-primary);
      }
    }

    .execution-header {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .execution-status {
      flex-shrink: 0;
    }

    .status-icon {
      font-size: 20px;
      
      &.running {
        animation: spin 2s linear infinite;
      }
    }

    .execution-info {
      flex: 1;
      min-width: 0;
    }

    .execution-title {
      font-weight: 600;
      font-size: 14px;
      color: var(--n8n-text-primary);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .execution-meta {
      display: flex;
      gap: 8px;
      font-size: 12px;
      color: var(--n8n-text-secondary);
      margin-top: 4px;
    }

    .execution-stats {
      flex-shrink: 0;
      font-size: 12px;
      color: var(--n8n-text-secondary);
    }

    .execution-details {
      flex: 2;
      background-color: var(--n8n-bg-primary);
      display: flex;
      flex-direction: column;
    }

    .tab-content {
      padding: 20px;
      height: 400px;
      overflow-y: auto;
    }

    .detail-row {
      display: flex;
      margin-bottom: 12px;
      
      label {
        font-weight: 600;
        width: 100px;
        color: var(--n8n-text-secondary);
        font-size: 14px;
      }

      span {
        color: var(--n8n-text-primary);
        font-size: 14px;
      }
    }

    .status-badge {
      padding: 4px 8px;
      border-radius: 4px;
      font-size: 12px;
      font-weight: 600;
      text-transform: uppercase;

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

      &[data-status="cancelled"] {
        background-color: var(--n8n-border-light);
        color: var(--n8n-text-secondary);
      }
    }

    .node-results {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .node-result {
      border: 1px solid var(--n8n-border-light);
      border-radius: 8px;
      overflow: hidden;

      &[data-status="success"] {
        border-left: 4px solid var(--n8n-success);
      }

      &[data-status="error"] {
        border-left: 4px solid var(--n8n-error);
      }
    }

    .node-result-header {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 16px;
      background-color: var(--n8n-bg-secondary);
      border-bottom: 1px solid var(--n8n-border-light);
    }

    .node-name {
      font-weight: 600;
      flex: 1;
    }

    .node-status {
      font-size: 12px;
    }

    .node-duration {
      font-size: 12px;
      color: var(--n8n-text-secondary);
    }

    .node-error,
    .node-data {
      padding: 16px;
      font-size: 14px;
    }

    .node-error {
      color: var(--n8n-error);
      background-color: var(--n8n-error-light);
    }

    .data-preview {
      margin: 8px 0 0 0;
      padding: 12px;
      background-color: var(--n8n-bg-secondary);
      border-radius: 4px;
      font-size: 12px;
      max-height: 200px;
      overflow-y: auto;
      white-space: pre-wrap;
      word-break: break-word;
    }

    .modal-actions {
      padding: 16px 24px;
      border-top: 1px solid var(--n8n-border-light);
      display: flex;
      justify-content: space-between;
    }

    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }
  `]
})
export class ExecutionsModalComponent {
  private dialogRef = inject(MatDialogRef<ExecutionsModalComponent>);
  private executionService = inject(ExecutionService);
  
  selectedExecution = signal<ExecutionResult | null>(null);
  
  // Expose execution history from service
  executionHistory = this.executionService.executionHistory;

  selectExecution(execution: ExecutionResult) {
    this.selectedExecution.set(execution);
  }

  clearHistory() {
    this.executionService.clearExecutionHistory();
    this.selectedExecution.set(null);
  }

  getNodeResults(execution: ExecutionResult) {
    return Object.entries(execution.nodeResults).map(([nodeId, data]) => ({
      nodeId,
      ...data
    }));
  }

  formatDate(date: Date): string {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date);
  }

  formatDateTime(date: Date): string {
    return new Intl.DateTimeFormat('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    }).format(date);
  }

  formatDuration(ms: number): string {
    if (ms < 1000) {
      return `${ms}ms`;
    }
    return `${(ms / 1000).toFixed(1)}s`;
  }

  formatData(data: any[]): string {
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
}
