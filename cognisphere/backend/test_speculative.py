import asyncio
import logging
import sys

from services.agent_manager import AgentManager

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")

async def mock_status_callback(status, step, progress, metadata=None):
    print(f"WS EVENT -> status: {status}, step: {step}, metadata: {metadata}")

async def run_test():
    manager = AgentManager()
    
    # Let's test standard execution first
    print("\n--- Testing Standard Visual Agent ---")
    visual_agent = manager.spawn_agent("TestVisual", "visual")
    res1 = await manager.execute_agent(
        visual_agent, 
        {"name": "Find login button"},
        on_status_change=mock_status_callback
    )
    print(f"Visual Agent Result: {res1}")

    # Now let's test speculative branching
    print("\n--- Testing Speculative Execution ---")
    branches = [
        {"id": "branch_A", "payload": {"target": "Login Button Alpha"}},
        {"id": "branch_B", "payload": {"target": "Vendor Portal Beta"}},
        {"id": "branch_C", "payload": {"target": "SSO Login Gamma"}}
    ]
    
    # We will use 'search' agent as a mock since it just returns success quickly
    # but we can pass payload. Wait, search agent actually hits google. 
    # Let's just use 'visual' agent for branches too.
    
    res2 = await manager.execute_speculative(
        base_name="SpeculativeLogin",
        agent_type="visual",
        branches=branches,
        task_context={"name": "Ambiguous Login Step"},
        on_status_change=mock_status_callback
    )
    
    print(f"\nSpeculative Result: {res2}")

if __name__ == "__main__":
    if sys.platform == 'win32':
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    asyncio.run(run_test())
