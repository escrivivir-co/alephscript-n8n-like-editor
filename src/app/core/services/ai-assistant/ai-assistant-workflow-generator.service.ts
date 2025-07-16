import { Injectable } from '@angular/core';
import { WorkflowNode } from '../workflow.service';
import { AIWorkflowGeneration, NodeConnection } from './ai-assistant.types';

@Injectable({
  providedIn: 'root'
})
export class AIAssistantWorkflowGeneratorService {

  /**
   * Parse description and generate workflow using pattern matching
   */
  async parseDescriptionToWorkflow(description: string): Promise<AIWorkflowGeneration> {
    const lowerDesc = description.toLowerCase();
    
    // Simple pattern matching (could be enhanced with real NLP)
    const nodes: Partial<WorkflowNode>[] = [];
    const connections: NodeConnection[] = [];
    
    // Start with trigger
    nodes.push({
      id: 'trigger-1',
      name: 'Trigger',
      type: 'trigger',
      position: { x: 100, y: 100 }
    });

    // Detect common patterns
    if (lowerDesc.includes('email') || lowerDesc.includes('mail')) {
      nodes.push({
        id: 'email-1',
        name: 'Email',
        type: 'email',
        position: { x: 300, y: 100 }
      });
      connections.push({
        source: 'trigger-1',
        target: 'email-1'
      });
    }

    if (lowerDesc.includes('http') || lowerDesc.includes('api') || lowerDesc.includes('request')) {
      const httpNode = {
        id: 'http-1',
        name: 'HTTP Request',
        type: 'http',
        position: { x: nodes.length > 1 ? 500 : 300, y: 100 }
      };
      nodes.push(httpNode);
      
      const lastNode = nodes[nodes.length - 2];
      if (lastNode) {
        connections.push({
          source: lastNode.id!,
          target: httpNode.id!
        });
      }
    }

    if (lowerDesc.includes('transform') || lowerDesc.includes('process') || lowerDesc.includes('convert')) {
      const transformNode = {
        id: 'transform-1',
        name: 'Transform Data',
        type: 'transform',
        position: { x: nodes.length * 200 + 100, y: 100 }
      };
      nodes.push(transformNode);
      
      const lastNode = nodes[nodes.length - 2];
      if (lastNode) {
        connections.push({
          source: lastNode.id!,
          target: transformNode.id!
        });
      }
    }

    if (lowerDesc.includes('condition') || lowerDesc.includes('if') || lowerDesc.includes('check')) {
      const conditionNode = {
        id: 'condition-1',
        name: 'Condition',
        type: 'condition',
        position: { x: nodes.length * 200 + 100, y: 100 }
      };
      nodes.push(conditionNode);
      
      const lastNode = nodes[nodes.length - 2];
      if (lastNode) {
        connections.push({
          source: lastNode.id!,
          target: conditionNode.id!
        });
      }
    }

    if (lowerDesc.includes('delay') || lowerDesc.includes('wait') || lowerDesc.includes('pause')) {
      const delayNode = {
        id: 'delay-1',
        name: 'Delay',
        type: 'delay',
        position: { x: nodes.length * 200 + 100, y: 100 }
      };
      nodes.push(delayNode);
      
      const lastNode = nodes[nodes.length - 2];
      if (lastNode) {
        connections.push({
          source: lastNode.id!,
          target: delayNode.id!
        });
      }
    }

    if (lowerDesc.includes('webhook') || lowerDesc.includes('callback')) {
      const webhookNode = {
        id: 'webhook-1',
        name: 'Webhook',
        type: 'webhook',
        position: { x: nodes.length * 200 + 100, y: 100 }
      };
      nodes.push(webhookNode);
      
      const lastNode = nodes[nodes.length - 2];
      if (lastNode) {
        connections.push({
          source: lastNode.id!,
          target: webhookNode.id!
        });
      }
    }

    return {
      description,
      nodes,
      connections,
      confidence: 0.6 // Base confidence for pattern matching
    };
  }

  /**
   * Generate workflow templates based on common use cases
   */
  generateTemplate(templateType: string): AIWorkflowGeneration {
    switch (templateType) {
      case 'api-to-email':
        return this.createApiToEmailTemplate();
      case 'webhook-processor':
        return this.createWebhookProcessorTemplate();
      case 'data-transformation':
        return this.createDataTransformationTemplate();
      case 'notification-system':
        return this.createNotificationSystemTemplate();
      default:
        return this.createBasicTemplate();
    }
  }

