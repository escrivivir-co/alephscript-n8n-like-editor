import { Component, ChangeDetectionStrategy, signal } from '@angular/core';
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
  template: `
    <div class="n8n-layout">
      <!-- Top Toolbar -->
      <app-toolbar class="n8n-toolbar"></app-toolbar>
      
      <!-- Main Content Area -->
      <div class="n8n-main-content">
        <!-- Left Sidebar -->
        <app-sidebar class="n8n-sidebar"></app-sidebar>
        
        <!-- Central Canvas -->
        <app-workflow-canvas class="n8n-canvas"></app-workflow-canvas>
        
        <!-- Right Property Panel -->
        <app-property-panel class="n8n-property-panel"></app-property-panel>
      </div>
    </div>
  `,
  styles: [`
    .n8n-layout {
      display: flex;
      flex-direction: column;
      height: 100vh;
      width: 100vw;
      overflow: hidden;
    }

    .n8n-toolbar {
      flex-shrink: 0;
      z-index: var(--n8n-z-toolbar);
    }

    .n8n-main-content {
      display: flex;
      flex: 1;
      overflow: hidden;
    }

    .n8n-sidebar {
      flex-shrink: 0;
      width: 300px;
    }

    .n8n-canvas {
      flex: 1;
    }

    .n8n-property-panel {
      flex-shrink: 0;
      width: 400px;
    }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MainLayoutComponent {
  // Signal to control property panel visibility
  isPropertyPanelVisible = signal(true);
  
  constructor() {
    // Initialize component
  }
}
