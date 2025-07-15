import { Component, ChangeDetectionStrategy, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { FormsModule } from '@angular/forms';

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
  keywords?: string[];
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [
    CommonModule,
    MatListModule,
    MatIconModule,
    MatExpansionModule,
    MatCardModule,
    MatFormFieldModule,
    MatInputModule,
    FormsModule
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="n8n-sidebar">
      <div class="sidebar-header">
        <h3>Nodes</h3>
        
        <!-- Search Field -->
        <mat-form-field appearance="outline" class="search-field">
          <mat-label>Search nodes...</mat-label>
          <input matInput 
                 [value]="searchTerm()" 
                 (input)="searchTerm.set($any($event.target).value)"
                 placeholder="Type to search">
          <mat-icon matSuffix>search</mat-icon>
        </mat-form-field>
      </div>
      
      <div class="sidebar-content">
        <!-- Show all matching nodes when searching -->
        @if (searchTerm()) {
          <div class="search-results">
            @for (node of filteredNodes(); track node.name) {
              <div class="node-item search-result" 
                   [style.background-color]="node.color"
                   (click)="selectNode(node)"
                   draggable="true"
                   (dragstart)="onNodeDragStart($event, node)">
                <span class="node-icon">{{ node.icon }}</span>
                <div class="node-details">
                  <span class="node-name">{{ node.name }}</span>
                  <span class="node-description">{{ node.description }}</span>
                </div>
              </div>
            }
            @if (filteredNodes().length === 0) {
              <div class="no-results">
                <mat-icon>search_off</mat-icon>
                <p>No nodes found for "{{ searchTerm() }}"</p>
              </div>
            }
          </div>
        } @else {
          <!-- Show categories when not searching -->
          @for (category of nodeCategories(); track category.name) {
            <mat-expansion-panel class="category-panel" [expanded]="category.expanded">
              <mat-expansion-panel-header>
                <mat-panel-title class="category-title">
                  <span class="category-icon">{{ category.icon }}</span>
                  <span>{{ category.name }}</span>
                  <span class="node-count">({{ category.nodes.length }})</span>
                </mat-panel-title>
              </mat-expansion-panel-header>
              
              <div class="nodes-grid">
                @for (node of category.nodes; track node.name) {
                  <div class="node-item" 
                       [style.background-color]="node.color"
                       (click)="selectNode(node)"
                       draggable="true"
                       (dragstart)="onNodeDragStart($event, node)">
                    <span class="node-icon">{{ node.icon }}</span>
                    <span class="node-name">{{ node.name }}</span>
                  </div>
                }
              </div>
            </mat-expansion-panel>
          }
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
        margin: 0 0 16px 0;
        color: var(--n8n-text-primary);
        font-size: 16px;
        font-weight: 600;
      }
    }

    .search-field {
      width: 100%;
      margin-bottom: 0;
      
      .mat-mdc-form-field-wrapper {
        padding-bottom: 0;
      }
    }

    .search-results {
      padding: 8px 0;
    }

    .search-result {
      display: flex !important;
      align-items: center;
      gap: 12px;
      margin-bottom: 8px;
      padding: 12px;
      border-radius: var(--n8n-radius-md);
      cursor: pointer;
      transition: all 0.2s ease;
      border: 1px solid rgba(255, 255, 255, 0.1);

      &:hover {
        transform: translateY(-1px);
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      }

      .node-details {
        flex: 1;
        min-width: 0;
      }

      .node-name {
        display: block;
        color: white;
        font-weight: 600;
        font-size: 14px;
        margin-bottom: 2px;
      }

      .node-description {
        display: block;
        color: rgba(255, 255, 255, 0.8);
        font-size: 12px;
        line-height: 1.3;
      }
    }

    .no-results {
      text-align: center;
      padding: 40px 20px;
      color: var(--n8n-text-secondary);

      mat-icon {
        font-size: 48px;
        width: 48px;
        height: 48px;
        margin-bottom: 16px;
        opacity: 0.5;
      }

      p {
        margin: 0;
        font-size: 14px;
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

      .category-icon {
        font-size: 18px;
      }

      .node-count {
        margin-left: auto;
        font-size: 12px;
        color: var(--n8n-text-secondary);
        background: var(--n8n-bg-secondary);
        padding: 2px 6px;
        border-radius: 10px;
      }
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
  searchTerm = signal<string>('');
  
  nodeCategories = signal<NodeCategory[]>([
    {
      name: 'Core',
      icon: '⚙️',
      expanded: true,
      nodes: [
        { 
          name: 'Start', 
          icon: '▶️', 
          description: 'Workflow start trigger', 
          color: '#22C55E',
          keywords: ['trigger', 'begin', 'initial', 'start', 'launch']
        },
        { 
          name: 'Set', 
          icon: '✏️', 
          description: 'Set data values', 
          color: '#3B82F6',
          keywords: ['data', 'variable', 'assign', 'value', 'set']
        },
        { 
          name: 'Code', 
          icon: '💻', 
          description: 'Execute custom code', 
          color: '#8B5CF6',
          keywords: ['javascript', 'python', 'script', 'function', 'code']
        },
        { 
          name: 'If', 
          icon: '🔀', 
          description: 'Conditional logic', 
          color: '#F59E0B',
          keywords: ['condition', 'logic', 'branch', 'decision', 'if']
        }
      ]
    },
    {
      name: 'Data',
      icon: '📊',
      expanded: false,
      nodes: [
        { 
          name: 'JSON', 
          icon: '📄', 
          description: 'Parse JSON data', 
          color: '#06B6D4',
          keywords: ['json', 'parse', 'format', 'data', 'object']
        },
        { 
          name: 'CSV', 
          icon: '📈', 
          description: 'Parse CSV data', 
          color: '#10B981',
          keywords: ['csv', 'spreadsheet', 'table', 'comma', 'data']
        },
        { 
          name: 'XML', 
          icon: '🏷️', 
          description: 'Parse XML data', 
          color: '#F97316',
          keywords: ['xml', 'markup', 'tags', 'parse', 'data']
        },
        { 
          name: 'HTML', 
          icon: '🌐', 
          description: 'Parse HTML data', 
          color: '#EF4444',
          keywords: ['html', 'web', 'scrape', 'dom', 'parse']
        }
      ]
    },
    {
      name: 'Communication',
      icon: '💬',
      expanded: false,
      nodes: [
        { 
          name: 'Email', 
          icon: '📧', 
          description: 'Send emails', 
          color: '#DC2626',
          keywords: ['email', 'mail', 'send', 'notification', 'message']
        },
        { 
          name: 'Slack', 
          icon: '💬', 
          description: 'Slack integration', 
          color: '#4A154B',
          keywords: ['slack', 'chat', 'team', 'message', 'channel']
        },
        { 
          name: 'Discord', 
          icon: '🎮', 
          description: 'Discord integration', 
          color: '#5865F2',
          keywords: ['discord', 'gaming', 'chat', 'server', 'bot']
        },
        { 
          name: 'Teams', 
          icon: '👥', 
          description: 'Microsoft Teams', 
          color: '#6264A7',
          keywords: ['teams', 'microsoft', 'meeting', 'chat', 'collaboration']
        }
      ]
    },
    {
      name: 'Productivity',
      icon: '⚡',
      expanded: false,
      nodes: [
        { 
          name: 'Google Sheets', 
          icon: '📈', 
          description: 'Google Sheets operations', 
          color: '#34A853',
          keywords: ['sheets', 'google', 'spreadsheet', 'data', 'table']
        },
        { 
          name: 'Notion', 
          icon: '📝', 
          description: 'Notion integration', 
          color: '#000000',
          keywords: ['notion', 'notes', 'database', 'wiki', 'docs']
        },
        { 
          name: 'Airtable', 
          icon: '🗃️', 
          description: 'Airtable operations', 
          color: '#18BFFF',
          keywords: ['airtable', 'database', 'table', 'records', 'data']
        },
        { 
          name: 'Trello', 
          icon: '📋', 
          description: 'Trello integration', 
          color: '#026AA7',
          keywords: ['trello', 'kanban', 'board', 'card', 'project']
        }
      ]
    }
  ]);

  // Computed signal for filtered nodes based on search
  filteredNodes = computed(() => {
    const search = this.searchTerm().toLowerCase().trim();
    if (!search) return [];
    
    const allNodes: NodeType[] = [];
    this.nodeCategories().forEach(category => {
      allNodes.push(...category.nodes);
    });
    
    return allNodes.filter(node => {
      const nameMatch = node.name.toLowerCase().includes(search);
      const descriptionMatch = node.description.toLowerCase().includes(search);
      const keywordMatch = node.keywords?.some(keyword => 
        keyword.toLowerCase().includes(search)
      ) || false;
      
      return nameMatch || descriptionMatch || keywordMatch;
    });
  });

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
