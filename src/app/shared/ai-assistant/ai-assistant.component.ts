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
import { MatDialog } from '@angular/material/dialog';
import { FormsModule } from '@angular/forms';
import { AIAssistantService } from '../../core/services/ai-assistant.service';
import { AISuggestion, AIAnalysis } from '../../core/services/ai-assistant/ai-assistant.types';
import { WorkflowService, WorkflowNode } from '../../core/services/workflow.service';
import { AIProviderConfigComponent } from '../ai-provider-config/ai-provider-config.component';
import { AIAssistantConfigComponent } from '../ai-assistant-config/ai-assistant-config.component';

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
                  (click)="openAIConfig()" 
                  matTooltip="Configure AI Provider">
            <mat-icon>settings</mat-icon>
          </button>
          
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
                <ng-container>
                  <mat-spinner diameter="16"></mat-spinner>
                  Generating...
                </ng-container>
              } @else {
                <ng-container>
                  <mat-icon>auto_awesome</mat-icon>
                  Generate Workflow
                </ng-container>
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
  styleUrl: './ai-assistant.component.scss'
})
export class AIAssistantComponent {
  private readonly aiAssistant = inject(AIAssistantService);
  private readonly workflowService = inject(WorkflowService);
  private readonly dialog = inject(MatDialog);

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

  openAIConfig(): void {
    this.dialog.open(AIAssistantConfigComponent, {
      width: '900px',
      maxWidth: '95vw',
      maxHeight: '90vh',
      disableClose: false
    });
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
    try {
      const workflow = this.workflowService.currentWorkflow();
      if (!workflow || workflow.nodes.length === 0) return;

      // Auto-layout algorithm: arrange nodes in a logical flow
      const sortedNodes = this.topologicalSort(workflow.nodes);
      const SPACING_X = 250;
      const SPACING_Y = 150;
      const START_X = 100;
      const START_Y = 100;

      let currentX = START_X;
      let currentY = START_Y;
      let maxNodesPerRow = Math.ceil(Math.sqrt(sortedNodes.length));
      let currentRow = 0;

      sortedNodes.forEach((node, index) => {
        if (index > 0 && index % maxNodesPerRow === 0) {
          currentRow++;
          currentX = START_X;
          currentY = START_Y + (currentRow * SPACING_Y);
        }

        // Update node position
        this.workflowService.updateNode(node.id, {
          position: {
            x: currentX,
            y: currentY
          }
        });

        currentX += SPACING_X;
      });

      console.log('Layout optimized: nodes arranged in logical flow');
    } catch (error) {
      console.error('Failed to optimize layout:', error);
    }
  }

  async addErrorHandling(): Promise<void> {
    try {
      const workflow = this.workflowService.currentWorkflow();
      if (!workflow) return;

      // Find critical nodes that need error handling
      const criticalNodes = workflow.nodes.filter(node => 
        node.type === 'http' || node.type === 'email' || node.type === 'ai-node'
      );

      for (const node of criticalNodes) {
        // Check if error handling already exists
        const hasErrorHandling = workflow.nodes.some(n => 
          n.name?.toLowerCase().includes('error') && 
          this.isConnectedTo(n.id, node.id)
        );

        if (!hasErrorHandling) {
          // Add error handling node
          const errorNode = this.workflowService.addNode('conditional', {
            x: node.position.x + 150,
            y: node.position.y + 100
          });

          // Configure error handling
          this.workflowService.updateNode(errorNode.id, {
            name: `${node.name} Error Handler`,
            parameters: {
              condition: 'error',
              type: 'error-handling'
            }
          });

          console.log(`Added error handling for ${node.name}`);
        }
      }
    } catch (error) {
      console.error('Failed to add error handling:', error);
    }
  }

  async suggestIntegrations(): Promise<void> {
    try {
      const workflow = this.workflowService.currentWorkflow();
      if (!workflow) return;

      // Analyze workflow to suggest relevant integrations
      const hasHttp = workflow.nodes.some(n => n.type === 'http');
      const hasEmail = workflow.nodes.some(n => n.type === 'email');
      const hasTransform = workflow.nodes.some(n => n.type === 'transform');

      const suggestions: string[] = [];

      if (hasHttp && !hasTransform) {
        suggestions.push('Consider adding data transformation nodes to process API responses');
      }

      if (!hasEmail && workflow.nodes.length > 2) {
        suggestions.push('Add email notifications for workflow completion or errors');
      }

      if (!workflow.nodes.some(n => n.type === 'webhook')) {
        suggestions.push('Consider adding a webhook trigger for real-time events');
      }

      if (!workflow.nodes.some(n => n.type === 'scheduler')) {
        suggestions.push('Add a scheduler for automated execution');
      }

      // Display suggestions (in a real app, this could be a modal or toast)
      console.log('Integration suggestions:', suggestions);
      
      // Force re-analysis to show suggestions in the UI
      await this.analyzeWorkflow();
    } catch (error) {
      console.error('Failed to suggest integrations:', error);
    }
  }

  // Helper methods for quick actions
  private topologicalSort(nodes: WorkflowNode[]): WorkflowNode[] {
    const connections = this.workflowService.workflowConnections();
    const visited = new Set<string>();
    const result: WorkflowNode[] = [];
    
    const visit = (nodeId: string) => {
      if (visited.has(nodeId)) return;
      visited.add(nodeId);
      
      // Visit all dependencies first
      const dependencies = connections
        .filter(c => c.target === nodeId)
        .map(c => c.source);
      
      dependencies.forEach(depId => visit(depId));
      
      const node = nodes.find(n => n.id === nodeId);
      if (node) result.push(node);
    };

    // Start with trigger nodes
    const triggerNodes = nodes.filter(n => n.type === 'trigger');
    triggerNodes.forEach(node => visit(node.id));
    
    // Visit remaining nodes
    nodes.forEach(node => visit(node.id));
    
    return result;
  }

  private isConnectedTo(fromNodeId: string, toNodeId: string): boolean {
    const connections = this.workflowService.workflowConnections();
    return connections.some(c => 
      (c.source === fromNodeId && c.target === toNodeId) ||
      (c.source === toNodeId && c.target === fromNodeId)
    );
  }
}
