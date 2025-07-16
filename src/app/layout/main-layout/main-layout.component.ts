import { Component, ChangeDetectionStrategy, signal, inject, HostListener } from '@angular/core';
import { ToolbarComponent } from '../../shared/toolbar/toolbar.component';
import { SidebarComponent } from '../../shared/sidebar/sidebar.component';
import { WorkflowCanvasComponent } from '../../features/workflow-canvas/workflow-canvas.component';
import { PropertyPanelComponent } from '../../shared/property-panel/property-panel.component';
import { WorkflowService } from '../../core/services/workflow.service';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [
    ToolbarComponent,
    SidebarComponent,
    WorkflowCanvasComponent,
    PropertyPanelComponent
  ],
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MainLayoutComponent {
  private workflowService = inject(WorkflowService);

  // Signal to control property panel visibility
  isPropertyPanelVisible = signal(true);
  
  constructor() {
    // Initialize component
  }

  @HostListener('window:keydown', ['$event'])
  handleKeyboardShortcuts(event: KeyboardEvent): void {
    // Ignore if user is typing in an input field
    const target = event.target as HTMLElement;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.contentEditable === 'true')) {
      return;
    }

    // Ctrl/Cmd + Z - Undo
    if ((event.ctrlKey || event.metaKey) && event.key === 'z' && !event.shiftKey) {
      event.preventDefault();
      const success = this.workflowService.undo();
      if (success) {
        console.log('Undo executed via keyboard shortcut');
      }
    }

    // Ctrl/Cmd + Y or Ctrl/Cmd + Shift + Z - Redo
    if ((event.ctrlKey || event.metaKey) && (event.key === 'y' || (event.key === 'z' && event.shiftKey))) {
      event.preventDefault();
      const success = this.workflowService.redo();
      if (success) {
        console.log('Redo executed via keyboard shortcut');
      }
    }

    // Ctrl/Cmd + S - Save
    if ((event.ctrlKey || event.metaKey) && event.key === 's') {
      event.preventDefault();
      this.workflowService.saveCurrentWorkflow();
      console.log('Save executed via keyboard shortcut');
    }

    // Delete - Delete selected node
    if (event.key === 'Delete' || event.key === 'Backspace') {
      const selectedNodeId = this.workflowService.selectedNodeId();
      if (selectedNodeId) {
        event.preventDefault();
        this.workflowService.deleteNode(selectedNodeId);
        console.log('Delete node executed via keyboard shortcut');
      }
    }

    // Escape - Deselect node
    if (event.key === 'Escape') {
      this.workflowService.selectNode(null);
      console.log('Deselect executed via keyboard shortcut');
    }
  }
}
