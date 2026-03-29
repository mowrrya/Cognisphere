"""
Marketplace Service — Decentralized task allocation for AI agents.
Agents bid based on skill match, historical success, and speed.
"""

import logging
import asyncio
import time
from typing import Dict, List, Any, Optional, Type
from sqlalchemy import select, func
from services.database import get_db
from models import AgentHistory

logger = logging.getLogger(__name__)

class MarketplaceService:
    """
    Manages agent registration and competitive bidding.
    """

    def __init__(self):
        self.agent_registry: Dict[str, Dict[str, Any]] = {}
        # Format: { "agent_type": { "class": AgentClass, "capabilities": ["..."] } }

    def register_agent(self, agent_type: str, agent_class: Type, capabilities: List[str]):
        """Register an agent's capabilities in the marketplace."""
        self.agent_registry[agent_type] = {
            "class": agent_class,
            "capabilities": capabilities,
            "agent_type": agent_type
        }
        logger.info(f"Marketplace: Registered agent '{agent_type}' with {len(capabilities)} capabilities")

    async def get_bids(self, requirement: str, on_bid_event: Optional[callable] = None) -> Optional[str]:
        """
        Find the best agent for a task requirement.
        Requirement can be an agent_type or a skill keyword.
        """
        logger.info(f"Marketplace: Soliciting bids for '{requirement}'...")
        
        # 1. Identity potential candidates
        candidates = []
        for a_type, meta in self.agent_registry.items():
            # Match by type or keyword in capabilities
            if requirement.lower() in a_type.lower() or any(requirement.lower() in cap.lower() for cap in meta["capabilities"]):
                candidates.append(a_type)

        if not candidates:
            logger.warning(f"Marketplace: No candidates found for '{requirement}'")
            return None

        bids = []
        async with get_db() as db:
            for c_type in candidates:
                # 2. Fetch historical performance metrics
                # Success Rate
                success_query = select(
                    func.count().label("total"),
                    func.sum(AgentHistory.status == "completed").label("successes")
                ).where(AgentHistory.agent_type == c_type)
                
                res = await db.execute(success_query)
                stats = res.fetchone()
                
                total = stats[0] if stats else 0
                successes = stats[1] if stats and stats[1] is not None else 0
                success_rate = (successes / total) if total > 0 else 0.8 # Default 80% for new agents
                
                # Execution Time
                time_query = select(func.avg(AgentHistory.execution_time)).where(
                    AgentHistory.agent_type == c_type,
                    AgentHistory.status == "completed"
                )
                time_res = await db.execute(time_query)
                avg_time = time_res.scalar() or 5.0 # Default 5s
                
                # 3. Calculate Bid Score (0-100)
                # Weights: Success (50%), Speed (30%), Skill Match (20%)
                reliability_score = success_rate * 50
                speed_score = max(0, (20 - avg_time) / 20) * 30 # Reward faster execution
                skill_bonus = 20 if requirement.lower() in c_type.lower() else 10
                
                total_score = reliability_score + speed_score + skill_bonus
                
                bid = {
                    "agent_type": c_type,
                    "score": round(total_score, 2),
                    "success_rate": round(success_rate * 100, 1),
                    "avg_time": round(avg_time, 2)
                }
                bids.append(bid)
                
                # Emit bid event for UI
                if on_bid_event:
                    await on_bid_event("marketplace_bid", f"Agent {c_type} bid {bid['score']} (Reliability: {bid['success_rate']}%)", 0, bid)

                # Simulated deliberation
                await asyncio.sleep(0.3)

        # 4. Select winner
        bids.sort(key=lambda x: x["score"], reverse=True)
        winner = bids[0]["agent_type"]
        
        if on_bid_event:
            await on_bid_event("completed", f"Marketplace winner: {winner}", 100, {"winner": winner, "all_bids": bids})
            
        logger.info(f"Marketplace: Winner for '{requirement}' is {winner} (Score: {bids[0]['score']})")
        return winner

# Global instance
marketplace = MarketplaceService()
