import { Component, ChangeDetectionStrategy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatCardModule } from '@angular/material/card';

interface NodeCategory {
  name: string;
  icon: string;
  nodes: NodeType[];
  expanded: boolean;
}

interface NodeType {
  name: string;
  icon: string;
  description: string;
  color: string;
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [
    CommonModule,
    MatListModule,
    MatIconModule,
    MatExpansionModule,
    MatCardModule
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="n8n-sidebar">
      <div class="sidebar-header">
        <h3>Nodes</h3>
      </div>
      
      <div class="sidebar-content">
        @for (category of nodeCategories(); track category.name) {
          <mat-expansion-panel class="category-panel">
            <mat-expansion-panel-header>
              <mat-panel-title class="category-title">
                <mat-icon class="category-icon">{{ category.icon }}</mat-icon>
                <span>{{ category.name }}</span>
              </mat-panel-title>
            </mat-expansion-panel-header>
            
            <div class="nodes-grid">
              @for (node of category.nodes; track node.name) {
                <div class="node-item" 
                     [style.background-color]="node.color"
                     (click)="selectNode(node)"
                     draggable="true"
                     (dragstart)="onNodeDragStart($event, node)">
                  <mat-icon class="node-icon">{{ node.icon }}</mat-icon>
                  <span class="node-name">{{ node.name }}</span>
                </div>
              }
            </div>
          </mat-expansion-panel>
        }
      </div>
    </div>
  `,
  styles: [`
    .n8n-sidebar {
      width: 100%;
      height: 100%;
      background-color: var(--n8n-bg-sidebar);
      border-right: 1px solid var(--n8n-border-light);
      display: flex;
      flex-direction: column;
    }

    .sidebar-header {
      padding: 16px;
      border-bottom: 1px solid var(--n8n-border-light);
      
      h3 {
        margin: 0;
        color: var(--n8n-text-primary);
        font-size: 16px;
        font-weight: 600;
      }
    }

    .sidebar-content {
      flex: 1;
      overflow-y: auto;
      padding: 8px;
    }

    .category-panel {
      margin-bottom: 8px;
      background-color: var(--n8n-bg-card);
      border-radius: var(--n8n-radius-md);
      box-shadow: none;
      border: 1px solid var(--n8n-border-light);
    }

    .category-title {
      display: flex;
      align-items: center;
      gap: 8px;
      color: var(--n8n-text-primary);
      font-weight: 500;
    }

    .category-icon {
      color: var(--n8n-primary);
      font-size: 18px;
      width: 18px;
      height: 18px;
    }

    .nodes-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
      gap: 8px;
      padding: 8px 0;
    }

    .node-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 12px 8px;
      border-radius: var(--n8n-radius-md);
      cursor: pointer;
      transition: all 0.2s ease;
      border: 1px solid transparent;
      background-color: var(--n8n-bg-card);
      color: var(--n8n-text-primary);

      &:hover {
        transform: translateY(-2px);
        box-shadow: var(--n8n-shadow-md);
        border-color: var(--n8n-primary);
      }
    }

    .node-icon {
      font-size: 24px;
      width: 24px;
      height: 24px;
      margin-bottom: 4px;
      color: inherit;
    }

    .node-name {
      font-size: 12px;
      text-align: center;
      font-weight: 500;
    }
  `]
})
export class SidebarComponent {
  nodeCategories = signal<NodeCategory[]>([
    {
      name: 'Core',
      icon: 'settings',
      expanded: true,
      nodes: [
        { name: 'Start', icon: 'play_arrow', description: 'Workflow start trigger', color: '#22C55E' },
        { name: 'Set', icon: 'edit', description: 'Set data values', color: '#3B82F6' },
        { name: 'Code', icon: 'code', description: 'Execute custom code', color: '#8B5CF6' },
        { name: 'If', icon: 'call_split', description: 'Conditional logic', color: '#F59E0B' }
      ]
    },
    {
      name: 'Data',
      icon: 'storage',
      expanded: false,
      nodes: [
        { name: 'JSON', icon: 'data_object', description: 'Parse JSON data', color: '#06B6D4' },
        { name: 'CSV', icon: 'table_chart', description: 'Parse CSV data', color: '#10B981' },
        { name: 'XML', icon: 'code', description: 'Parse XML data', color: '#F97316' },
        { name: 'HTML', icon: 'web', description: 'Parse HTML data', color: '#EF4444' }
      ]
    },
    {
      name: 'Communication',
      icon: 'chat',
      expanded: false,
      nodes: [
        { name: 'Email', icon: 'email', description: 'Send emails', color: '#DC2626' },
        { name: 'Slack', icon: 'chat', description: 'Slack integration', color: '#4A154B' },
        { name: 'Discord', icon: 'discord', description: 'Discord integration', color: '#5865F2' },
        { name: 'Teams', icon: 'groups', description: 'Microsoft Teams', color: '#6264A7' }
      ]
    },
    {
      name: 'Productivity',
      icon: 'work',
      expanded: false,
      nodes: [
        { name: 'Google Sheets', icon: 'table_view', description: 'Google Sheets operations', color: '#34A853' },
        { name: 'Notion', icon: 'note', description: 'Notion integration', color: '#000000' },
        { name: 'Airtable', icon: 'view_list', description: 'Airtable operations', color: '#18BFFF' },
        { name: 'Trello', icon: 'view_kanban', description: 'Trello integration', color: '#026AA7' }
      ]
    }
  ]);

  selectNode(node: NodeType) {
    console.log('Selected node:', node);
  }

  onNodeDragStart(event: DragEvent, node: NodeType) {
    if (event.dataTransfer) {
      event.dataTransfer.setData('application/json', JSON.stringify(node));
      event.dataTransfer.effectAllowed = 'copy';
    }
  }
}
