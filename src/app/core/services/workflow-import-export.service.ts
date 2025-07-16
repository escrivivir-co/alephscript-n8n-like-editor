import { Injectable } from '@angular/core';
import { Workflow } from './workflow.service';

@Injectable({
  providedIn: 'root'
})
export class WorkflowImportExportService {

  // Import/Export functionality
  exportWorkflow(workflow: Workflow): string {
    if (!workflow) {
      throw new Error('Workflow not found');
    }

    const exportData = {
      ...workflow,
      exportedAt: new Date().toISOString(),
      version: '1.0.0'
    };

    return JSON.stringify(exportData, null, 2);
  }

  importWorkflow(jsonData: string): Workflow {
    try {
      const importedData = JSON.parse(jsonData);
      
      // Validate basic structure
      if (!importedData.name || !Array.isArray(importedData.nodes) || !Array.isArray(importedData.connections)) {
        throw new Error('Invalid workflow format');
      }

      const workflow: Workflow = {
        id: this.generateId(),
        name: `${importedData.name} (Imported)`,
        nodes: importedData.nodes.map((node: any) => ({
          ...node,
          id: this.generateId() // Generate new IDs to avoid conflicts
        })),
        connections: importedData.connections || [],
        settings: importedData.settings || {}
      };

      return workflow;
    } catch (error) {
      throw new Error('Failed to import workflow: Invalid JSON format');
    }
  }

  downloadWorkflow(workflow: Workflow): void {
    try {
      const jsonData = this.exportWorkflow(workflow);
      
      if (!workflow) return;

      const blob = new Blob([jsonData], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${workflow.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Failed to download workflow:', error);
      throw error;
    }
  }

  private generateId(): string {
    return Math.random().toString(36).substring(2) + Date.now().toString(36);
  }
}
