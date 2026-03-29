import asyncio
import sys
import os

# Add parent directory to path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from services.orchestrator import OrchestratorEngine

async def test_multi_source_dag():
    orchestrator = OrchestratorEngine()
    
    # Test goal that should trigger unified_intelligence
    goal = "I need unified intelligence on Google LLC including news and professional profiles"
    print(f"Testing goal: {goal}")
    
    result = orchestrator.parse_goal(goal)
    print(f"Parsed Intent: {result['intent']}")
    
    workflow_nodes = await orchestrator.build_workflow(goal)
    print(f"Workflow build with {len(workflow_nodes)} nodes")
    
    node_names = [n.name for n in workflow_nodes]
    expected_tasks = [
        "Search Target", 
        "Extract Entity Data", 
        "Media Monitoring", 
        "Verify Registration", 
        "AI Risk Scoring", 
        "Generate Report"
    ]
    
    for task in expected_tasks:
        if task in node_names:
            print(f"✅ Found task: {task}")
        else:
            print(f"❌ Missing task: {task}")
            
    # Verify dependencies
    report_node = next(n for n in workflow_nodes if n.name == "Generate Report")
    print(f"Report dependencies: {report_node.dependencies}")
    
    if len(report_node.dependencies) > 1:
        print("✅ Report has multiple dependencies (multi-source synthesis)")
    else:
        print("❌ Report dependencies look insufficient")

if __name__ == "__main__":
    asyncio.run(test_multi_source_dag())
