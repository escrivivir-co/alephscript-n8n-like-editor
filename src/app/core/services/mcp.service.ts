import { Injectable, signal, computed, inject } from '@angular/core';
import { 
  MCPServer,
  MCPServerConfig,
  MCPServerProtocol,
  MCPServerStatus, 
  MCPTool, 
  MCPResource, 
  MCPPrompt,
  MCPRequest,
  MCPResponse,
  MCPToolCall,
  MCPToolResult,
  MCPError,
  MCPErrorCode,
  MCPServerInfo
} from '../types/mcp.types';

@Injectable({
  providedIn: 'root'
})
export class MCPService {
  // Signals for reactive state
  private _servers = signal<MCPServer[]>([]);
  private _serverStatuses = signal<Record<string, MCPServerStatus>>({});
  private _discoveredTools = signal<Record<string, MCPTool[]>>({});
  private _discoveredResources = signal<Record<string, MCPResource[]>>({});
  private _discoveredPrompts = signal<Record<string, MCPPrompt[]>>({});

  // Public computed signals
  readonly servers = this._servers.asReadonly();
  readonly serverStatuses = this._serverStatuses.asReadonly();
  readonly connectedServers = computed(() => 
    Object.values(this._serverStatuses()).filter(status => status.connected)
  );
  readonly allTools = computed(() => {
    const tools: MCPTool[] = [];
    Object.values(this._discoveredTools()).forEach(serverTools => {
      tools.push(...serverTools);
    });
    return tools;
  });
  readonly allResources = computed(() => {
    const resources: MCPResource[] = [];
    Object.values(this._discoveredResources()).forEach(serverResources => {
      resources.push(...serverResources);
    });
    return resources;
  });
  readonly allPrompts = computed(() => {
    const prompts: MCPPrompt[] = [];
    Object.values(this._discoveredPrompts()).forEach(serverPrompts => {
      prompts.push(...serverPrompts);
    });
    return prompts;
  });

  private connections: Map<string, WebSocket | EventSource> = new Map();
  private requestId = 0;

  constructor() {
    this.loadServersFromStorage();
  }

  /**
   * Add a new MCP server configuration
   */
  addServer(config: Omit<MCPServer, 'id'>): MCPServer {
    const id = this.generateId();
    const serverConfig: MCPServer = { ...config, id };
    
    this._servers.update(servers => [...servers, serverConfig]);
    this._serverStatuses.update(statuses => ({
      ...statuses,
      [id]: { connected: false, error: false }
    }));
    
    this.saveToStorage();
    return serverConfig;
  }

  /**
   * Update an existing MCP server
   */
  updateServer(server: MCPServer): void {
    this._servers.update(servers => 
      servers.map(s => s.id === server.id ? server : s)
    );
    this.saveToStorage();
  }

  /**
   * Remove an MCP server
   */
  removeServer(serverId: string): void {
    this._servers.update(servers => servers.filter(s => s.id !== serverId));
    this._serverStatuses.update(statuses => {
      const newStatuses = { ...statuses };
      delete newStatuses[serverId];
      return newStatuses;
    });
    this.saveToStorage();
  }

  /**
   * Connect to an MCP server
   */
  async connectServer(serverId: string): Promise<void> {
    const server = this._servers().find(s => s.id === serverId);
    if (!server) {
      throw new MCPError(MCPErrorCode.InvalidParams, `Server ${serverId} not found`);
    }

    try {
      this.updateServerStatus(serverId, { connected: false, error: undefined });

      switch (server.protocol) {
        case 'websocket':
          await this.connectWebSocket(server);
          break;
        case 'sse':
          await this.connectSSE(server);
          break;
        case 'http':
          await this.connectHTTP(server);
          break;
        default:
          throw new MCPError(
            MCPErrorCode.InvalidParams, 
            `Protocol ${server.protocol} not supported`
          );
      }

      // Perform initial handshake and discovery
      await this.performHandshake(serverId);
      await this.discoverCapabilities(serverId);

      this.updateServerStatus(serverId, { 
        connected: true, 
        lastConnected: new Date(),
        error: undefined 
      });

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      this.updateServerStatus(serverId, { 
        connected: false, 
        error: true,
        lastError: errorMessage 
      });
      throw error;
    }
  }

