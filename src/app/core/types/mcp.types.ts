/**
 * Model Context Protocol (MCP) Type Definitions
 * Based on MCP specification for AI tool integration
 */

// Base MCP Types
export interface MCPCapability {
  tools?: boolean;
  resources?: boolean;
  prompts?: boolean;
  sampling?: boolean;
}

export interface MCPImplementation {
  name: string;
  version: string;
}

export interface MCPServerInfo {
  name: string;
  version: string;
  capabilities: MCPCapability;
  implementation: MCPImplementation;
}

// MCP Tool Definition
export interface MCPToolParameter {
  type: 'string' | 'number' | 'boolean' | 'object' | 'array';
  description?: string;
  required?: boolean;
  enum?: string[];
  properties?: Record<string, MCPToolParameter>;
}

export interface MCPTool {
  name: string;
  description: string;
  parameters: {
    type: 'object';
    properties: Record<string, MCPToolParameter>;
    required?: string[];
  };
}

export interface MCPToolCall {
  id: string;
  name: string;
  arguments: Record<string, any>;
}

export interface MCPToolResult {
  toolCallId: string;
  content: Array<{
    type: 'text' | 'image' | 'resource';
    text?: string;
    data?: string;
    mimeType?: string;
  }>;
  isError?: boolean;
  errorMessage?: string;
}

// MCP Resource Definition
export interface MCPResource {
  uri: string;
  name: string;
  description?: string;
  mimeType?: string;
}

export interface MCPResourceContent {
  uri: string;
  mimeType?: string;
  content: string | ArrayBuffer;
}

// MCP Prompt Definition
export interface MCPPrompt {
  name: string;
  description?: string;
  arguments?: Array<{
    name: string;
    description?: string;
    required?: boolean;
  }>;
}

export interface MCPPromptMessage {
  role: 'user' | 'assistant' | 'system';
  content: {
    type: 'text' | 'image';
    text?: string;
    data?: string;
    mimeType?: string;
  };
}

export interface MCPPromptResult {
  description?: string;
  messages: MCPPromptMessage[];
}

// MCP Server Connection
export interface MCPServerConfig {
  id: string;
  name: string;
  url: string;
  protocol: 'stdio' | 'websocket' | 'http' | 'sse';
  authentication?: {
    type: 'bearer' | 'api-key' | 'basic';
    token?: string;
    username?: string;
    password?: string;
  };
  timeout: number;
  retries: number;
}

// MCP Server Protocol Types
export type MCPServerProtocol = 'websocket' | 'stdio' | 'http' | 'sse';

export interface MCPServer {
  id: string;
  name: string;
  url: string;
  protocol: MCPServerProtocol;
  description?: string;
  autoConnect?: boolean;
  timeout?: number;
  retries?: number;
  authentication?: {
    type: 'bearer' | 'api-key' | 'basic';
    token?: string;
    username?: string;
    password?: string;
  };
  capabilities: MCPCapability[];
}

export interface MCPServerStatus {
  connected: boolean;
  connecting?: boolean;
  error: boolean;
  lastError?: string;
  lastConnected?: Date;
  info?: MCPServerInfo;
}

// MCP Request/Response Types
export interface MCPRequest {
  jsonrpc: '2.0';
  id: string | number;
  method: string;
  params?: any;
}

export interface MCPResponse {
  jsonrpc: '2.0';
  id: string | number;
  result?: any;
  error?: {
    code: number;
    message: string;
    data?: any;
  };
}

export interface MCPNotification {
  jsonrpc: '2.0';
  method: string;
  params?: any;
}

// MCP Error Types
export enum MCPErrorCode {
  ParseError = -32700,
  InvalidRequest = -32600,
  MethodNotFound = -32601,
  InvalidParams = -32602,
  InternalError = -32603,
  ServerError = -32000,
  Timeout = -32001,
  ConnectionError = -32002
}

export class MCPError extends Error {
  constructor(
    public code: MCPErrorCode,
    message: string,
    public data?: any
  ) {
    super(message);
    this.name = 'MCPError';
  }
}
