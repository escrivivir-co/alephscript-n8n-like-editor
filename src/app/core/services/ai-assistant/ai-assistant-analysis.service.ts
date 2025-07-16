import { Injectable } from '@angular/core';
import { WorkflowNode } from '../workflow.service';
import { AISuggestion, AIError, AIOptimization } from './ai-assistant.types';

@Injectable({
  providedIn: 'root'
})
export class AIAssistantAnalysisService {

  /**
   * Generate suggestions based on workflow analysis
   */
  async generateSuggestions(nodes: WorkflowNode[]): Promise<AISuggestion[]> {
    const suggestions: AISuggestion[] = [];

    // Suggest common next steps
    if (nodes.length === 1 && nodes[0].type === 'trigger') {
      suggestions.push({
        id: 'add-first-action',
        type: 'next-node',
        title: 'Add first action',
        description: 'Add an action node to process the trigger data',
        confidence: 0.9,
        nodeType: 'http'
      });
    }

    // Check for disconnected nodes
    const disconnectedNodes = this.findDisconnectedNodes(nodes);
    disconnectedNodes.forEach(node => {
      suggestions.push({
        id: `connect-${node.id}`,
        type: 'completion',
        title: 'Connect isolated node',
        description: `Node "${node.name}" is not connected to the workflow`,
        confidence: 0.8,
        targetNodeId: node.id
      });
    });

    // Suggest error handling
    const nodesWithoutErrorHandling = nodes.filter(n => 
      n.type === 'http' && !this.hasErrorHandling(n, nodes)
    );
    
    nodesWithoutErrorHandling.forEach(node => {
      suggestions.push({
        id: `error-handling-${node.id}`,
        type: 'optimization',
        title: 'Add error handling',
        description: `Consider adding error handling after "${node.name}"`,
        confidence: 0.7,
        targetNodeId: node.id
      });
    });

    return suggestions;
  }

  /**
   * Detect potential errors in the workflow
   */
  async detectPotentialErrors(nodes: WorkflowNode[]): Promise<AIError[]> {
    const errors: AIError[] = [];

    nodes.forEach(node => {
      // Check for missing required configurations
      if (node.type === 'http' && !node.parameters['url']) {
        errors.push({
          id: `missing-url-${node.id}`,
          nodeId: node.id,
          severity: 'error',
          message: 'HTTP node is missing URL configuration',
          suggestion: 'Please configure the URL in the node properties'
        });
      }

      // Check for potential infinite loops
      if (this.detectPotentialLoop(node, nodes)) {
        errors.push({
          id: `potential-loop-${node.id}`,
          nodeId: node.id,
          severity: 'warning',
          message: 'Potential infinite loop detected',
          suggestion: 'Add loop exit conditions or limit iterations'
        });
      }
    });

    return errors;
  }

  /**
   * Generate optimization suggestions
   */
  async generateOptimizations(nodes: WorkflowNode[]): Promise<AIOptimization[]> {
    const optimizations: AIOptimization[] = [];

    // Suggest parallel execution opportunities
    const parallelizableNodes = this.findParallelizableNodes(nodes);
    if (parallelizableNodes.length > 1) {
      optimizations.push({
        id: 'parallel-execution',
        type: 'performance',
        description: `${parallelizableNodes.length} nodes could be executed in parallel`,
        impact: 'high',
        effort: 'medium'
      });
    }

    // Suggest caching opportunities
    const cachingCandidates = nodes.filter(n => 
      n.type === 'http' && this.isCachingCandidate(n)
    );
    
    if (cachingCandidates.length > 0) {
      optimizations.push({
        id: 'add-caching',
        type: 'performance',
        description: `${cachingCandidates.length} HTTP requests could benefit from caching`,
        impact: 'medium',
        effort: 'low'
      });
    }

    return optimizations;
  }

