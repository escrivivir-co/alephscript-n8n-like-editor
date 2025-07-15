import { Injectable, signal, computed, effect, PLATFORM_ID, Inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { WorkflowService, Workflow, WorkflowNode } from './workflow.service';

export interface ValidationError {
  id: string;
  type: 'error' | 'warning' | 'info';
  category: 'connection' | 'configuration' | 'logic' | 'performance';
  nodeId?: string;
  message: string;
  description: string;
  suggestion?: string;
  severity: 'critical' | 'high' | 'medium' | 'low';
}

export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
  warnings: ValidationError[];
  infos: ValidationError[];
  totalIssues: number;
}

@Injectable({
  providedIn: 'root'
})
export class ValidationService {
  private _validationResults = signal<ValidationResult>({
    isValid: true,
    errors: [],
    warnings: [],
    infos: [],
    totalIssues: 0
  });

  // Public signals
  validationResults = this._validationResults.asReadonly();
  
  // Computed signals for easy access
  hasErrors = computed(() => this._validationResults().errors.length > 0);
  hasWarnings = computed(() => this._validationResults().warnings.length > 0);
  isWorkflowValid = computed(() => this._validationResults().isValid);
  
  // Node-specific validation results
  nodeValidationMap = computed(() => {
    const map = new Map<string, ValidationError[]>();
    const results = this._validationResults();
    
    [...results.errors, ...results.warnings, ...results.infos].forEach(error => {
      if (error.nodeId) {
        if (!map.has(error.nodeId)) {
          map.set(error.nodeId, []);
        }
        map.get(error.nodeId)!.push(error);
      }
    });
    
    return map;
  });

  constructor(
    private workflowService: WorkflowService,
    @Inject(PLATFORM_ID) private platformId: Object
  ) {
    // Auto-validate when workflow changes (only in browser)
    if (isPlatformBrowser(this.platformId)) {
      effect(() => {
        this.workflowService.currentWorkflow();
        this.validateWorkflow();
      }, { allowSignalWrites: true });
    }
  }

  validateWorkflow(): ValidationResult {
    const workflow = this.workflowService.currentWorkflow();
    const errors: ValidationError[] = [];
    const warnings: ValidationError[] = [];
    const infos: ValidationError[] = [];

    // 1. Check for disconnected nodes
    this.validateConnections(workflow, errors, warnings);
    
    // 2. Check for cycles
    this.validateCycles(workflow, errors);
    
    // 3. Check node configurations
    this.validateNodeConfigurations(workflow, errors, warnings, infos);
    
    // 4. Check workflow structure
    this.validateWorkflowStructure(workflow, warnings, infos);

    const result: ValidationResult = {
      isValid: errors.length === 0,
      errors,
      warnings,
      infos,
      totalIssues: errors.length + warnings.length + infos.length
    };

    this._validationResults.set(result);
    return result;
  }

  private validateConnections(workflow: Workflow, errors: ValidationError[], warnings: ValidationError[]): void {
    const connectedNodeIds = new Set<string>();
    
    // Collect all connected nodes
    workflow.connections.forEach(conn => {
      connectedNodeIds.add(conn.source);
      connectedNodeIds.add(conn.target);
    });

    // Find disconnected nodes
    workflow.nodes.forEach(node => {
      if (!connectedNodeIds.has(node.id) && node.type !== 'start') {
        warnings.push({
          id: `disconnected-${node.id}`,
          type: 'warning',
          category: 'connection',
          nodeId: node.id,
          message: 'Disconnected node',
          description: `Node "${node.name}" is not connected to any other nodes`,
          suggestion: 'Connect this node to integrate it into your workflow',
          severity: 'medium'
        });
      }
    });

    // Check for nodes without inputs (except start nodes)
    workflow.nodes.forEach(node => {
      if (node.type !== 'start') {
        const hasInput = workflow.connections.some(conn => conn.target === node.id);
        if (!hasInput) {
          errors.push({
            id: `no-input-${node.id}`,
            type: 'error',
            category: 'connection',
            nodeId: node.id,
            message: 'Node has no input',
            description: `Node "${node.name}" needs an input connection to receive data`,
            suggestion: 'Connect an output from another node to this node\'s input',
            severity: 'high'
          });
        }
      }
    });

    // Check for start nodes without outputs
    workflow.nodes.forEach(node => {
      if (node.type === 'start') {
        const hasOutput = workflow.connections.some(conn => conn.source === node.id);
        if (!hasOutput) {
          warnings.push({
            id: `start-no-output-${node.id}`,
            type: 'warning',
            category: 'connection',
            nodeId: node.id,
            message: 'Start node has no output',
            description: `Start node "${node.name}" should connect to other nodes to begin the workflow`,
            suggestion: 'Connect this start node to the next step in your workflow',
            severity: 'medium'
          });
        }
      }
    });
  }

