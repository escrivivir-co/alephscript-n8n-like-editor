import { Component, ChangeDetectionStrategy, signal, computed, inject, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatListModule } from '@angular/material/list';
import { MatIconModule } from '@angular/material/icon';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatBadgeModule } from '@angular/material/badge';
import { MatTooltipModule } from '@angular/material/tooltip';
import { FormsModule } from '@angular/forms';
import { AINodeService } from '../../core/services/ai-node.service';
import { MCPService } from '../../core/services/mcp.service';
import { AINodeCategory } from '../../core/types/ai-nodes.types';
import { AIAssistantComponent } from '../ai-assistant/ai-assistant.component';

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
  isAI?: boolean;
  aiType?: string;
  mcpStatus?: 'connected' | 'error' | 'pending';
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
    MatBadgeModule,
    MatTooltipModule,
    FormsModule,
    AIAssistantComponent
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
                  @if (category.name === 'AI/MCP' && mcpConnectionStatus().hasConnections) {
                    <mat-icon class="mcp-status-icon connected" 
                             matTooltip="MCP servers connected"
                             [matBadge]="mcpConnectionStatus().connectedCount"
                             matBadgeColor="accent"
                             matBadgeSize="small">
                      wifi
                    </mat-icon>
                  }
                </mat-panel-title>
              </mat-expansion-panel-header>
              
              <div class="nodes-grid">
                @for (node of category.nodes; track node.name) {
                  <div class="node-item" 
                       [class.ai-node]="isAINode(node)"
                       [style.background-color]="node.color"
                       (click)="selectNode(node)"
                       draggable="true"
                       (dragstart)="onNodeDragStart($event, node)"
                       [matTooltip]="getNodeTooltip(node)">
                    <span class="node-icon">{{ node.icon }}</span>
                    <span class="node-name">{{ node.name }}</span>
                    @if (isAINode(node) && node.mcpStatus) {
                      <mat-icon class="node-status-icon" 
                               [class.connected]="node.mcpStatus === 'connected'"
                               [class.error]="node.mcpStatus === 'error'">
                        {{ node.mcpStatus === 'connected' ? 'check_circle' : 
                           node.mcpStatus === 'error' ? 'error' : 'pending' }}
                      </mat-icon>
                    }
                  </div>
                }
              </div>
            </mat-expansion-panel>
          }
        }
      </div>
      
      <!-- AI Assistant Panel -->
      <div class="ai-assistant-container">
        <app-ai-assistant></app-ai-assistant>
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
      position: relative;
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

      &.ai-node {
        background: linear-gradient(135deg, var(--n8n-bg-card) 0%, rgba(139, 92, 246, 0.1) 100%);
        border-color: rgba(139, 92, 246, 0.3);

        &:hover {
          border-color: #8B5CF6;
          box-shadow: 0 4px 20px rgba(139, 92, 246, 0.3);
        }
      }
    }

    .node-status-icon {
      position: absolute;
      top: 4px;
      right: 4px;
      font-size: 14px !important;
      width: 14px !important;
      height: 14px !important;
      color: var(--n8n-text-secondary);

      &.connected {
        color: #22C55E;
      }

      &.error {
        color: #EF4444;
      }
    }

    .mcp-status-icon {
      margin-left: 8px;
      font-size: 16px !important;
      
      &.connected {
        color: #22C55E;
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

    .ai-assistant-container {
      margin-top: auto;
      padding: 16px;
      border-top: 1px solid var(--n8n-border-light);
      background: var(--n8n-bg-sidebar);
    }

    // Responsive adjustments
    @media (max-height: 800px) {
      .ai-assistant-container {
        padding: 8px;
      }
    }
  `]
})
export class SidebarComponent {
  private aiNodeService = inject(AINodeService);
  private mcpService = inject(MCPService);
  
  searchTerm = signal<string>('');
  
  // Computed signal for MCP connection status
  mcpConnectionStatus = computed(() => {
    const servers = this.mcpService.servers();
    const statuses = this.mcpService.serverStatuses();
    
    const connectedCount = servers.filter(server => 
      statuses[server.id]?.connected
    ).length;
    
    return {
      hasConnections: connectedCount > 0,
      connectedCount,
      totalServers: servers.length
    };
  });

  // Combined node categories including AI nodes
  nodeCategories = computed(() => {
    const baseCategories: NodeCategory[] = [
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
      },
      {
        name: 'AI/MCP',
        icon: '🤖',
        expanded: false,
        nodes: this.getAINodes()
      }
    ];

    return baseCategories;
  });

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

  constructor() {
    // Effect to update AI node statuses when MCP servers change
    effect(() => {
      const statuses = this.mcpService.serverStatuses();
      // This will trigger nodeCategories recomputation
    });
  }

  /**
   * Get AI nodes with current status
   */
  private getAINodes(): NodeType[] {
    const aiDefinitions = this.aiNodeService.getAINodeDefinitions();
    const mcpStatuses = this.mcpService.serverStatuses();
    
    return [
      // MCP Server Management
      { 
        name: 'MCP Server', 
        icon: '🔗', 
        description: 'Connect to MCP server', 
        color: '#8B5CF6',
        keywords: ['mcp', 'server', 'connect', 'protocol', 'tools'],
        isAI: true,
        aiType: 'mcp-server',
        mcpStatus: Object.values(mcpStatuses).some(s => s.connected) ? 'connected' : 'pending'
      },
      
      // MCP Tool
      { 
        name: 'MCP Tool', 
        icon: '🛠️', 
        description: 'Execute MCP tool', 
        color: '#7C3AED',
        keywords: ['mcp', 'tool', 'execute', 'function', 'call'],
        isAI: true,
        aiType: 'mcp-tool'
      },
      
      // LLM Provider
      { 
        name: 'LLM Provider', 
        icon: '🧠', 
        description: 'Large Language Model', 
        color: '#6366F1',
        keywords: ['llm', 'ai', 'language', 'model', 'chat', 'completion'],
        isAI: true,
        aiType: 'llm-provider'
      },
      
      // Prompt Template
      { 
        name: 'Prompt Template', 
        icon: '📝', 
        description: 'AI prompt template', 
        color: '#8B5CF6',
        keywords: ['prompt', 'template', 'ai', 'instruction', 'system'],
        isAI: true,
        aiType: 'prompt-template'
      },
      
      // Text Analyzer
      { 
        name: 'Text Analyzer', 
        icon: '🔍', 
        description: 'Analyze text with AI', 
        color: '#059669',
        keywords: ['text', 'analyze', 'sentiment', 'classification', 'nlp'],
        isAI: true,
        aiType: 'text-analyzer'
      },
      
      // Vector Embedding
      { 
        name: 'Vector Embedding', 
        icon: '🔢', 
        description: 'Generate embeddings', 
        color: '#DC2626',
        keywords: ['vector', 'embedding', 'similarity', 'search', 'semantic'],
        isAI: true,
        aiType: 'vector-embedding'
      },
      
      // RAG (Retrieval Augmented Generation)
      { 
        name: 'RAG', 
        icon: '📚', 
        description: 'Retrieval Augmented Generation', 
        color: '#7C2D12',
        keywords: ['rag', 'retrieval', 'generation', 'knowledge', 'search'],
        isAI: true,
        aiType: 'rag'
      },
      
      // AI Decision
      { 
        name: 'AI Decision', 
        icon: '🤔', 
        description: 'AI-powered decision making', 
        color: '#B45309',
        keywords: ['decision', 'ai', 'logic', 'branch', 'intelligent'],
        isAI: true,
        aiType: 'ai-decision'
      },
      
      // Smart Loop
      { 
        name: 'Smart Loop', 
        icon: '🔄', 
        description: 'AI-controlled loop', 
        color: '#0D9488',
        keywords: ['loop', 'iteration', 'smart', 'dynamic', 'ai'],
        isAI: true,
        aiType: 'smart-loop'
      },
      
      // Image Analysis
      { 
        name: 'Image Analysis', 
        icon: '🖼️', 
        description: 'Analyze images with AI', 
        color: '#BE185D',
        keywords: ['image', 'vision', 'analysis', 'ocr', 'detection'],
        isAI: true,
        aiType: 'image-analysis'
      },
      
      // Data Transformer
      { 
        name: 'Data Transformer', 
        icon: '⚡', 
        description: 'AI data transformation', 
        color: '#1D4ED8',
        keywords: ['transform', 'data', 'convert', 'format', 'ai'],
        isAI: true,
        aiType: 'data-transformer'
      }
    ];
  }

  /**
   * Check if a node is an AI node
   */
  isAINode(node: NodeType): boolean {
    return node.isAI === true;
  }

  /**
   * Get tooltip for a node
   */
  getNodeTooltip(node: NodeType): string {
    if (this.isAINode(node)) {
      let tooltip = node.description;
      if (node.mcpStatus) {
        tooltip += ` (Status: ${node.mcpStatus})`;
      }
      return tooltip;
    }
    return node.description;
  }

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
