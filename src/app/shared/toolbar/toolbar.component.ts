import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';
import { MatDialog } from '@angular/material/dialog';
import { ThemeService } from '../../core/services/theme.service';
import { WorkflowService } from '../../core/services/workflow.service';
import { ExecutionService } from '../../core/services/execution.service';
import { WorkflowsModalComponent } from '../workflows-modal/workflows-modal.component';
import { ExecutionsModalComponent } from '../executions-modal/executions-modal.component';

@Component({
  selector: 'app-toolbar',
  standalone: true,
  imports: [
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatDividerModule
  ],
  templateUrl: './toolbar.component.html',
  styleUrl: './toolbar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ToolbarComponent {
  private themeService = inject(ThemeService);
  private workflowService = inject(WorkflowService);
  private executionService = inject(ExecutionService);
  private dialog = inject(MatDialog);

  // Signals from services
  workflowName = this.workflowService.workflowName;
  isSaving = this.workflowService.isSaving;
  isDarkTheme = this.themeService.isDarkTheme;
  isExecuting = this.executionService.isExecuting;

  updateWorkflowName(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.workflowService.updateWorkflowName(target.value);
  }

  executeWorkflow(): void {
    this.executionService.executeWorkflow();
  }

  testWorkflow(): void {
    this.executionService.executeWorkflow(true);
  }

  toggleTheme(): void {
    this.themeService.toggleTheme();
  }

  openWorkflowsModal(): void {
    const dialogRef = this.dialog.open(WorkflowsModalComponent, {
      width: '800px',
      maxWidth: '90vw',
      maxHeight: '90vh',
      panelClass: 'workflows-modal-container'
    });

    dialogRef.afterClosed().subscribe(result => {
      console.log('Workflows modal closed');
    });
  }

  openExecutionsModal(): void {
    const dialogRef = this.dialog.open(ExecutionsModalComponent, {
      width: '800px',
      maxWidth: '90vw',
      maxHeight: '90vh',
      panelClass: 'executions-modal-container'
    });

    dialogRef.afterClosed().subscribe(result => {
      console.log('Executions modal closed');
    });
  }

  openExecutions(): void {
    this.dialog.open(ExecutionsModalComponent, {
      width: '800px',
      height: '600px',
      maxWidth: '90vw',
      maxHeight: '90vh'
    });
  }

  saveWorkflow(): void {
    this.workflowService.saveCurrentWorkflow();
  }

  createNewWorkflow(): void {
    if (confirm('Create a new workflow? Unsaved changes will be lost.')) {
      this.workflowService.createNewWorkflow();
    }
  }
}