  private validateCycles(workflow: Workflow, errors: ValidationError[]): void {
    const visited = new Set<string>();
    const recursionStack = new Set<string>();

    const hasCycle = (nodeId: string, path: string[]): boolean => {
      if (recursionStack.has(nodeId)) {
        // Found a cycle
        const cycleStart = path.indexOf(nodeId);
        const cyclePath = path.slice(cycleStart);
        
        errors.push({
          id: `cycle-${nodeId}`,
          type: 'error',
          category: 'logic',
          nodeId: nodeId,
          message: 'Infinite loop detected',
          description: `Cycle detected in workflow: ${cyclePath.map(id => {
            const node = workflow.nodes.find(n => n.id === id);
            return node?.name || id;
          }).join(' → ')}`,
          suggestion: 'Remove one of the connections to break the cycle',
          severity: 'critical'
        });
        
        return true;
      }

      if (visited.has(nodeId)) {
        return false;
      }

      visited.add(nodeId);
      recursionStack.add(nodeId);

      // Check all outgoing connections
      const outgoingConnections = workflow.connections.filter(conn => conn.source === nodeId);
      for (const conn of outgoingConnections) {
        if (hasCycle(conn.target, [...path, nodeId])) {
          return true;
        }
      }

      recursionStack.delete(nodeId);
      return false;
    };

    // Check for cycles starting from each node
    workflow.nodes.forEach(node => {
      if (!visited.has(node.id)) {
        hasCycle(node.id, []);
      }
    });
  }

  private validateNodeConfigurations(
    workflow: Workflow, 
    errors: ValidationError[], 
    warnings: ValidationError[], 
    infos: ValidationError[]
  ): void {
    workflow.nodes.forEach(node => {
      switch (node.type) {
        case 'code':
          this.validateCodeNode(node, errors, warnings);
          break;
        case 'if':
          this.validateIfNode(node, warnings);
          break;
        case 'email':
          this.validateEmailNode(node, errors, warnings);
          break;
        default:
          // Generic validation for all nodes
          this.validateGenericNode(node, infos);
      }
    });
  }

  private validateCodeNode(node: WorkflowNode, errors: ValidationError[], warnings: ValidationError[]): void {
    const codeParam = node.parameters?.['code'];
    
    if (!codeParam || !codeParam.trim()) {
      errors.push({
        id: `code-empty-${node.id}`,
        type: 'error',
        category: 'configuration',
        nodeId: node.id,
        message: 'Code node is empty',
        description: `Code node "${node.name}" has no code to execute`,
        suggestion: 'Add JavaScript or Python code to this node',
        severity: 'high'
      });
    } else {
      // Check for common code issues
      if (codeParam.includes('console.log') || codeParam.includes('print(')) {
        warnings.push({
          id: `code-debug-${node.id}`,
          type: 'warning',
          category: 'performance',
          nodeId: node.id,
          message: 'Debug statements found',
          description: `Code node "${node.name}" contains debug statements`,
          suggestion: 'Remove console.log or print statements for production',
          severity: 'low'
        });
      }
    }
  }