  /**
   * Disconnect from an MCP server
   */
  disconnectServer(serverId: string): void {
    const connection = this.connections.get(serverId);
    if (connection) {
      if (connection instanceof WebSocket) {
        connection.close();
      } else if (connection instanceof EventSource) {
        connection.close();
      }
      this.connections.delete(serverId);
    }

    this.updateServerStatus(serverId, { connected: false });
  }

  /**
   * Call a tool on an MCP server
   */
  async callTool(serverId: string, toolCall: MCPToolCall): Promise<MCPToolResult> {
    const server = this._servers().find(s => s.id === serverId);
    if (!server) {
      throw new MCPError(MCPErrorCode.InvalidParams, `Server ${serverId} not found`);
    }

    const status = this._serverStatuses()[serverId];
    if (!status?.connected) {
      throw new MCPError(MCPErrorCode.ConnectionError, `Server ${serverId} not connected`);
    }

    const request: MCPRequest = {
      jsonrpc: '2.0',
      id: this.getNextRequestId(),
      method: 'tools/call',
      params: {
        name: toolCall.name,
        arguments: toolCall.arguments
      }
    };

    try {
      const response = await this.sendRequest(serverId, request);
      
      if (response.error) {
        throw new MCPError(
          response.error.code, 
          response.error.message, 
          response.error.data
        );
      }

      return {
        toolCallId: toolCall.id,
        content: response.result?.content || [],
        isError: false
      };

    } catch (error) {
      return {
        toolCallId: toolCall.id,
        content: [{
          type: 'text',
          text: `Error calling tool: ${error instanceof Error ? error.message : 'Unknown error'}`
        }],
        isError: true,
        errorMessage: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Get a resource from an MCP server
   */
  async getResource(serverId: string, resourceUri: string): Promise<any> {
    const request: MCPRequest = {
      jsonrpc: '2.0',
      id: this.getNextRequestId(),
      method: 'resources/read',
      params: { uri: resourceUri }
    };

    const response = await this.sendRequest(serverId, request);
    
    if (response.error) {
      throw new MCPError(response.error.code, response.error.message, response.error.data);
    }

    return response.result;
  }

  /**
   * Get a prompt from an MCP server
   */
  async getPrompt(serverId: string, promptName: string, promptArgs?: Record<string, any>): Promise<any> {
    const request: MCPRequest = {
      jsonrpc: '2.0',
      id: this.getNextRequestId(),
      method: 'prompts/get',
      params: { 
        name: promptName,
        arguments: arguments || {}
      }
    };

    const response = await this.sendRequest(serverId, request);
    
    if (response.error) {
      throw new MCPError(response.error.code, response.error.message, response.error.data);
    }

    return response.result;
  }

  /**
   * Get tools available on a specific server
   */
  getServerTools(serverId: string): MCPTool[] {
    return this._discoveredTools()[serverId] || [];
  }

  /**
   * Get resources available on a specific server
   */
  getServerResources(serverId: string): MCPResource[] {
    return this._discoveredResources()[serverId] || [];
  }

  /**
   * Get prompts available on a specific server
   */
  getServerPrompts(serverId: string): MCPPrompt[] {
    return this._discoveredPrompts()[serverId] || [];
  }

  // Private methods

  private async connectWebSocket(server: MCPServer): Promise<void> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(server.url);
      
      ws.onopen = () => {
        this.connections.set(server.id, ws);
        resolve();
      };

      ws.onerror = (error) => {
        reject(new MCPError(MCPErrorCode.ConnectionError, 'WebSocket connection failed'));
      };

      ws.onmessage = (event) => {
        this.handleMessage(server.id, event.data);
      };

      ws.onclose = () => {
        this.connections.delete(server.id);
        this.updateServerStatus(server.id, { connected: false });
      };

      // Timeout
      setTimeout(() => {
        if (ws.readyState !== WebSocket.OPEN) {
          ws.close();
          reject(new MCPError(MCPErrorCode.Timeout, 'Connection timeout'));
        }
      }, server.timeout);
    });
  }

