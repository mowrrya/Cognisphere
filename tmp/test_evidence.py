import asyncio
import os
import json
from services.tinyfish_client import TinyFishClient
from agents.base_agent import ExtractionAgent

async def test_evidence():
    client = TinyFishClient()
    agent = ExtractionAgent("test_agent")
    
    # Test on a simple page
    url = "https://example.com"
    print(f"Testing evidence capture on {url}...")
    
    # Normally we'd use the agent's execute, but let's test the helper directly
    try:
        # We need a selector that exists on example.com
        # h1 should be there
        evidence = await agent.capture_evidence(client, "h1", "Example Domain")
        if evidence:
            print("Successfully captured evidence!")
            print(f"URL: {evidence['url']}")
            print(f"Timestamp: {evidence['timestamp']}")
            print(f"Bounding Box: {evidence['box']}")
            print(f"Screenshot length: {len(evidence['screenshot'])}")
        else:
            print("Failed to capture evidence (returned None)")
    except Exception as e:
        print(f"Error during evidence capture: {e}")

if __name__ == "__main__":
    asyncio.run(test_evidence())