  private createApiToEmailTemplate(): AIWorkflowGeneration {
    return {
      description: 'Fetch data from API and send email notification',
      nodes: [
        {
          id: 'trigger-1',
          name: 'Schedule Trigger',
          type: 'trigger',
          position: { x: 100, y: 100 }
        },
        {
          id: 'http-1',
          name: 'Fetch Data',
          type: 'http',
          position: { x: 300, y: 100 }
        },
        {
          id: 'condition-1',
          name: 'Check Response',
          type: 'condition',
          position: { x: 500, y: 100 }
        },
        {
          id: 'transform-1',
          name: 'Format Data',
          type: 'transform',
          position: { x: 700, y: 50 }
        },
        {
          id: 'email-1',
          name: 'Send Email',
          type: 'email',
          position: { x: 900, y: 50 }
        }
      ],
      connections: [
        { source: 'trigger-1', target: 'http-1' },
        { source: 'http-1', target: 'condition-1' },
        { source: 'condition-1', target: 'transform-1' },
        { source: 'transform-1', target: 'email-1' }
      ],
      confidence: 0.9
    };
  }

  private createWebhookProcessorTemplate(): AIWorkflowGeneration {
    return {
      description: 'Process incoming webhook data',
      nodes: [
        {
          id: 'webhook-1',
          name: 'Webhook Trigger',
          type: 'webhook',
          position: { x: 100, y: 100 }
        },
        {
          id: 'transform-1',
          name: 'Parse Data',
          type: 'transform',
          position: { x: 300, y: 100 }
        },
        {
          id: 'condition-1',
          name: 'Validate Data',
          type: 'condition',
          position: { x: 500, y: 100 }
        },
        {
          id: 'http-1',
          name: 'Process Valid Data',
          type: 'http',
          position: { x: 700, y: 50 }
        },
        {
          id: 'email-1',
          name: 'Error Notification',
          type: 'email',
          position: { x: 700, y: 150 }
        }
      ],
      connections: [
        { source: 'webhook-1', target: 'transform-1' },
        { source: 'transform-1', target: 'condition-1' },
        { source: 'condition-1', target: 'http-1' },
        { source: 'condition-1', target: 'email-1' }
      ],
      confidence: 0.85
    };
  }

  private createDataTransformationTemplate(): AIWorkflowGeneration {
    return {
      description: 'Transform and process data pipeline',
      nodes: [
        {
          id: 'trigger-1',
          name: 'Data Trigger',
          type: 'trigger',
          position: { x: 100, y: 100 }
        },
        {
          id: 'transform-1',
          name: 'Clean Data',
          type: 'transform',
          position: { x: 300, y: 100 }
        },
        {
          id: 'transform-2',
          name: 'Enrich Data',
          type: 'transform',
          position: { x: 500, y: 100 }
        },
        {
          id: 'condition-1',
          name: 'Quality Check',
          type: 'condition',
          position: { x: 700, y: 100 }
        },
        {
          id: 'http-1',
          name: 'Save to Database',
          type: 'http',
          position: { x: 900, y: 100 }
        }
      ],
      connections: [
        { source: 'trigger-1', target: 'transform-1' },
        { source: 'transform-1', target: 'transform-2' },
        { source: 'transform-2', target: 'condition-1' },
        { source: 'condition-1', target: 'http-1' }
      ],
      confidence: 0.8
    };
  }

  private createNotificationSystemTemplate(): AIWorkflowGeneration {
    return {
      description: 'Multi-channel notification system',
      nodes: [
        {
          id: 'trigger-1',
          name: 'Event Trigger',
          type: 'trigger',
          position: { x: 100, y: 100 }
        },
        {
          id: 'condition-1',
          name: 'Check Priority',
          type: 'condition',
          position: { x: 300, y: 100 }
        },
        {
          id: 'email-1',
          name: 'Email Alert',
          type: 'email',
          position: { x: 500, y: 50 }
        },
        {
          id: 'http-1',
          name: 'SMS Alert',
          type: 'http',
          position: { x: 500, y: 150 }
        },
        {
          id: 'webhook-1',
          name: 'Slack Notification',
          type: 'webhook',
          position: { x: 700, y: 100 }
        }
      ],
      connections: [
        { source: 'trigger-1', target: 'condition-1' },
        { source: 'condition-1', target: 'email-1' },
        { source: 'condition-1', target: 'http-1' },
        { source: 'email-1', target: 'webhook-1' },
        { source: 'http-1', target: 'webhook-1' }
      ],
      confidence: 0.85
    };
  }

  private createBasicTemplate(): AIWorkflowGeneration {
    return {
      description: 'Basic workflow template',
      nodes: [
        {
          id: 'trigger-1',
          name: 'Trigger',
          type: 'trigger',
          position: { x: 100, y: 100 }
        },
        {
          id: 'manual-1',
          name: 'Manual Step',
          type: 'manual',
          position: { x: 300, y: 100 }
        }
      ],
      connections: [
        { source: 'trigger-1', target: 'manual-1' }
      ],
      confidence: 0.5
    };
  }

  /**
   * Validate and enhance generated nodes
   */
  validateAndEnhanceNodes(nodes: any[]): any[] {
    return nodes.map((node, index) => ({
      id: node.id || `node-${Date.now()}-${index}`,
      name: node.name || node.type || 'Unnamed Node',
      type: node.type || 'manual',
      position: node.position || { x: index * 200 + 100, y: 100 },
      parameters: node.parameters || {},
      ...node
    }));
  }
}
