import { Component, ChangeDetectionStrategy, signal, computed, inject, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatBadgeModule } from '@angular/material/badge';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatChipsModule } from '@angular/material/chips';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { FormsModule } from '@angular/forms';
import { AIAssistantService, AISuggestion, AIAnalysis } from '../../core/services/ai-assistant.service';
import { WorkflowService } from '../../core/services/workflow.service';

@Component({
  selector: 'app-ai-assistant',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatBadgeModule,
    MatProgressSpinnerModule,
    MatExpansionModule,
    MatChipsModule,
    MatTooltipModule,
    MatFormFieldModule,
    MatInputModule,
    FormsModule
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="ai-assistant-panel">
      <!-- Header -->
      <div class="ai-header">
        <div class="ai-title">
          <mat-icon class="ai-icon">smart_toy</mat-icon>
          <h3>AI Assistant</h3>
          @if (criticalSuggestions().length > 0) {
            <mat-icon class="warning-icon" matTooltip="Critical suggestions available">
              warning
            </mat-icon>
          }
        </div>
        
        <div class="ai-actions">
          <button mat-icon-button 
                  (click)="analyzeWorkflow()" 
                  [disabled]="isAnalyzing()"
                  matTooltip="Analyze workflow">
            @if (isAnalyzing()) {
              <mat-spinner diameter="20"></mat-spinner>
            } @else {
              <mat-icon>psychology</mat-icon>
            }
          </button>
          
          <button mat-icon-button 
                  (click)="toggleExpanded()"
                  [class.expanded]="isExpanded()">
            <mat-icon>{{ isExpanded() ? 'expand_less' : 'expand_more' }}</mat-icon>
          </button>
        </div>
      </div>

      @if (isExpanded()) {
        <div class="ai-content">
          
          <!-- Natural Language Input -->
          <div class="ai-section">
            <h4>
              <mat-icon>chat</mat-icon>
              Create from Description
            </h4>
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Describe your workflow...</mat-label>
              <textarea matInput 
                       [(ngModel)]="naturalLanguageInput"
                       placeholder="e.g., 'Send an email when a new customer signs up'"
                       rows="2">
              </textarea>
            </mat-form-field>
            <button mat-raised-button 
                    color="primary"
                    (click)="generateFromDescription()"
                    [disabled]="!naturalLanguageInput().trim() || isGenerating()">
              @if (isGenerating()) {
                <mat-spinner diameter="16"></mat-spinner>
                Generating...
              } @else {
                <mat-icon>auto_awesome</mat-icon>
                Generate Workflow
              }
            </button>
          </div>

          <!-- Critical Suggestions -->
          @if (criticalSuggestions().length > 0) {
            <div class="ai-section critical">
              <h4>
                <mat-icon class="warning">priority_high</mat-icon>
                Critical Issues
              </h4>
              @for (suggestion of criticalSuggestions(); track suggestion.id) {
                <mat-card class="suggestion-card critical">
                  <div class="suggestion-header">
                    <div class="suggestion-info">
                      <span class="suggestion-title">{{ suggestion.title }}</span>
                      <span class="confidence-badge">{{ (suggestion.confidence * 100) | number:'1.0-0' }}%</span>
                    </div>
                    <button mat-icon-button 
                            (click)="applySuggestion(suggestion)"
                            color="warn"
                            matTooltip="Apply suggestion">
                      <mat-icon>auto_fix_high</mat-icon>
                    </button>
                  </div>
                  <p class="suggestion-description">{{ suggestion.description }}</p>
                </mat-card>
              }
            </div>
          }

          <!-- Smart Suggestions -->
          @if (nodeSuggestions().length > 0) {
            <div class="ai-section">
              <h4>
                <mat-icon>lightbulb</mat-icon>
                Smart Suggestions
              </h4>
              @for (suggestion of nodeSuggestions(); track suggestion.id) {
                <mat-card class="suggestion-card" 
                         [class.high-confidence]="suggestion.confidence > 0.7">
                  <div class="suggestion-header">
                    <div class="suggestion-info">
                      <span class="suggestion-title">{{ suggestion.title }}</span>
                      <mat-chip-set>
                        <mat-chip [color]="getConfidenceColor(suggestion.confidence)">
                          {{ (suggestion.confidence * 100) | number:'1.0-0' }}% confident
                        </mat-chip>
                      </mat-chip-set>
                    </div>
                    <button mat-icon-button 
                            (click)="applySuggestion(suggestion)"
                            color="primary"
                            matTooltip="Apply suggestion">
                      <mat-icon>add_circle</mat-icon>
                    </button>
                  </div>
                  <p class="suggestion-description">{{ suggestion.description }}</p>
                  @if (suggestion.preview) {
                    <div class="suggestion-preview">
                      <code>{{ suggestion.preview }}</code>
                    </div>
                  }
                </mat-card>
              }
            </div>
          }

          <!-- Workflow Analysis -->
          @if (currentAnalysis()) {
            <div class="ai-section">
              <h4>
                <mat-icon>analytics</mat-icon>
                Workflow Analysis
              </h4>
              <div class="analysis-summary">
                <div class="analysis-item">
                  <span class="label">Complexity:</span>
                  <mat-chip [color]="getComplexityColor(currentAnalysis()!.complexity)">
                    {{ currentAnalysis()!.complexity | uppercase }}
                  </mat-chip>
                </div>
                <div class="analysis-item">
                  <span class="label">Est. Time:</span>
                  <span class="value">{{ currentAnalysis()!.estimatedExecutionTime }}s</span>
                </div>
                <div class="analysis-item">
                  <span class="label">Issues:</span>
                  <span class="value" [class.has-issues]="currentAnalysis()!.errors.length > 0">
                    {{ currentAnalysis()!.errors.length }}
                  </span>
                </div>
              </div>

              <!-- Errors -->
              @if (currentAnalysis()!.errors.length > 0) {
                <mat-expansion-panel class="errors-panel">
                  <mat-expansion-panel-header>
                    <mat-panel-title>
                      <mat-icon class="error">error</mat-icon>
                      Potential Issues ({{ currentAnalysis()!.errors.length }})
                    </mat-panel-title>
                  </mat-expansion-panel-header>
                  
                  @for (error of currentAnalysis()!.errors; track error.id) {
                    <div class="error-item" [class]="error.severity">
                      <div class="error-header">
                        <mat-icon>{{ getErrorIcon(error.severity) }}</mat-icon>
                        <span class="error-message">{{ error.message }}</span>
                      </div>
                      @if (error.suggestion) {
                        <p class="error-suggestion">{{ error.suggestion }}</p>
                      }
                      @if (error.autoFix) {
                        <button mat-stroked-button 
                                color="accent"
                                (click)="error.autoFix!()">
                          <mat-icon>build</mat-icon>
                          Auto Fix
                        </button>
                      }
                    </div>
                  }
                </mat-expansion-panel>
              }

              <!-- Optimizations -->
              @if (currentAnalysis()!.optimizations.length > 0) {
                <mat-expansion-panel class="optimizations-panel">
                  <mat-expansion-panel-header>
                    <mat-panel-title>
                      <mat-icon class="optimization">tune</mat-icon>
                      Optimizations ({{ currentAnalysis()!.optimizations.length }})
                    </mat-panel-title>
                  </mat-expansion-panel-header>
                  
                  @for (optimization of currentAnalysis()!.optimizations; track optimization.id) {
                    <div class="optimization-item">
                      <div class="optimization-header">
                        <div class="optimization-info">
                          <span class="optimization-title">{{ optimization.description }}</span>
                          <div class="optimization-metrics">
                            <mat-chip size="small" color="primary">{{ optimization.impact }} impact</mat-chip>
                            <mat-chip size="small">{{ optimization.effort }} effort</mat-chip>
                          </div>
                        </div>
                        @if (optimization.apply) {
                          <button mat-raised-button 
                                  color="primary"
                                  size="small"
                                  (click)="optimization.apply!()">
                            Apply
                          </button>
                        }
                      </div>
                    </div>
                  }
                </mat-expansion-panel>
              }
            </div>
          }

          <!-- Quick Actions -->
          <div class="ai-section">
            <h4>
              <mat-icon>flash_on</mat-icon>
              Quick Actions
            </h4>
            <div class="quick-actions">
              <button mat-stroked-button (click)="optimizeLayout()">
                <mat-icon>auto_awesome</mat-icon>
                Optimize Layout
              </button>
              <button mat-stroked-button (click)="addErrorHandling()">
                <mat-icon>security</mat-icon>
                Add Error Handling
              </button>
              <button mat-stroked-button (click)="suggestIntegrations()">
                <mat-icon>extension</mat-icon>
                Suggest Integrations
              </button>
            </div>
          </div>

        </div>
      }
    </div>
  `,
  styles: [`
    .ai-assistant-panel {
      width: 100%;
      background: var(--surface-color);
      border-radius: 8px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
      overflow: hidden;
    }

    .ai-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 16px;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
    }

    .ai-title {
      display: flex;
      align-items: center;
      gap: 8px;
      
      h3 {
        margin: 0;
        font-weight: 500;
      }
    }

    .ai-icon {
      background: rgba(255,255,255,0.2);
      border-radius: 50%;
      padding: 4px;
    }

    .warning-icon {
      color: #ffeb3b;
      animation: pulse 2s infinite;
    }

    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.5; }
    }

    .ai-actions {
      display: flex;
      gap: 8px;
      
      button {
        color: white;
        
        &:hover {
          background: rgba(255,255,255,0.1);
        }
      }
    }

    .ai-content {
      padding: 16px;
      max-height: 600px;
      overflow-y: auto;
    }

    .ai-section {
      margin-bottom: 24px;
      
      &.critical {
        border-left: 4px solid #f44336;
        padding-left: 12px;
        background: rgba(244, 67, 54, 0.05);
        border-radius: 4px;
      }
      
      h4 {
        display: flex;
        align-items: center;
        gap: 8px;
        margin: 0 0 12px 0;
        color: var(--text-primary);
        font-size: 14px;
        font-weight: 500;
        
        mat-icon {
          font-size: 18px;
          width: 18px;
          height: 18px;
          
          &.warning {
            color: #ff9800;
          }
          
          &.error {
            color: #f44336;
          }
          
          &.optimization {
            color: #2196f3;
          }
        }
      }
    }

    .full-width {
      width: 100%;
      margin-bottom: 12px;
    }

    .suggestion-card {
      margin-bottom: 12px;
      padding: 12px;
      
      &.critical {
        border-left: 4px solid #f44336;
        background: rgba(244, 67, 54, 0.05);
      }
      
      &.high-confidence {
        border-left: 4px solid #4caf50;
      }
    }

    .suggestion-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 8px;
    }

    .suggestion-info {
      flex: 1;
    }

    .suggestion-title {
      font-weight: 500;
      color: var(--text-primary);
      display: block;
      margin-bottom: 4px;
    }

    .suggestion-description {
      margin: 0;
      color: var(--text-secondary);
      font-size: 13px;
    }

    .suggestion-preview {
      margin-top: 8px;
      padding: 8px;
      background: var(--background-secondary);
      border-radius: 4px;
      
      code {
        font-size: 12px;
        color: var(--text-primary);
      }
    }

    .confidence-badge {
      background: #2196f3;
      color: white;
      padding: 2px 6px;
      border-radius: 12px;
      font-size: 11px;
      font-weight: 500;
    }

    .analysis-summary {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
      gap: 12px;
      margin-bottom: 16px;
    }

    .analysis-item {
      display: flex;
      flex-direction: column;
      gap: 4px;
      
      .label {
        font-size: 12px;
        color: var(--text-secondary);
        font-weight: 500;
      }
      
      .value {
        font-size: 14px;
        font-weight: 500;
        color: var(--text-primary);
        
        &.has-issues {
          color: #f44336;
        }
      }
    }

    .errors-panel, .optimizations-panel {
      margin: 12px 0;
      
      .mat-expansion-panel-header {
        padding: 0 16px;
      }
    }

    .error-item {
      padding: 12px 0;
      border-bottom: 1px solid var(--border-color);
      
      &:last-child {
        border-bottom: none;
      }
      
      &.error {
        border-left: 3px solid #f44336;
        padding-left: 12px;
      }
      
      &.warning {
        border-left: 3px solid #ff9800;
        padding-left: 12px;
      }
      
      &.critical {
        border-left: 3px solid #d32f2f;
        padding-left: 12px;
        background: rgba(211, 47, 47, 0.05);
      }
    }

    .error-header {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 4px;
    }

    .error-message {
      font-weight: 500;
      color: var(--text-primary);
    }

    .error-suggestion {
      margin: 8px 0;
      color: var(--text-secondary);
      font-size: 13px;
    }

    .optimization-item {
      padding: 12px 0;
      border-bottom: 1px solid var(--border-color);
      
      &:last-child {
        border-bottom: none;
      }
    }

    .optimization-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .optimization-info {
      flex: 1;
    }

    .optimization-title {
      font-weight: 500;
      color: var(--text-primary);
      display: block;
      margin-bottom: 8px;
    }

    .optimization-metrics {
      display: flex;
      gap: 6px;
    }

    .quick-actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      
      button {
        font-size: 12px;
        
        mat-icon {
          font-size: 16px;
          width: 16px;
          height: 16px;
          margin-right: 4px;
        }
      }
    }

    // Dark theme support
    :host-context(.dark-theme) {
      .ai-assistant-panel {
        background: var(--surface-color);
        border: 1px solid var(--border-color);
      }
      
      .suggestion-card {
        background: var(--background-secondary);
      }
    }
  `]
})
export class AIAssistantComponent {
  private readonly aiAssistant = inject(AIAssistantService);
  private readonly workflowService = inject(WorkflowService);

  // Component state
  readonly isExpanded = signal(true);
  readonly naturalLanguageInput = signal('');

  // AI Assistant state
  readonly isAnalyzing = this.aiAssistant.isAnalyzing;
  readonly isGenerating = this.aiAssistant.isGenerating;
  readonly currentAnalysis = this.aiAssistant.currentAnalysis;
  readonly suggestions = this.aiAssistant.suggestions;
  readonly criticalSuggestions = this.aiAssistant.criticalSuggestions;
  readonly nodeSuggestions = this.aiAssistant.nodeSuggestions;

  // Auto-analyze when workflow changes
  constructor() {
    effect(() => {
      const workflow = this.workflowService.currentWorkflow();
      if (workflow && workflow.nodes.length > 0) {
        // Debounce analysis
        setTimeout(() => this.analyzeWorkflow(), 1000);
      }
    }, { allowSignalWrites: true });
  }

  async analyzeWorkflow(): Promise<void> {
    try {
      await this.aiAssistant.analyzeWorkflow();
    } catch (error) {
      console.error('Analysis failed:', error);
    }
  }

  async generateFromDescription(): Promise<void> {
    const description = this.naturalLanguageInput();
    if (!description.trim()) return;

    try {
      const generation = await this.aiAssistant.generateFromDescription(description);
      
      // Apply the generated workflow
      if (generation.nodes.length > 0) {
        // Clear current workflow or create new one
        await this.workflowService.createNewWorkflow();
        
        // Add generated nodes
        for (const node of generation.nodes) {
          this.workflowService.addNode(node.type || 'basic', node.position || { x: 100, y: 100 });
        }
        
        // Add connections
        for (const connection of generation.connections) {
          this.workflowService.addConnection(connection.source, connection.target);
        }
        
        this.naturalLanguageInput.set('');
      }
    } catch (error) {
      console.error('Generation failed:', error);
    }
  }

  async applySuggestion(suggestion: AISuggestion): Promise<void> {
    try {
      await this.aiAssistant.applySuggestion(suggestion);
      // Re-analyze after applying suggestion
      setTimeout(() => this.analyzeWorkflow(), 500);
    } catch (error) {
      console.error('Failed to apply suggestion:', error);
    }
  }

  toggleExpanded(): void {
    this.isExpanded.update(expanded => !expanded);
  }

  getConfidenceColor(confidence: number): 'primary' | 'accent' | 'warn' {
    if (confidence >= 0.8) return 'primary';
    if (confidence >= 0.6) return 'accent';
    return 'warn';
  }

  getComplexityColor(complexity: string): 'primary' | 'accent' | 'warn' {
    switch (complexity) {
      case 'low': return 'primary';
      case 'medium': return 'accent';
      case 'high': return 'warn';
      default: return 'primary';
    }
  }

  getErrorIcon(severity: string): string {
    switch (severity) {
      case 'critical': return 'report';
      case 'error': return 'error';
      case 'warning': return 'warning';
      default: return 'info';
    }
  }

  // Quick action methods
  async optimizeLayout(): Promise<void> {
    // Implement auto-layout optimization
    console.log('Optimizing layout...');
  }

  async addErrorHandling(): Promise<void> {
    // Add error handling nodes automatically
    console.log('Adding error handling...');
  }

  async suggestIntegrations(): Promise<void> {
    // Suggest relevant integrations based on workflow
    console.log('Suggesting integrations...');
  }
}
