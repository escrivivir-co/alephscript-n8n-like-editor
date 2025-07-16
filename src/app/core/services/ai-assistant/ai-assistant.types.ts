import { WorkflowNode } from '../workflow.service';

export interface NodeConnection {
  source: string;
  target: string;
  sourceOutput?: string;
  targetInput?: string;
}

export interface AISuggestion {
  id: string;
  type: 'next-node' | 'optimization' | 'error-prevention' | 'completion';
  title: string;
  description: string;
  confidence: number; // 0-1
  nodeType?: string;
  position?: { x: number; y: number };
  targetNodeId?: string;
  action?: () => void;
  preview?: string;
}

export interface AIAnalysis {
  workflowId: string;
  timestamp: Date;
  suggestions: AISuggestion[];
  errors: AIError[];
  optimizations: AIOptimization[];
  complexity: 'low' | 'medium' | 'high';
  estimatedExecutionTime: number;
  metadata?: {
    source?: 'mcp' | 'direct' | 'local' | 'fallback';
    isReal?: boolean;
    toolUsed?: string;
    serverId?: string;
    timestamp?: Date;
    fallbackUsed?: boolean;
  };
}

export interface AIError {
  id: string;
  nodeId: string;
  severity: 'warning' | 'error' | 'critical';
  message: string;
  suggestion?: string;
  autoFix?: () => void;
}

export interface AIOptimization {
  id: string;
  type: 'performance' | 'cost' | 'reliability' | 'maintainability';
  description: string;
  impact: 'low' | 'medium' | 'high';
  effort: 'low' | 'medium' | 'high';
  apply?: () => void;
}

export interface AIWorkflowGeneration {
  description: string;
  nodes: Partial<WorkflowNode>[];
  connections: NodeConnection[];
  confidence: number;
}

export interface AIAssistantConfig {
  preferMCP: boolean;
  fallbackToAI: boolean;
  fallbackToMCP: boolean;
  directAIProvider: string;
  mcpTimeout: number;
  directAITimeout: number;
}
