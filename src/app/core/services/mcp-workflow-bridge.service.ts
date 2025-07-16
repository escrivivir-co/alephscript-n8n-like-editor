import { Injectable, inject, signal } from '@angular/core';
import { MCPService } from './mcp.service';
import { WorkflowService, WorkflowNode } from './workflow.service';
import { MCPTool, MCPToolCall, MCPToolResult } from '../types/mcp.types';

@Injectable({
  providedIn: 'root'
})
export class MCPWorkflowBridgeService {
  private mcpService = inject(MCPService);
  private workflowService = inject(WorkflowService);

  // Signal for tracking MCP tool executions
  private _toolExecutions = signal<Record<string, MCPToolResult>>({});
  readonly toolExecutions = this._toolExecutions.asReadonly();

  /**
   * Execute a workflow node that maps to an MCP tool
   */
  async executeNodeWithMCPTool(
    nodeId: string, 
    serverId: string, 
    toolName: string, 
    parameters: Record<string, any>
  ): Promise<MCPToolResult> {
    try {
      // Get the tool from the MCP server
      const tools = this.mcpService.getServerTools(serverId);
      const tool = tools.find(t => t.name === toolName);
      
      if (!tool) {
        throw new Error(`Tool '${toolName}' not found on server '${serverId}'`);
      }

      // Validate parameters against tool schema
      this.validateToolParameters(tool, parameters);

      // Create MCP tool call
      const toolCall: MCPToolCall = {
        id: `${nodeId}-${Date.now()}`,
        name: toolName,
        arguments: parameters
      };

      // Execute via MCP service
      const result = await this.mcpService.callTool(serverId, toolCall);

      // Store execution result
      this._toolExecutions.update(executions => ({
        ...executions,
        [nodeId]: result
      }));

      return result;

    } catch (error) {
      const errorResult: MCPToolResult = {
        toolCallId: `${nodeId}-error`,
        content: [{
          type: 'text',
          text: error instanceof Error ? error.message : 'Unknown error'
        }],
        isError: true,
        errorMessage: error instanceof Error ? error.message : 'Unknown error'
      };

      this._toolExecutions.update(executions => ({
        ...executions,
        [nodeId]: errorResult
      }));

      return errorResult;
    }
  }

  /**
   * Create workflow nodes dynamically from discovered MCP tools
   */
  createNodesFromMCPTools(serverId: string): WorkflowNode[] {
    const tools = this.mcpService.getServerTools(serverId);
    const server = this.mcpService.servers().find(s => s.id === serverId);
    
    if (!server || !tools.length) {
      return [];
    }

    return tools.map(tool => this.createNodeFromTool(server.name, tool));
  }

  /**
   * Get available MCP resources as workflow data sources
   */
  getResourcesAsDataSources(serverId: string) {
    const resources = this.mcpService.getServerResources(serverId);
    return resources.map(resource => ({
      id: `mcp-resource-${resource.uri}`,
      name: resource.name || resource.uri,
      description: resource.description,
      uri: resource.uri,
      mimeType: resource.mimeType,
      serverId
    }));
  }

  /**
   * Execute MCP prompt as workflow template
   */
  async executePromptAsTemplate(
    serverId: string, 
    promptName: string, 
    args: Record<string, any>
  ) {
    try {
      const result = await this.mcpService.getPrompt(serverId, promptName, args);
      return {
        success: true,
        content: result,
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        timestamp: new Date().toISOString()
      };
    }
  }

  private validateToolParameters(tool: MCPTool, parameters: Record<string, any>): void {
    if (!tool.parameters) return;

    const schema = tool.parameters;
    const required = schema.required || [];

    // Check required parameters
    for (const requiredParam of required) {
      if (!(requiredParam in parameters)) {
        throw new Error(`Required parameter '${requiredParam}' missing for tool '${tool.name}'`);
      }
    }

    // Validate parameter types (basic validation)
    if (schema.properties) {
      for (const [paramName, paramValue] of Object.entries(parameters)) {
        const paramSchema = schema.properties[paramName];
        if (paramSchema && paramSchema.type) {
          this.validateParameterType(paramName, paramValue, paramSchema.type);
        }
      }
    }
  }

  private validateParameterType(name: string, value: any, expectedType: string): void {
    const actualType = typeof value;
    
    if (expectedType === 'string' && actualType !== 'string') {
      throw new Error(`Parameter '${name}' should be string, got ${actualType}`);
    }
    if (expectedType === 'number' && actualType !== 'number') {
      throw new Error(`Parameter '${name}' should be number, got ${actualType}`);
    }
    if (expectedType === 'boolean' && actualType !== 'boolean') {
      throw new Error(`Parameter '${name}' should be boolean, got ${actualType}`);
    }
    if (expectedType === 'array' && !Array.isArray(value)) {
      throw new Error(`Parameter '${name}' should be array, got ${actualType}`);
    }
    if (expectedType === 'object' && (actualType !== 'object' || Array.isArray(value))) {
      throw new Error(`Parameter '${name}' should be object, got ${actualType}`);
    }
  }

  private createNodeFromTool(serverName: string, tool: MCPTool): WorkflowNode {
    return {
      id: `mcp-tool-${tool.name}-${Date.now()}`,
      type: 'mcp-tool',
      name: tool.name,
      position: { x: 100, y: 100 },
      parameters: {
        label: `${tool.name} (${serverName})`,
        description: tool.description,
        serverName,
        toolName: tool.name,
        toolSchema: tool.parameters,
        mcpTool: tool
      },
      connections: {
        input: [],
        output: []
      }
    };
  }

  private generateInputsFromSchema(schema: any) {
    if (!schema?.properties) return [];

    return Object.entries(schema.properties).map(([key, prop]: [string, any]) => ({
      id: key,
      name: prop.title || key,
      type: prop.type || 'string',
      required: schema.required?.includes(key) || false,
      description: prop.description
    }));
  }
}