  private validateIfNode(node: WorkflowNode, warnings: ValidationError[]): void {
    const condition = node.parameters?.['condition'];
    
    if (!condition || !condition.trim()) {
      warnings.push({
        id: `if-no-condition-${node.id}`,
        type: 'warning',
        category: 'configuration',
        nodeId: node.id,
        message: 'If node has no condition',
        description: `If node "${node.name}" needs a condition to evaluate`,
        suggestion: 'Add a condition expression to determine the flow path',
        severity: 'medium'
      });
    }
  }

  private validateEmailNode(node: WorkflowNode, errors: ValidationError[], warnings: ValidationError[]): void {
    const email = node.parameters?.['email'];
    const subject = node.parameters?.['subject'];
    
    if (!email || !this.isValidEmail(email)) {
      errors.push({
        id: `email-invalid-${node.id}`,
        type: 'error',
        category: 'configuration',
        nodeId: node.id,
        message: 'Invalid email address',
        description: `Email node "${node.name}" has an invalid email address`,
        suggestion: 'Enter a valid email address',
        severity: 'high'
      });
    }
    
    if (!subject || !subject.trim()) {
      warnings.push({
        id: `email-no-subject-${node.id}`,
        type: 'warning',
        category: 'configuration',
        nodeId: node.id,
        message: 'Email has no subject',
        description: `Email node "${node.name}" should have a subject`,
        suggestion: 'Add a subject line to your email',
        severity: 'low'
      });
    }
  }

  private validateGenericNode(node: WorkflowNode, infos: ValidationError[]): void {
    if (!node.name || node.name.trim() === '' || node.name.includes('Node')) {
      infos.push({
        id: `name-generic-${node.id}`,
        type: 'info',
        category: 'configuration',
        nodeId: node.id,
        message: 'Generic node name',
        description: `Consider giving "${node.name}" a more descriptive name`,
        suggestion: 'Rename this node to describe what it does',
        severity: 'low'
      });
    }
  }

  private validateWorkflowStructure(workflow: Workflow, warnings: ValidationError[], infos: ValidationError[]): void {
    // Check if workflow has start node
    const startNodes = workflow.nodes.filter(node => node.type === 'start');
    
    if (startNodes.length === 0) {
      warnings.push({
        id: 'no-start-node',
        type: 'warning',
        category: 'logic',
        message: 'No start node',
        description: 'Workflow should have at least one start node to begin execution',
        suggestion: 'Add a start node to define the workflow entry point',
        severity: 'medium'
      });
    } else if (startNodes.length > 1) {
      infos.push({
        id: 'multiple-start-nodes',
        type: 'info',
        category: 'logic',
        message: 'Multiple start nodes',
        description: 'Workflow has multiple start nodes - execution will begin from all of them',
        suggestion: 'Consider if multiple start points are intended',
        severity: 'low'
      });
    }

    // Check workflow complexity
    if (workflow.nodes.length > 20) {
      infos.push({
        id: 'complex-workflow',
        type: 'info',
        category: 'performance',
        message: 'Complex workflow',
        description: 'This workflow has many nodes and might be complex to maintain',
        suggestion: 'Consider breaking it into smaller sub-workflows',
        severity: 'low'
      });
    }
  }

  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  // Public methods for manual validation
  validateNode(nodeId: string): ValidationError[] {
    const nodeErrors = this.nodeValidationMap().get(nodeId) || [];
    return nodeErrors;
  }

  clearValidation(): void {
    this._validationResults.set({
      isValid: true,
      errors: [],
      warnings: [],
      infos: [],
      totalIssues: 0
    });
  }

  getValidationSummary(): string {
    const results = this._validationResults();
    if (results.isValid && results.totalIssues === 0) {
      return 'Workflow is valid ✓';
    }
    
    const parts: string[] = [];
    if (results.errors.length > 0) {
      parts.push(`${results.errors.length} error${results.errors.length > 1 ? 's' : ''}`);
    }
    if (results.warnings.length > 0) {
      parts.push(`${results.warnings.length} warning${results.warnings.length > 1 ? 's' : ''}`);
    }
    if (results.infos.length > 0) {
      parts.push(`${results.infos.length} suggestion${results.infos.length > 1 ? 's' : ''}`);
    }
    
    return parts.join(', ');
  }
}
