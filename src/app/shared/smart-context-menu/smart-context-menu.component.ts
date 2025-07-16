import { Component, ChangeDetectionStrategy, signal, input, output, inject, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatMenuModule } from '@angular/material/menu';
import { MatIconModule } from '@angular/material/icon';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatBadgeModule } from '@angular/material/badge';
import { AIAssistantService } from '../../core/services/ai-assistant.service';
import { AISuggestion } from '../../core/services/ai-assistant/ai-assistant.types';

export interface ContextMenuPosition {
  x: number;
  y: number;
}

@Component({
  selector: 'app-smart-context-menu',
  standalone: true,
  imports: [
    CommonModule,
    MatMenuModule,
    MatIconModule,
    MatButtonModule,
    MatDividerModule,
    MatBadgeModule
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (isVisible()) {
      <div class="smart-context-menu" 
           [style.left.px]="position().x"
           [style.top.px]="position().y">
        
        <!-- AI Suggestions Section -->
        @if (aiSuggestions().length > 0) {
          <div class="menu-section">
            <div class="section-header">
              <mat-icon class="ai-icon">smart_toy</mat-icon>
              <span>AI Suggestions</span>
            </div>
            
            @for (suggestion of aiSuggestions().slice(0, 3); track suggestion.id) {
              <button class="menu-item ai-suggestion"
                      (click)="selectSuggestion(suggestion)">
                <div class="suggestion-content">
                  <div class="suggestion-header">
                    <span class="suggestion-title">{{ suggestion.title }}</span>
                    <span class="confidence-badge">{{ (suggestion.confidence * 100) | number:'1.0-0' }}%</span>
                  </div>
                  <span class="suggestion-description">{{ suggestion.description }}</span>
                </div>
                <mat-icon class="action-icon">add_circle</mat-icon>
              </button>
            }
            
            @if (aiSuggestions().length > 3) {
              <button class="menu-item show-more" (click)="showAllSuggestions()">
                <mat-icon>more_horiz</mat-icon>
                <span>Show {{ aiSuggestions().length - 3 }} more suggestions</span>
              </button>
            }
          </div>
          
          <mat-divider></mat-divider>
        }

        <!-- Standard Actions -->
        <div class="menu-section">
          <button class="menu-item" (click)="addNode()">
            <mat-icon>add</mat-icon>
            <span>Add Node</span>
          </button>
          
          <button class="menu-item" (click)="pasteNode()" [disabled]="!canPaste()">
            <mat-icon>content_paste</mat-icon>
            <span>Paste</span>
          </button>
        </div>

        <mat-divider></mat-divider>

        <!-- Smart Actions -->
        <div class="menu-section">
          <div class="section-header">
            <mat-icon>auto_awesome</mat-icon>
            <span>Smart Actions</span>
          </div>
          
          <button class="menu-item" (click)="generateWorkflow()">
            <mat-icon>psychology</mat-icon>
            <span>Generate from Description</span>
          </button>
          
          <button class="menu-item" (click)="optimizeLayout()">
            <mat-icon>auto_fix_high</mat-icon>
            <span>Optimize Layout</span>
          </button>
          
          <button class="menu-item" (click)="analyzeWorkflow()">
            <mat-icon>analytics</mat-icon>
            <span>Analyze Workflow</span>
          </button>
        </div>
      </div>
      
      <!-- Backdrop to close menu -->
      <div class="context-menu-backdrop" (click)="closeMenu()"></div>
    }
  `,
  styles: [`
    .smart-context-menu {
      position: fixed;
      z-index: 1000;
      background: var(--surface-color);
      border-radius: 8px;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2);
      border: 1px solid var(--border-color);
      min-width: 280px;
      max-width: 320px;
      overflow: hidden;
      animation: contextMenuShow 0.15s ease-out;
    }

    @keyframes contextMenuShow {
      from {
        opacity: 0;
        transform: scale(0.95) translateY(-8px);
      }
      to {
        opacity: 1;
        transform: scale(1) translateY(0);
      }
    }

    .context-menu-backdrop {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      z-index: 999;
      background: transparent;
    }

    .menu-section {
      padding: 8px 0;
      
      &:first-child {
        padding-top: 8px;
      }
      
      &:last-child {
        padding-bottom: 8px;
      }
    }

    .section-header {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 16px;
      font-size: 12px;
      font-weight: 600;
      color: var(--text-secondary);
      text-transform: uppercase;
      letter-spacing: 0.5px;
      
      mat-icon {
        font-size: 16px;
        width: 16px;
        height: 16px;
        
        &.ai-icon {
          color: #667eea;
        }
      }
    }

    .menu-item {
      width: 100%;
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 16px;
      border: none;
      background: none;
      color: var(--text-primary);
      font-size: 14px;
      cursor: pointer;
      transition: background-color 0.15s ease;
      text-align: left;
      
      &:hover:not(:disabled) {
        background: var(--hover-color);
      }
      
      &:disabled {
        opacity: 0.5;
        cursor: not-allowed;
      }
      
      &.ai-suggestion {
        flex-direction: column;
        align-items: stretch;
        gap: 0;
        padding: 12px 16px;
        border-left: 3px solid #667eea;
        
        &:hover {
          background: rgba(102, 126, 234, 0.05);
          border-left-color: #5a67d8;
        }
      }
      
      &.show-more {
        color: var(--text-secondary);
        font-size: 13px;
        
        &:hover {
          color: var(--text-primary);
        }
      }
      
      mat-icon {
        font-size: 18px;
        width: 18px;
        height: 18px;
        
        &.action-icon {
          margin-left: auto;
          color: var(--text-secondary);
          font-size: 16px;
          width: 16px;
          height: 16px;
        }
      }
    }

    .suggestion-content {
      width: 100%;
    }

    .suggestion-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 4px;
    }

    .suggestion-title {
      font-weight: 500;
      color: var(--text-primary);
      font-size: 14px;
    }

    .suggestion-description {
      font-size: 12px;
      color: var(--text-secondary);
      line-height: 1.4;
    }

    .confidence-badge {
      background: #667eea;
      color: white;
      padding: 2px 6px;
      border-radius: 12px;
      font-size: 10px;
      font-weight: 600;
    }

    mat-divider {
      margin: 4px 0;
      border-color: var(--border-color);
    }

    // Dark theme support
    :host-context(.dark-theme) {
      .smart-context-menu {
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.4);
      }
    }
  `]
})
export class SmartContextMenuComponent {
  private readonly aiAssistant = inject(AIAssistantService);

  // Inputs
  readonly position = input.required<ContextMenuPosition>();
  readonly isVisible = input.required<boolean>();
  readonly targetNodeId = input<string>();

  // Outputs
  readonly close = output<void>();
  readonly nodeAdd = output<{ type: string; position: ContextMenuPosition }>();
  readonly suggestionSelect = output<AISuggestion>();
  readonly actionSelect = output<string>();

  // Local state
  readonly aiSuggestions = signal<AISuggestion[]>([]);

  constructor() {
    // Load AI suggestions when menu becomes visible
    effect(() => {
      const visible = this.isVisible();
      const nodeId = this.targetNodeId();
      
      if (visible && nodeId) {
        this.loadSuggestions();
      }
    }, { allowSignalWrites: true });
  }

  private async loadSuggestions(): Promise<void> {
    try {
      const nodeId = this.targetNodeId();
      const pos = this.position();
      
      if (nodeId) {
        // Get suggestions for connecting to specific node
        const suggestions = await this.aiAssistant.suggestNextNode(nodeId, pos);
        this.aiSuggestions.set(suggestions);
      } else {
        // Get general suggestions for current workflow context
        await this.aiAssistant.analyzeWorkflow();
        const allSuggestions = this.aiAssistant.suggestions();
        this.aiSuggestions.set(allSuggestions.filter(s => s.type === 'next-node'));
      }
    } catch (error) {
      console.error('Failed to load AI suggestions:', error);
      this.aiSuggestions.set([]);
    }
  }

  selectSuggestion(suggestion: AISuggestion): void {
    this.suggestionSelect.emit(suggestion);
    this.close.emit();
  }

  addNode(): void {
    this.nodeAdd.emit({ type: 'manual', position: this.position() });
    this.close.emit();
  }

  pasteNode(): void {
    // TODO: Implement paste functionality
    this.actionSelect.emit('paste');
    this.close.emit();
  }

  canPaste(): boolean {
    // TODO: Check if there's something to paste
    return false;
  }

  generateWorkflow(): void {
    this.actionSelect.emit('generate-workflow');
    this.close.emit();
  }

  optimizeLayout(): void {
    this.actionSelect.emit('optimize-layout');
    this.close.emit();
  }

  analyzeWorkflow(): void {
    this.actionSelect.emit('analyze-workflow');
    this.close.emit();
  }

  showAllSuggestions(): void {
    this.actionSelect.emit('show-all-suggestions');
    this.close.emit();
  }

  closeMenu(): void {
    this.close.emit();
  }
}
