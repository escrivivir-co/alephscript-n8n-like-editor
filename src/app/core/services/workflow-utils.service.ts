import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class WorkflowUtilsService {

  generateId(): string {
    return Math.random().toString(36).substring(2) + Date.now().toString(36);
  }

  generateUniqueNodeName(baseName: string, existingNodes: any[]): string {
    const existingNames = existingNodes.map(node => node.name);
    let counter = 1;
    let newName = baseName;
    
    while (existingNames.includes(newName)) {
      newName = `${baseName} ${counter}`;
      counter++;
    }
    
    return newName;
  }

  validateNodePosition(position: { x: number; y: number }): { x: number; y: number } {
    return {
      x: Math.max(0, Math.round(position.x)),
      y: Math.max(0, Math.round(position.y))
    };
  }

  calculateNodeDistance(node1: { position: { x: number; y: number } }, node2: { position: { x: number; y: number } }): number {
    const dx = node1.position.x - node2.position.x;
    const dy = node1.position.y - node2.position.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  findNearestNodes(targetNode: any, allNodes: any[], maxDistance: number = 200): any[] {
    return allNodes
      .filter(node => node.id !== targetNode.id)
      .filter(node => this.calculateNodeDistance(targetNode, node) <= maxDistance)
      .sort((a, b) => this.calculateNodeDistance(targetNode, a) - this.calculateNodeDistance(targetNode, b));
  }

  isValidConnection(sourceNodeId: string, targetNodeId: string, existingConnections: any[]): boolean {
    // Prevent self-connections
    if (sourceNodeId === targetNodeId) {
      return false;
    }

    // Prevent duplicate connections
    const isDuplicate = existingConnections.some(
      conn => conn.source === sourceNodeId && conn.target === targetNodeId
    );

    return !isDuplicate;
  }

  deepClone<T>(obj: T): T {
    return JSON.parse(JSON.stringify(obj));
  }
}
