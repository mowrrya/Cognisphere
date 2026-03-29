"""
Visual Agent — Uses visual UI understanding for navigation.
Pipeline:
1. Screenshot page
2. (Mocked) Vision Model processing
3. Element Coordinate detection
4. TinyFish Coordinate Click
"""

import asyncio
import logging
from typing import Dict, Any, List

from agents.base_agent import BaseAgent
from services.tinyfish_client import TinyFishClient

logger = logging.getLogger(__name__)


class VisualAgent(BaseAgent):
    """
    Agent capable of visual UI understanding and speculative execution logging.
    Navigates websites using coordinates rather than strict CSS selectors.
    """

    def __init__(self, agent_id: str, name: str = "Visual Navigation Agent"):
        super().__init__(agent_id, name, "visual")
        self.client = TinyFishClient()

    def get_capabilities(self) -> list:
        return ["visual_navigation", "screenshot", "coordinate_clicks"]

    async def execute(
        self, task: Dict[str, Any], context: Dict[str, Any] = None
    ) -> Dict[str, Any]:
        """Execute visual navigation using TinyFish goal-based API."""
        context = context or {}
        target_url = task.get("payload", {}).get("url", task.get("url", "https://google.com"))
        target_action = task.get("payload", {}).get("action", task.get("subject", "explore site"))
        
        # Compose visual goal
        visual_goal = (
            f"Navigate to {target_url} and explore the page visually. "
            f"Focus on the following action/intent: {target_action}. "
            "Take screenshots of key UI elements and describe the layout."
        )

        await self.update_status("running", f"Starting visual navigation on {target_url}", 10)

        # Execute using streaming for real-time updates and screenshots
        async def on_tinyfish_event(event):
            if event.type == "THINKING":
                await self.update_status("running", f"Thinking: {event.data.get('message', 'Analyzing UI...')}", self.progress + 5)
            elif event.type == "ACTION":
                await self.update_status("running", f"Visual Action: {event.data.get('action', 'Interacting...')}", self.progress + 10)

        try:
            result = await self.client.run_with_stream(
                url=target_url,
                goal=visual_goal,
                on_event=on_tinyfish_event
            )

            if result.get("status") == "success":
                await self.update_status("completed", "Visual navigation successful", 100)
                return {
                    "status": "success",
                    "url": target_url,
                    "result": result.get("result"),
                    "screenshots": result.get("screenshots", [])
                }
            else:
                error_msg = result.get("error", "Unknown visual navigation error")
                await self.update_status("failed", f"Visual navigation failed: {error_msg}", 0)
                return {"status": "failed", "error": error_msg}

        except Exception as e:
            logger.exception(f"VisualAgent failed: {e}")
            await self.update_status("failed", f"Agent Error: {str(e)}", 0)
            return {"status": "failed", "error": str(e)}
