import { Component, ChangeDetectionStrategy, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatDividerModule } from '@angular/material/divider';
import { MatMenuModule } from '@angular/material/menu';
import { WorkflowService, Workflow } from '../../core/services/workflow.service';

@Component({
  selector: 'app-workflows-modal',
  standalone: true,
  imports: [
    CommonModule,
    MatDialogModule,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatDividerModule,
    MatMenuModule
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="workflows-modal">
      <div mat-dialog-title class="modal-header">
        <h2>Workflows</h2>
        <button mat-icon-button (click)="closeModal()">
          <mat-icon>close</mat-icon>
        </button>
      </div>

      <div mat-dialog-content class="modal-content">
        <!-- New Workflow Button -->
        <div class="new-workflow-section">
          <button 
            mat-raised-button 
            color="primary" 
            class="new-workflow-btn"
            (click)="createNewWorkflow()">
            <mat-icon>add</mat-icon>
            Create New Workflow
          </button>
        </div>

        <mat-divider></mat-divider>

        <!-- Workflows List -->
        <div class="workflows-list">
          <h3>Saved Workflows</h3>
          
          @if (savedWorkflows().length === 0) {
            <div class="empty-state">
              <mat-icon class="empty-icon">account_tree</mat-icon>
              <p>No workflows saved yet</p>
              <p class="empty-subtitle">Create your first workflow to get started</p>
            </div>
          } @else {
            <div class="workflows-grid">
              @for (workflow of savedWorkflows(); track workflow.id) {
                <mat-card class="workflow-card" [class.current]="workflow.id === currentWorkflowId()">
                  <mat-card-header>
                    <mat-card-title class="workflow-title">
                      {{ workflow.name }}
                    </mat-card-title>
                    <mat-card-subtitle>
                      {{ workflow.nodes.length }} nodes
                    </mat-card-subtitle>
                    
                    <!-- Actions Menu -->
                    <button 
                      mat-icon-button 
                      [matMenuTriggerFor]="workflowMenu"
                      class="workflow-menu-btn">
                      <mat-icon>more_vert</mat-icon>
                    </button>
                    
                    <mat-menu #workflowMenu="matMenu">
                      <button mat-menu-item (click)="loadWorkflow(workflow)">
                        <mat-icon>folder_open</mat-icon>
                        Open
                      </button>
                      <button mat-menu-item (click)="duplicateWorkflow(workflow)">
                        <mat-icon>content_copy</mat-icon>
                        Duplicate
                      </button>
                      <button mat-menu-item (click)="deleteWorkflow(workflow)" class="delete-action">
                        <mat-icon>delete</mat-icon>
                        Delete
                      </button>
                    </mat-menu>
                  </mat-card-header>
                  
                  <mat-card-content>
                    <div class="workflow-preview">
                      <div class="workflow-stats">
                        <span class="stat">
                          <mat-icon>account_tree</mat-icon>
                          {{ workflow.nodes.length }} nodes
                        </span>
                        <span class="stat">
                          <mat-icon>link</mat-icon>
                          {{ workflow.connections.length }} connections
                        </span>
                      </div>
                      
                      @if (workflow.nodes.length > 0) {
                        <div class="node-types">
                          @for (nodeType of getUniqueNodeTypes(workflow); track nodeType) {
                            <span class="node-type-badge">{{ nodeType }}</span>
                          }
                        </div>
                      }
                    </div>
                  </mat-card-content>
                  
                  <mat-card-actions>
                    <button 
                      mat-button 
                      color="primary"
                      (click)="loadWorkflow(workflow)">
                      @if (workflow.id === currentWorkflowId()) {
                        Current
                      } @else {
                        Open
                      }
                    </button>
                  </mat-card-actions>
                </mat-card>
              }
            </div>
          }
        </div>
      </div>

      <div mat-dialog-actions class="modal-actions">
        <button mat-button (click)="closeModal()">Cancel</button>
        <button 
          mat-raised-button 
          color="primary"
          (click)="saveCurrentWorkflow()">
          Save Current Workflow
        </button>
      </div>
    </div>
  `,
  styles: [`
    .workflows-modal {
      width: 800px;
      max-width: 90vw;
      max-height: 90vh;
      display: flex;
      flex-direction: column;
    }

    .modal-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 0 !important;
      margin: 0 !important;
    }

    .modal-header h2 {
      margin: 0;
      color: var(--n8n-text-primary);
    }

    .modal-content {
      flex: 1;
      overflow-y: auto;
      padding: 0 !important;
    }

    .new-workflow-section {
      padding: 16px 0;
    }

    .new-workflow-btn {
      width: 100%;
      height: 48px;
      font-size: 16px;
    }

    .workflows-list {
      padding: 16px 0;
    }

    .workflows-list h3 {
      margin: 0 0 16px 0;
      color: var(--n8n-text-primary);
      font-size: 18px;
      font-weight: 600;
    }

    .empty-state {
      text-align: center;
      padding: 48px 16px;
      color: var(--n8n-text-secondary);
    }

    .empty-icon {
      font-size: 64px;
      width: 64px;
      height: 64px;
      margin-bottom: 16px;
      opacity: 0.5;
    }

    .empty-subtitle {
      font-size: 14px;
      opacity: 0.7;
    }

    .workflows-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
      gap: 16px;
    }

    .workflow-card {
      transition: all 0.2s ease;
      cursor: pointer;
      border: 2px solid transparent;

      &:hover {
        transform: translateY(-2px);
        box-shadow: var(--n8n-shadow-lg);
      }

      &.current {
        border-color: var(--n8n-primary);
        background-color: rgba(255, 123, 0, 0.05);
      }
    }

    .workflow-title {
      font-size: 16px !important;
      font-weight: 600 !important;
      color: var(--n8n-text-primary);
    }

    .workflow-menu-btn {
      margin-left: auto;
    }

    .workflow-preview {
      margin-top: 8px;
    }

    .workflow-stats {
      display: flex;
      gap: 16px;
      margin-bottom: 12px;
    }

    .stat {
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: 14px;
      color: var(--n8n-text-secondary);
    }

    .stat mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
    }

    .node-types {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
    }

    .node-type-badge {
      background-color: var(--n8n-border-light);
      color: var(--n8n-text-primary);
      padding: 2px 8px;
      border-radius: 12px;
      font-size: 12px;
      font-weight: 500;
    }

    .modal-actions {
      display: flex;
      justify-content: space-between;
      padding: 16px 0 0 0 !important;
      margin: 0 !important;
    }

    .delete-action {
      color: var(--n8n-error) !important;
    }
  `]
})
export class WorkflowsModalComponent {
  savedWorkflows = signal<Workflow[]>([]);
  currentWorkflowId = computed(() => this.workflowService.currentWorkflow().id);

  constructor(
    private workflowService: WorkflowService,
    private dialogRef: MatDialogRef<WorkflowsModalComponent>
  ) {
    this.loadSavedWorkflows();
  }

  loadSavedWorkflows(): void {
    this.savedWorkflows.set(this.workflowService.getSavedWorkflows());
  }

  createNewWorkflow(): void {
    this.workflowService.createNewWorkflow();
    this.closeModal();
  }

  saveCurrentWorkflow(): void {
    this.workflowService.saveCurrentWorkflow();
    this.loadSavedWorkflows();
  }

  loadWorkflow(workflow: Workflow): void {
    this.workflowService.loadWorkflow(workflow);
    this.closeModal();
  }

  duplicateWorkflow(workflow: Workflow): void {
    const duplicated = this.workflowService.duplicateWorkflow(workflow.id);
    if (duplicated) {
      this.loadSavedWorkflows();
    }
  }

  deleteWorkflow(workflow: Workflow): void {
    if (confirm(`Are you sure you want to delete "${workflow.name}"?`)) {
      this.workflowService.deleteWorkflow(workflow.id);
      this.loadSavedWorkflows();
    }
  }

  getUniqueNodeTypes(workflow: Workflow): string[] {
    const types = new Set(workflow.nodes.map(node => node.type));
    return Array.from(types).slice(0, 3); // Show only first 3 types
  }

  closeModal(): void {
    this.dialogRef.close();
  }
}
