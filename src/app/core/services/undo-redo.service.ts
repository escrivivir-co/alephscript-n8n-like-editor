import { Injectable, signal, computed, inject } from '@angular/core';
import { Command, UndoRedoState } from '../types/command.types';

@Injectable({
  providedIn: 'root'
})
export class UndoRedoService {
  private readonly MAX_HISTORY_SIZE = 50;

  // Signal state
  private undoStack = signal<Command[]>([]);
  private redoStack = signal<Command[]>([]);

  // Computed signals
  readonly canUndo = computed(() => this.undoStack().length > 0);
  readonly canRedo = computed(() => this.redoStack().length > 0);
  readonly historySize = computed(() => this.undoStack().length);

  // State accessor
  readonly state = computed<UndoRedoState>(() => ({
    undoStack: this.undoStack(),
    redoStack: this.redoStack(),
    canUndo: this.canUndo(),
    canRedo: this.canRedo(),
    maxHistorySize: this.MAX_HISTORY_SIZE
  }));

  /**
   * Execute a command and add it to the undo stack
   */
  executeCommand(command: Command): void {
    try {
      // Execute the command
      command.execute();
      
      // Add to undo stack
      this.addToUndoStack(command);
      
      // Clear redo stack since we're on a new branch
      this.redoStack.set([]);
      
    } catch (error) {
      console.error('Failed to execute command:', error);
      throw error;
    }
  }

  /**
   * Execute multiple commands as a batch
   */
  executeBatch(commands: Command[]): void {
    try {
      // Execute all commands
      commands.forEach(command => command.execute());
      
      // Add all commands to undo stack
      commands.forEach(command => this.addToUndoStack(command));
      
      // Clear redo stack
      this.redoStack.set([]);
      
    } catch (error) {
      console.error('Failed to execute batch commands:', error);
      throw error;
    }
  }

  /**
   * Undo the last command
   */
  undo(): boolean {
    const undoStack = this.undoStack();
    
    if (undoStack.length === 0) {
      return false;
    }

    const command = undoStack[undoStack.length - 1];
    
    try {
      // Execute undo
      command.undo();
      
      // Move command from undo to redo stack
      this.undoStack.update(stack => stack.slice(0, -1));
      this.redoStack.update(stack => [...stack, command]);
      
      return true;
    } catch (error) {
      console.error('Failed to undo command:', error);
      return false;
    }
  }

  /**
   * Redo the last undone command
   */
  redo(): boolean {
    const redoStack = this.redoStack();
    
    if (redoStack.length === 0) {
      return false;
    }

    const command = redoStack[redoStack.length - 1];
    
    try {
      // Execute redo (same as execute)
      command.execute();
      
      // Move command from redo to undo stack
      this.redoStack.update(stack => stack.slice(0, -1));
      this.undoStack.update(stack => [...stack, command]);
      
      return true;
    } catch (error) {
      console.error('Failed to redo command:', error);
      return false;
    }
  }

  /**
   * Clear all history
   */
  clearHistory(): void {
    this.undoStack.set([]);
    this.redoStack.set([]);
  }

  /**
   * Get the description of the next undo command
   */
  getUndoDescription(): string | null {
    const undoStack = this.undoStack();
    return undoStack.length > 0 ? undoStack[undoStack.length - 1].description : null;
  }

  /**
   * Get the description of the next redo command
   */
  getRedoDescription(): string | null {
    const redoStack = this.redoStack();
    return redoStack.length > 0 ? redoStack[redoStack.length - 1].description : null;
  }

  /**
   * Get history for debugging
   */
  getHistory(): { undo: Command[]; redo: Command[] } {
    return {
      undo: this.undoStack(),
      redo: this.redoStack()
    };
  }

  /**
   * Add command to undo stack with size limit
   */
  private addToUndoStack(command: Command): void {
    this.undoStack.update(stack => {
      const newStack = [...stack, command];
      
      // Limit stack size
      if (newStack.length > this.MAX_HISTORY_SIZE) {
        return newStack.slice(-this.MAX_HISTORY_SIZE);
      }
      
      return newStack;
    });
  }
}
