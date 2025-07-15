import { Component, ChangeDetectionStrategy, inject, ViewChild, ElementRef } from '@angular/core';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatDialog } from '@angular/material/dialog';
import { ThemeService } from '../../core/services/theme.service';
import { WorkflowService } from '../../core/services/workflow.service';
import { ExecutionService } from '../../core/services/execution.service';
import { WorkflowsModalComponent } from '../workflows-modal/workflows-modal.component';
import { ExecutionsModalComponent } from '../executions-modal/executions-modal.component';
import { ValidationPanelComponent } from '../validation-panel/validation-panel.component';
import { MCPServersModalComponent } from '../mcp-servers-modal/mcp-servers-modal.component';

@Component({
  selector: 'app-toolbar',
  standalone: true,
  imports: [
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatDividerModule,
    MatTooltipModule,
    ValidationPanelComponent
  ],
  templateUrl: './toolbar.component.html',
  styleUrl: './toolbar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ToolbarComponent {
  @ViewChild('fileInput') fileInput!: ElementRef<HTMLInputElement>;
  
  private themeService = inject(ThemeService);
  private workflowService = inject(WorkflowService);
  private executionService = inject(ExecutionService);
  private dialog = inject(MatDialog);

  // Signals from services
  workflowName = this.workflowService.workflowName;
  isSaving = this.workflowService.isSaving;
  isDarkTheme = this.themeService.isDarkTheme;
  isExecuting = this.executionService.isExecuting;

  // Undo/Redo signals (computed from service)
  canUndo = this.workflowService.canUndo;
  canRedo = this.workflowService.canRedo;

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

  openMCPServers(): void {
    this.dialog.open(MCPServersModalComponent, {
      width: '800px',
      height: '700px',
      maxWidth: '90vw',
      maxHeight: '90vh',
      panelClass: 'mcp-servers-modal-container'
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

  // Undo/Redo methods
  undo(): void {
    const success = this.workflowService.undo();
    if (success) {
      console.log('Undo successful');
    }
  }

  redo(): void {
    const success = this.workflowService.redo();
    if (success) {
      console.log('Redo successful');
    }
  }

  // Import/Export methods
  exportCurrentWorkflow(): void {
    try {
      this.workflowService.downloadWorkflow();
    } catch (error) {
      console.error('Failed to export workflow:', error);
      // TODO: Show error toast notification
    }
  }

  triggerImportWorkflow(): void {
    this.fileInput.nativeElement.click();
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const jsonData = e.target?.result as string;
          const importedWorkflow = this.workflowService.importWorkflow(jsonData);
          
          // Load the imported workflow
          this.workflowService.loadWorkflow(importedWorkflow);
          
          console.log('Workflow imported successfully:', importedWorkflow.name);
          // TODO: Show success toast notification
        } catch (error) {
          console.error('Failed to import workflow:', error);
          // TODO: Show error toast notification
        }
      };
      reader.readAsText(file);
    }
    
    // Reset the input
    input.value = '';
  }

  exportAllWorkflows(): void {
    try {
      const allWorkflows = this.workflowService.getSavedWorkflows();
      
      if (allWorkflows.length === 0) {
        console.log('No workflows to export');
        // TODO: Show info toast notification
        return;
      }

      const exportData = {
        workflows: allWorkflows,
        exportedAt: new Date().toISOString(),
        version: '1.0.0',
        total: allWorkflows.length
      };

      const jsonData = JSON.stringify(exportData, null, 2);
      const blob = new Blob([jsonData], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `n8n_workflows_export_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      console.log(`Exported ${allWorkflows.length} workflows`);
      // TODO: Show success toast notification
    } catch (error) {
      console.error('Failed to export all workflows:', error);
      // TODO: Show error toast notification
    }
  }
}
