import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatMenuModule } from '@angular/material/menu';
import { MatBadgeModule } from '@angular/material/badge';
import { MatListModule } from '@angular/material/list';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ValidationService, ValidationError } from '../../core/services/validation.service';
import { WorkflowService } from '../../core/services/workflow.service';

@Component({
  selector: 'app-validation-panel',
  standalone: true,
  imports: [
    CommonModule,
    MatIconModule,
    MatButtonModule,
    MatMenuModule,
    MatBadgeModule,
    MatListModule,
    MatDividerModule,
    MatTooltipModule
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="validation-panel">
      <!-- Validation Status Button -->
      <button 
        mat-button 
        [matMenuTriggerFor]="validationMenu"
        class="validation-trigger"
        [class.has-errors]="validationService.hasErrors()"
        [class.has-warnings]="validationService.hasWarnings() && !validationService.hasErrors()"
        [class.valid]="validationService.isWorkflowValid() && !validationService.hasWarnings()"
        [matTooltip]="validationService.getValidationSummary()"
        matTooltipPosition="below">
        
        <mat-icon 
          [matBadge]="validationService.validationResults().totalIssues"
          [matBadgeHidden]="validationService.validationResults().totalIssues === 0"
          matBadgeColor="warn"
          aria-hidden="false">
          @if (validationService.hasErrors()) {
            error
          } @else if (validationService.hasWarnings()) {
            warning
          } @else {
            check_circle
          }
        </mat-icon>
        <span class="validation-text">
          @if (validationService.hasErrors()) {
            Issues
          } @else if (validationService.hasWarnings()) {
            Warnings
          } @else {
            Valid
          }
        </span>
      </button>

      <!-- Validation Menu -->
      <mat-menu #validationMenu="matMenu" class="validation-menu" xPosition="before">
        <div class="validation-menu-content" (click)="$event.stopPropagation()">
          <div class="validation-header">
            <h3>Workflow Validation</h3>
            <div class="validation-summary">
              {{ validationService.getValidationSummary() }}
            </div>
          </div>

          @if (validationService.validationResults().totalIssues === 0) {
            <div class="no-issues">
              <mat-icon class="success-icon">check_circle</mat-icon>
              <p>Your workflow looks great!</p>
              <span>No issues found</span>
            </div>
          } @else {
            <div class="issues-list">
              <!-- Errors -->
              @if (validationService.validationResults().errors.length > 0) {
                <div class="issue-section">
                  <h4 class="section-title error">
                    <mat-icon>error</mat-icon>
                    Errors ({{ validationService.validationResults().errors.length }})
                  </h4>
                  @for (error of validationService.validationResults().errors; track error.id) {
                    <div class="issue-item error" (click)="selectNode(error.nodeId)">
                      <div class="issue-content">
                        <div class="issue-message">{{ error.message }}</div>
                        <div class="issue-description">{{ error.description }}</div>
                        @if (error.suggestion) {
                          <div class="issue-suggestion">💡 {{ error.suggestion }}</div>
                        }
                      </div>
                      @if (error.nodeId) {
                        <mat-icon class="navigate-icon">arrow_forward</mat-icon>
                      }
                    </div>
                  }
                </div>
                <mat-divider></mat-divider>
              }

              <!-- Warnings -->
              @if (validationService.validationResults().warnings.length > 0) {
                <div class="issue-section">
                  <h4 class="section-title warning">
                    <mat-icon>warning</mat-icon>
                    Warnings ({{ validationService.validationResults().warnings.length }})
                  </h4>
                  @for (warning of validationService.validationResults().warnings; track warning.id) {
                    <div class="issue-item warning" (click)="selectNode(warning.nodeId)">
                      <div class="issue-content">
                        <div class="issue-message">{{ warning.message }}</div>
                        <div class="issue-description">{{ warning.description }}</div>
                        @if (warning.suggestion) {
                          <div class="issue-suggestion">💡 {{ warning.suggestion }}</div>
                        }
                      </div>
                      @if (warning.nodeId) {
                        <mat-icon class="navigate-icon">arrow_forward</mat-icon>
                      }
                    </div>
                  }
                </div>
                <mat-divider></mat-divider>
              }

              <!-- Suggestions/Info -->
              @if (validationService.validationResults().infos.length > 0) {
                <div class="issue-section">
                  <h4 class="section-title info">
                    <mat-icon>info</mat-icon>
                    Suggestions ({{ validationService.validationResults().infos.length }})
                  </h4>
                  @for (info of validationService.validationResults().infos; track info.id) {
                    <div class="issue-item info" (click)="selectNode(info.nodeId)">
                      <div class="issue-content">
                        <div class="issue-message">{{ info.message }}</div>
                        <div class="issue-description">{{ info.description }}</div>
                        @if (info.suggestion) {
                          <div class="issue-suggestion">💡 {{ info.suggestion }}</div>
                        }
                      </div>
                      @if (info.nodeId) {
                        <mat-icon class="navigate-icon">arrow_forward</mat-icon>
                      }
                    </div>
                  }
                </div>
              }
            </div>
          }

          <div class="validation-actions">
            <button mat-button (click)="revalidate()">
              <mat-icon>refresh</mat-icon>
              Re-validate
            </button>
          </div>
        </div>
      </mat-menu>
    </div>
  `,
  styles: [`
    .validation-panel {
      display: flex;
      align-items: center;
    }

    .validation-trigger {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      border-radius: 6px;
      transition: all 0.2s ease;
      min-width: 90px;
      
      &.valid {
        color: var(--n8n-success);
        background-color: rgba(34, 197, 94, 0.1);
        
        &:hover {
          background-color: rgba(34, 197, 94, 0.2);
        }
      }
      
      &.has-warnings {
        color: var(--n8n-warning);
        background-color: rgba(255, 184, 0, 0.1);
        
        &:hover {
          background-color: rgba(255, 184, 0, 0.2);
        }
      }
      
      &.has-errors {
        color: var(--n8n-error);
        background-color: rgba(237, 76, 92, 0.1);
        
        &:hover {
          background-color: rgba(237, 76, 92, 0.2);
        }
      }
    }

    .validation-text {
      font-size: 14px;
      font-weight: 500;
    }

    .validation-menu-content {
      width: 400px;
      max-height: 500px;
      overflow-y: auto;
      padding: 0;
    }

    .validation-header {
      padding: 16px;
      border-bottom: 1px solid var(--n8n-border-light);
      background: var(--n8n-bg-secondary);
      
      h3 {
        margin: 0 0 8px 0;
        font-size: 16px;
        font-weight: 600;
        color: var(--n8n-text-primary);
      }
    }

    .validation-summary {
      font-size: 14px;
      color: var(--n8n-text-secondary);
    }

    .no-issues {
      text-align: center;
      padding: 40px 20px;
      color: var(--n8n-success);
      
      .success-icon {
        font-size: 48px;
        width: 48px;
        height: 48px;
        margin-bottom: 16px;
      }
      
      p {
        margin: 0 0 8px 0;
        font-weight: 600;
        font-size: 16px;
      }
      
      span {
        font-size: 14px;
        opacity: 0.8;
      }
    }

    .issues-list {
      max-height: 300px;
      overflow-y: auto;
    }

    .issue-section {
      padding: 12px 0;
    }

    .section-title {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0 0 12px 0;
      padding: 0 16px;
      font-size: 14px;
      font-weight: 600;
      
      &.error {
        color: var(--n8n-error);
      }
      
      &.warning {
        color: var(--n8n-warning);
      }
      
      &.info {
        color: var(--n8n-info);
      }
      
      mat-icon {
        font-size: 18px;
        width: 18px;
        height: 18px;
      }
    }

    .issue-item {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      padding: 12px 16px;
      cursor: pointer;
      transition: background-color 0.2s ease;
      border-left: 3px solid transparent;
      
      &:hover {
        background-color: var(--n8n-bg-hover);
      }
      
      &.error {
        border-left-color: var(--n8n-error);
      }
      
      &.warning {
        border-left-color: var(--n8n-warning);
      }
      
      &.info {
        border-left-color: var(--n8n-info);
      }
    }

    .issue-content {
      flex: 1;
    }

    .issue-message {
      font-weight: 600;
      font-size: 14px;
      color: var(--n8n-text-primary);
      margin-bottom: 4px;
    }

    .issue-description {
      font-size: 13px;
      color: var(--n8n-text-secondary);
      line-height: 1.4;
      margin-bottom: 6px;
    }

    .issue-suggestion {
      font-size: 12px;
      color: var(--n8n-info);
      font-style: italic;
      line-height: 1.3;
    }

    .navigate-icon {
      color: var(--n8n-text-light);
      font-size: 18px;
      width: 18px;
      height: 18px;
      margin-top: 2px;
    }

    .validation-actions {
      padding: 12px 16px;
      border-top: 1px solid var(--n8n-border-light);
      background: var(--n8n-bg-secondary);
    }

    ::ng-deep .validation-menu .mat-mdc-menu-panel {
      max-width: none !important;
    }
  `]
})
export class ValidationPanelComponent {
  validationService = inject(ValidationService);
  private workflowService = inject(WorkflowService);

  selectNode(nodeId?: string): void {
    if (nodeId) {
      this.workflowService.selectNode(nodeId);
    }
  }

  revalidate(): void {
    this.validationService.validateWorkflow();
  }
}
