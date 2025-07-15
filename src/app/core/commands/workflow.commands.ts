import { 
  Command, 
  CommandType, 
  AddNodeCommandData, 
  DeleteNodeCommandData, 
  MoveNodeCommandData, 
  UpdateNodeCommandData,
  AddConnectionCommandData,
  DeleteConnectionCommandData,
  BatchCommandData
} from '../types/command.types';
import { WorkflowService } from '../services/workflow.service';

// Base abstract command class
abstract class BaseCommand implements Command {
  id: string;
  abstract type: CommandType;
  timestamp: number;
  abstract description: string;

  constructor(protected workflowService: WorkflowService) {
    this.id = this.generateId();
    this.timestamp = Date.now();
  }

  abstract execute(): void;
  abstract undo(): void;

  private generateId(): string {
    return Math.random().toString(36).substr(2, 9);
  }
}

// Add Node Command
export class AddNodeCommand extends BaseCommand {
  type = CommandType.ADD_NODE;
  description: string;

  constructor(
    workflowService: WorkflowService,
    private data: AddNodeCommandData
  ) {
    super(workflowService);
    this.description = `Add ${data.node.name} node`;
  }

  execute(): void {
    // Add node without triggering command recording
    this.workflowService.addNodeDirect(this.data.node);
  }

  undo(): void {
    // Remove node without triggering command recording
    this.workflowService.deleteNodeDirect(this.data.node.id);
  }
}

// Delete Node Command
export class DeleteNodeCommand extends BaseCommand {
  type = CommandType.DELETE_NODE;
  description: string;

  constructor(
    workflowService: WorkflowService,
    private data: DeleteNodeCommandData
  ) {
    super(workflowService);
    this.description = `Delete ${data.node.name} node`;
  }

  execute(): void {
    // Delete node and its connections without triggering command recording
    this.workflowService.deleteNodeDirect(this.data.node.id);
  }

  undo(): void {
    // Restore node and its connections without triggering command recording
    this.workflowService.addNodeDirect(this.data.node);
    
    // Restore connections
    this.data.connections.forEach(conn => {
      this.workflowService.addConnectionDirect(
        conn.source, 
        conn.target, 
        conn.sourceOutput, 
        conn.targetInput
      );
    });
  }
}

// Move Node Command
export class MoveNodeCommand extends BaseCommand {
  type = CommandType.MOVE_NODE;
  description: string;

  constructor(
    workflowService: WorkflowService,
    private data: MoveNodeCommandData
  ) {
    super(workflowService);
    this.description = `Move node`;
  }

  execute(): void {
    this.workflowService.updateNodeDirect(this.data.nodeId, { 
      position: this.data.newPosition 
    });
  }

  undo(): void {
    this.workflowService.updateNodeDirect(this.data.nodeId, { 
      position: this.data.oldPosition 
    });
  }
}

// Update Node Command
export class UpdateNodeCommand extends BaseCommand {
  type = CommandType.UPDATE_NODE;
  description: string;

  constructor(
    workflowService: WorkflowService,
    private data: UpdateNodeCommandData
  ) {
    super(workflowService);
    this.description = `Update node`;
  }

  execute(): void {
    this.workflowService.updateNodeDirect(this.data.nodeId, this.data.newData);
  }

  undo(): void {
    this.workflowService.updateNodeDirect(this.data.nodeId, this.data.oldData);
  }
}

// Add Connection Command
export class AddConnectionCommand extends BaseCommand {
  type = CommandType.ADD_CONNECTION;
  description: string;

  constructor(
    workflowService: WorkflowService,
    private data: AddConnectionCommandData
  ) {
    super(workflowService);
    this.description = `Add connection`;
  }

  execute(): void {
    const conn = this.data.connection;
    this.workflowService.addConnectionDirect(
      conn.source, 
      conn.target, 
      conn.sourceOutput, 
      conn.targetInput
    );
  }

  undo(): void {
    const conn = this.data.connection;
    this.workflowService.removeConnectionDirect(conn.source, conn.target);
  }
}

// Delete Connection Command
export class DeleteConnectionCommand extends BaseCommand {
  type = CommandType.DELETE_CONNECTION;
  description: string;

  constructor(
    workflowService: WorkflowService,
    private data: DeleteConnectionCommandData
  ) {
    super(workflowService);
    this.description = `Delete connection`;
  }

  execute(): void {
    const conn = this.data.connection;
    this.workflowService.removeConnectionDirect(conn.source, conn.target);
  }

  undo(): void {
    const conn = this.data.connection;
    this.workflowService.addConnectionDirect(
      conn.source, 
      conn.target, 
      conn.sourceOutput, 
      conn.targetInput
    );
  }
}

// Batch Command (for multiple operations)
export class BatchCommand extends BaseCommand {
  type = CommandType.BATCH;
  description: string;

  constructor(
    workflowService: WorkflowService,
    private data: BatchCommandData
  ) {
    super(workflowService);
    this.description = `Batch operation (${data.commands.length} commands)`;
  }

  execute(): void {
    this.data.commands.forEach(command => command.execute());
  }

  undo(): void {
    // Undo in reverse order
    this.data.commands.slice().reverse().forEach(command => command.undo());
  }
}