  /**
   * Get contextual suggestions based on a specific node
   */
  getContextualSuggestions(fromNode: WorkflowNode, allNodes: WorkflowNode[]): AISuggestion[] {
    const suggestions: AISuggestion[] = [];

    switch (fromNode.type) {
      case 'trigger':
        suggestions.push(
          {
            id: 'add-condition',
            type: 'next-node',
            title: 'Add condition',
            description: 'Filter data based on specific criteria',
            confidence: 0.8,
            nodeType: 'condition'
          },
          {
            id: 'add-http',
            type: 'next-node',
            title: 'Make HTTP request',
            description: 'Send data to an external API',
            confidence: 0.7,
            nodeType: 'http'
          }
        );
        break;

      case 'http':
        suggestions.push(
          {
            id: 'add-transform',
            type: 'next-node',
            title: 'Transform data',
            description: 'Process the HTTP response data',
            confidence: 0.8,
            nodeType: 'transform'
          },
          {
            id: 'add-error-handler',
            type: 'next-node',
            title: 'Handle errors',
            description: 'Add error handling for the HTTP request',
            confidence: 0.6,
            nodeType: 'error-handler'
          }
        );
        break;

      case 'condition':
        suggestions.push(
          {
            id: 'add-true-branch',
            type: 'next-node',
            title: 'True branch action',
            description: 'Action to take when condition is true',
            confidence: 0.9,
            nodeType: 'transform'
          },
          {
            id: 'add-false-branch',
            type: 'next-node',
            title: 'False branch action',
            description: 'Action to take when condition is false',
            confidence: 0.9,
            nodeType: 'email'
          }
        );
        break;
    }

    return suggestions;
  }

  /**
   * Calculate workflow complexity
   */
  calculateComplexity(nodes: WorkflowNode[]): 'low' | 'medium' | 'high' {
    const nodeCount = nodes.length;
    const branchingNodes = nodes.filter(n => n.type === 'condition').length;
    const httpNodes = nodes.filter(n => n.type === 'http').length;
    
    let complexity = nodeCount + (branchingNodes * 2) + httpNodes;
    
    if (complexity <= 5) return 'low';
    if (complexity <= 15) return 'medium';
    return 'high';
  }

  /**
   * Estimate execution time
   */
  estimateExecutionTime(nodes: WorkflowNode[]): number {
    let totalTime = 0;
    
    nodes.forEach(node => {
      switch (node.type) {
        case 'http':
          totalTime += 2000; // 2 seconds for HTTP requests
          break;
        case 'email':
          totalTime += 1000; // 1 second for email
          break;
        case 'transform':
          totalTime += 100; // 100ms for data transformation
          break;
        case 'condition':
          totalTime += 50; // 50ms for condition evaluation
          break;
        default:
          totalTime += 200; // 200ms default
      }
    });
    
    return Math.round(totalTime / 1000); // Return in seconds
  }

  // Helper methods
  private findDisconnectedNodes(nodes: WorkflowNode[]): WorkflowNode[] {
    // This would need access to workflow connections
    // For now, return empty array as this requires workflow service
    return [];
  }

  private hasErrorHandling(node: WorkflowNode, allNodes: WorkflowNode[]): boolean {
    // This would need access to workflow connections
    // For now, return false as this requires workflow service
    return false;
  }

  private detectPotentialLoop(node: WorkflowNode, allNodes: WorkflowNode[]): boolean {
    // This would need access to workflow connections
    // For now, return false as this requires workflow service
    return false;
  }

  private findParallelizableNodes(nodes: WorkflowNode[]): WorkflowNode[] {
    // Find nodes that could be executed in parallel
    // This is a simplified implementation
    return nodes.filter(n => n.type === 'http');
  }

  private isCachingCandidate(node: WorkflowNode): boolean {
    // Check if HTTP node is a good candidate for caching
    const method = node.parameters['method'] || 'GET';
    return method.toUpperCase() === 'GET';
  }
}
