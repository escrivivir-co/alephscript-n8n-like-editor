/**
 * Test script for Undo/Redo functionality
 * This script can be run in the browser console to test the undo/redo system
 */

// Test Undo/Redo System
function testUndoRedoSystem() {
  console.log('🧪 Testing Undo/Redo System...');
  
  // Get the workflow service from Angular
  const workflowService = window.ng?.getInjector?.()?.get(workflowService);
  
  if (!workflowService) {
    console.error('❌ Could not access WorkflowService');
    return;
  }
  
  console.log('✅ WorkflowService accessible');
  
  // Test sequence
  console.log('\n📝 Test Sequence:');
  console.log('1. Current nodes:', workflowService.workflowNodes().length);
  
  // Add a node
  console.log('2. Adding a node...');
  const node1 = workflowService.addNode('http', { x: 100, y: 100 });
  console.log('   Nodes after add:', workflowService.workflowNodes().length);
  console.log('   Can undo:', workflowService.canUndo());
  console.log('   Can redo:', workflowService.canRedo());
  
  // Add another node
  console.log('3. Adding another node...');
  const node2 = workflowService.addNode('webhook', { x: 300, y: 100 });
  console.log('   Nodes after add:', workflowService.workflowNodes().length);
  
  // Move a node
  console.log('4. Moving first node...');
  workflowService.updateNode(node1.id, { position: { x: 150, y: 150 } });
  
  // Test undo
  console.log('5. Testing undo...');
  console.log('   Before undo - Nodes:', workflowService.workflowNodes().length);
  workflowService.undo();
  console.log('   After undo - Nodes:', workflowService.workflowNodes().length);
  console.log('   Can undo:', workflowService.canUndo());
  console.log('   Can redo:', workflowService.canRedo());
  
  // Test redo
  console.log('6. Testing redo...');
  workflowService.redo();
  console.log('   After redo - Nodes:', workflowService.workflowNodes().length);
  
  // Test multiple undos
  console.log('7. Testing multiple undos...');
  workflowService.undo(); // Undo move
  workflowService.undo(); // Undo add node2
  workflowService.undo(); // Undo add node1
  console.log('   After 3 undos - Nodes:', workflowService.workflowNodes().length);
  console.log('   Can undo:', workflowService.canUndo());
  
  console.log('\n🎉 Undo/Redo system test completed!');
}

// Keyboard shortcut test
function testKeyboardShortcuts() {
  console.log('\n⌨️  Testing Keyboard Shortcuts:');
  console.log('• Ctrl+Z / Cmd+Z - Undo');
  console.log('• Ctrl+Y / Cmd+Y - Redo');
  console.log('• Ctrl+S / Cmd+S - Save');
  console.log('• Delete - Delete selected node');
  console.log('• Escape - Deselect node');
  console.log('\nTry these shortcuts in the browser!');
}

// Run tests
if (typeof window !== 'undefined') {
  console.log('🚀 Undo/Redo Test Suite Ready!');
  console.log('Run testUndoRedoSystem() to test the system');
  console.log('Run testKeyboardShortcuts() to see available shortcuts');
  
  // Make functions available globally for testing
  window.testUndoRedoSystem = testUndoRedoSystem;
  window.testKeyboardShortcuts = testKeyboardShortcuts;
}