  private async connectSSE(server: MCPServer): Promise<void> {
    return new Promise((resolve, reject) => {
      const eventSource = new EventSource(server.url);
      
      eventSource.onopen = () => {
        this.connections.set(server.id, eventSource);
        resolve();
      };

      eventSource.onerror = (error) => {
        reject(new MCPError(MCPErrorCode.ConnectionError, 'SSE connection failed'));
      };

      eventSource.onmessage = (event) => {
        this.handleMessage(server.id, event.data);
      };

      // Timeout
      setTimeout(() => {
        if (eventSource.readyState !== EventSource.OPEN) {
          eventSource.close();
          reject(new MCPError(MCPErrorCode.Timeout, 'Connection timeout'));
        }
      }, server.timeout);
    });
  }

  private async connectHTTP(server: MCPServer): Promise<void> {
    // For HTTP, we just test connectivity
    try {
      const response = await fetch(server.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...this.getAuthHeaders(server)
        },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: this.getNextRequestId(),
          method: 'initialize',
          params: {}
        })
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      // Store server config for HTTP requests
      this.connections.set(server.id, server as any);
    } catch (error) {
      throw new MCPError(
        MCPErrorCode.ConnectionError, 
        `HTTP connection failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }

  private async performHandshake(serverId: string): Promise<void> {
    const request: MCPRequest = {
      jsonrpc: '2.0',
      id: this.getNextRequestId(),
      method: 'initialize',
      params: {
        protocolVersion: '2024-11-05',
        capabilities: {
          tools: true,
          resources: true,
          prompts: true
        },
        clientInfo: {
          name: 'n8n-ai-clone',
          version: '1.0.0'
        }
      }
    };

    const response = await this.sendRequest(serverId, request);
    
    if (response.error) {
      throw new MCPError(response.error.code, response.error.message);
    }

    // Store server info
    const serverInfo: MCPServerInfo = response.result;
    this.updateServerStatus(serverId, { info: serverInfo });
  }

  private async discoverCapabilities(serverId: string): Promise<void> {
    // Discover tools
    try {
      const toolsResponse = await this.sendRequest(serverId, {
        jsonrpc: '2.0',
        id: this.getNextRequestId(),
        method: 'tools/list'
      });

      if (!toolsResponse.error) {
        this._discoveredTools.update(tools => ({
          ...tools,
          [serverId]: toolsResponse.result?.tools || []
        }));
      }
    } catch (error) {
      console.warn(`Failed to discover tools for server ${serverId}:`, error);
    }

    // Discover resources
    try {
      const resourcesResponse = await this.sendRequest(serverId, {
        jsonrpc: '2.0',
        id: this.getNextRequestId(),
        method: 'resources/list'
      });

      if (!resourcesResponse.error) {
        this._discoveredResources.update(resources => ({
          ...resources,
          [serverId]: resourcesResponse.result?.resources || []
        }));
      }
    } catch (error) {
      console.warn(`Failed to discover resources for server ${serverId}:`, error);
    }

    // Discover prompts
    try {
      const promptsResponse = await this.sendRequest(serverId, {
        jsonrpc: '2.0',
        id: this.getNextRequestId(),
        method: 'prompts/list'
      });

      if (!promptsResponse.error) {
        this._discoveredPrompts.update(prompts => ({
          ...prompts,
          [serverId]: promptsResponse.result?.prompts || []
        }));
      }
    } catch (error) {
      console.warn(`Failed to discover prompts for server ${serverId}:`, error);
    }
  }

  private async sendRequest(serverId: string, request: MCPRequest): Promise<MCPResponse> {
    const server = this._servers().find(s => s.id === serverId);
    if (!server) {
      throw new MCPError(MCPErrorCode.InvalidParams, `Server ${serverId} not found`);
    }

    const connection = this.connections.get(serverId);
    if (!connection) {
      throw new MCPError(MCPErrorCode.ConnectionError, `No connection to server ${serverId}`);
    }

    if (server.protocol === 'http') {
      return this.sendHTTPRequest(server, request);
    } else if (connection instanceof WebSocket) {
      return this.sendWebSocketRequest(connection, request);
    } else {
      throw new MCPError(MCPErrorCode.InvalidParams, 'Unsupported connection type');
    }
  }

  private async sendHTTPRequest(server: MCPServer, request: MCPRequest): Promise<MCPResponse> {
    const response = await fetch(server.url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...this.getAuthHeaders(server)
      },
      body: JSON.stringify(request)
    });

    if (!response.ok) {
      throw new MCPError(
        MCPErrorCode.ServerError, 
        `HTTP ${response.status}: ${response.statusText}`
      );
    }

    return response.json();
  }

  private async sendWebSocketRequest(ws: WebSocket, request: MCPRequest): Promise<MCPResponse> {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new MCPError(MCPErrorCode.Timeout, 'Request timeout'));
      }, 30000);

      const messageHandler = (event: MessageEvent) => {
        try {
          const response: MCPResponse = JSON.parse(event.data);
          if (response.id === request.id) {
            clearTimeout(timeout);
            ws.removeEventListener('message', messageHandler);
            resolve(response);
          }
        } catch (error) {
          // Ignore parse errors for other messages
        }
      };

      ws.addEventListener('message', messageHandler);
      ws.send(JSON.stringify(request));
    });
  }

  private getAuthHeaders(server: MCPServer): Record<string, string> {
    const headers: Record<string, string> = {};
    
    if (server.authentication) {
      switch (server.authentication.type) {
        case 'bearer':
          headers['Authorization'] = `Bearer ${server.authentication.token}`;
          break;
        case 'api-key':
          headers['X-API-Key'] = server.authentication.token || '';
          break;
        case 'basic':
          const credentials = btoa(`${server.authentication.username}:${server.authentication.password}`);
          headers['Authorization'] = `Basic ${credentials}`;
          break;
      }
    }

    return headers;
  }

  private handleMessage(serverId: string, data: string): void {
    try {
      const message = JSON.parse(data);
      // Handle notifications and other messages
      console.log(`Message from server ${serverId}:`, message);
    } catch (error) {
      console.error(`Failed to parse message from server ${serverId}:`, error);
    }
  }

  private updateServerStatus(serverId: string, updates: Partial<MCPServerStatus>): void {
    this._serverStatuses.update(statuses => ({
      ...statuses,
      [serverId]: { ...statuses[serverId], ...updates }
    }));
  }

  private getNextRequestId(): number {
    return ++this.requestId;
  }

  private generateId(): string {
    return Math.random().toString(36).substr(2, 9);
  }

  private loadServersFromStorage(): void {
    if (typeof localStorage !== 'undefined') {
      try {
        const stored = localStorage.getItem('mcp-servers');
        if (stored) {
          const servers: MCPServer[] = JSON.parse(stored);
          this._servers.set(servers);
          
          // Initialize statuses
          const statuses: Record<string, MCPServerStatus> = {};
          servers.forEach(server => {
            statuses[server.id] = { connected: false, error: false };
          });
          this._serverStatuses.set(statuses);
        }
      } catch (error) {
        console.error('Failed to load MCP servers from storage:', error);
      }
    }
  }

  private saveToStorage(): void {
    if (typeof localStorage !== 'undefined') {
      try {
        localStorage.setItem('mcp-servers', JSON.stringify(this._servers()));
      } catch (error) {
        console.error('Failed to save MCP servers to storage:', error);
      }
    }
  }
}
