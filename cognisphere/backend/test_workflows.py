import asyncio
import logging
import sys
from services.orchestrator import OrchestratorEngine

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")

async def run_tests():
    engine = OrchestratorEngine()
    
    # 1. Supplier Discovery Workflow
    print("\n--- Testing discover intent ---")
    dag1 = engine.build_workflow("discover suppliers for organic coffee beans")
    print(f"DAG1 (discover) -> {[n.name for n in dag1]}")
    
    # 2. Compliance Check Workflow
    print("\n--- Testing compliance intent ---")
    dag2 = engine.build_workflow("compliance check for OpenAI")
    print(f"DAG2 (compliance) -> {[n.name for n in dag2]}")
    
    # 3. Vendor Verification Workflow
    print("\n--- Testing verify intent ---")
    dag3 = engine.build_workflow("verify vendor Microsoft")
    print(f"DAG3 (verify) -> {[n.name for n in dag3]}")

if __name__ == "__main__":
    if sys.platform == 'win32':
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    asyncio.run(run_tests())
