import asyncio
import sys
import os
import requests

def test_templates_api():
    print("Testing Workflow Templates API...")
    try:
        res = requests.get("http://localhost:8000/workflow/templates")
        res.raise_for_status()
        templates = res.json()
        
        print(f"✅ Received {len(templates)} templates")
        
        expected_ids = ["vendor_verification", "supplier_discovery", "compliance_check", "market_research"]
        received_ids = [t['id'] for t in templates]
        
        for eid in expected_ids:
            if eid in received_ids:
                print(f"✅ Found template: {eid}")
            else:
                print(f"❌ Missing template: {eid}")
                
        # Sample check
        mr = next(t for t in templates if t['id'] == 'market_research')
        print(f"Market Research Intent: {mr['intent']}")
        print(f"Market Research Prefix: {mr['goal_prefix']}")
        
    except Exception as e:
        print(f"❌ API Test Failed: {e}")

async def test_template_dag_generation():
    print("\nTesting DAG generation for templates...")
    # Add parent directory to path
    sys.path.append(os.path.dirname(os.path.abspath(__file__)))
    from services.orchestrator import OrchestratorEngine
    
    orchestrator = OrchestratorEngine()
    
    for template in orchestrator.WORKFLOW_TEMPLATES:
        goal = template['goal_prefix'] + "Sample Subject"
        print(f"Generating DAG for: {template['name']} ({goal})")
        
        nodes = await orchestrator.build_workflow(goal)
        print(f"✅ Nodes generated: {[n.name for n in nodes]}")
        
        if len(nodes) >= 3:
            print(f"✅ DAG structure looks valid")
        else:
            print(f"❌ DAG too short: {len(nodes)} nodes")

if __name__ == "__main__":
    # Test API (requires server running, skip if just testing logic)
    # test_templates_api() 
    
    # Test logic
    asyncio.run(test_template_dag_generation())
