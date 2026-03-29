import asyncio
import sys
import os

# Add backend to path
sys.path.append(os.path.join(os.getcwd(), 'backend'))

from services.orchestrator import OrchestratorEngine

async def verify_intents():
    engine = OrchestratorEngine()
    
    test_cases = [
        "Vendor Verification: Microsoft",
        "Supplier Discovery: Organic Coffee Beans",
        "Compliance Check: Pfizer",
    ]
    
    for goal in test_cases:
        print(f"\nGoal: {goal}")
        parsed = engine.parse_goal(goal)
        print(f"Intent: {parsed['intent']}")
        print(f"Subject: {parsed['subject']}")
        
        nodes = engine.build_workflow(goal)
        print(f"Workflow: {[n.name for n in nodes]}")

if __name__ == "__main__":
    if sys.platform == 'win32':
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    asyncio.run(verify_intents())
