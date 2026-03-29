import asyncio
import logging
import sys

from services.agent_manager import AgentManager

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")

async def mock_status_callback(status, step, progress, metadata=None):
    print(f"WS EVENT -> status: {status}, step: {step}, metadata: {metadata}")

async def run_integration_tests():
    manager = AgentManager()
    
    # Test batch extraction agent
    print("\n--- Testing BatchExtractionAgent ---")
    batch_ext = manager.spawn_agent("TestBatch", "batch_extraction")
    res1 = await manager.execute_agent(
        batch_ext, 
        {"urls": ["https://example.com"]},
        on_status_change=mock_status_callback
    )
    print(f"BatchExtraction Result: {res1['status']}")

    # Test list report agent
    print("\n--- Testing ListReportAgent ---")
    list_rep = manager.spawn_agent("TestList", "list_report")
    res2 = await manager.execute_agent(
        list_rep, 
        {},
        on_status_change=mock_status_callback
    )
    print(f"ListReport Result: {res2['status']}")
    
    # Test compliance agent
    print("\n--- Testing ComplianceAgent ---")
    comp = manager.spawn_agent("TestCompliance", "compliance")
    res3 = await manager.execute_agent(
        comp, 
        {"company_name": "OpenAI"},
        on_status_change=mock_status_callback
    )
    print(f"Compliance Result: {res3['status']}")

if __name__ == "__main__":
    if sys.platform == 'win32':
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    asyncio.run(run_integration_tests())
