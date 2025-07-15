import { WorkflowNode, Workflow } from '../services/workflow.service';

// Base command interface
export interface Command {
  id: string;
  type: CommandType;
  timestamp: number;
  description: string;
  execute(): void;
  undo(): void;
}

// Command types
export enum CommandType {
  ADD_NODE = 'ADD_NODE',
  DELETE_NODE = 'DELETE_NODE',
  MOVE_NODE = 'MOVE_NODE',
  UPDATE_NODE = 'UPDATE_NODE',
  ADD_CONNECTION = 'ADD_CONNECTION',
  DELETE_CONNECTION = 'DELETE_CONNECTION',
  BATCH = 'BATCH'
}

// Command data interfaces
export interface AddNodeCommandData {
  node: WorkflowNode;
}

export interface DeleteNodeCommandData {
  node: WorkflowNode;
  connections: Array<{
    source: string;
    target: string;
    sourceOutput?: string;
    targetInput?: string;
  }>;
}

export interface MoveNodeCommandData {
  nodeId: string;
  oldPosition: { x: number; y: number };
  newPosition: { x: number; y: number };
}

export interface UpdateNodeCommandData {
  nodeId: string;
  oldData: Partial<WorkflowNode>;
  newData: Partial<WorkflowNode>;
}

export interface AddConnectionCommandData {
  connection: {
    source: string;
    target: string;
    sourceOutput?: string;
    targetInput?: string;
  };
}

export interface DeleteConnectionCommandData {
  connection: {
    source: string;
    target: string;
    sourceOutput?: string;
    targetInput?: string;
  };
}

export interface BatchCommandData {
  commands: Command[];
}

// Undo/Redo state
export interface UndoRedoState {
  undoStack: Command[];
  redoStack: Command[];
  canUndo: boolean;
  canRedo: boolean;
  maxHistorySize: number;
}
