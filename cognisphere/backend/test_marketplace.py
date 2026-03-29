import asyncio
import uuid
from services.marketplace import marketplace
from services.database import init_db, get_db
from models import AgentHistory

class MockAgent:
    def __init__(self, name):
        self.name = name
    def get_capabilities(self):
        return ["search", "google", "company_lookup"]

async def setup_mock_history():
    """Insert some historical data to influence bidding."""
    print("Setting up mock history...")
    async with get_db() as db:
        # Agent A: Fast and successful
        for _ in range(5):
            db.add(AgentHistory(
                id=str(uuid.uuid4()),
                agent_type="search_pro",
                name="Search Pro",
                status="completed",
                execution_time=2.0
            ))
        
        # Agent B: Slow but successful
        for _ in range(5):
            db.add(AgentHistory(
                id=str(uuid.uuid4()),
                agent_type="search_slow",
                name="Slow Searcher",
                status="completed",
                execution_time=15.0
            ))
            
        # Agent C: Fast but unreliable
        for _ in range(5):
            db.add(AgentHistory(
                id=str(uuid.uuid4()),
                agent_type="search_buggy",
                name="Buggy Fast",
                status="failed",
                execution_time=1.0
            ))
        await db.commit()

async def test_bidding_logic():
    print("\n--- Testing Marketplace Bidding ---")
    
    # 1. Register agents
    marketplace.register_agent("search_pro", MockAgent, ["search", "fast"])
    marketplace.register_agent("search_slow", MockAgent, ["search", "thorough"])
    marketplace.register_agent("search_buggy", MockAgent, ["search", "risky"])
    
    # 2. Add some history
    await setup_mock_history()
    
    # 3. Solicit bids
    async def log_bid(typ, msg, prog, meta=None):
        if typ == "marketplace_bid":
            print(f"  [BID] {meta['agent_type']}: Score={meta['score']}, Success={meta['success_rate']}%, Time={meta['avg_time']}s")

    winner = await marketplace.get_bids("search", on_bid_event=log_bid)
    
    print(f"\nWINNER: {winner}")
    assert winner == "search_pro", "The fastest reliable agent should win"

if __name__ == "__main__":
    asyncio.run(init_db())
    asyncio.run(test_bidding_logic())
