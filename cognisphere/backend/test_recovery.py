import asyncio
import unittest
from unittest.mock import AsyncMock, patch, MagicMock
from agents.base_agent import NegotiationAgent
from services.tinyfish_client import TinyFishClient, TinyFishClientError
from services.recovery_engine import RecoveryStrategy

class TestAutonomousRecovery(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.agent = NegotiationAgent("test-recovery-agent")
        self.mock_client = AsyncMock(spec=TinyFishClient)
        # Mock status callback to avoid real WS calls
        self.agent._on_status_change = AsyncMock()

    @patch("services.recovery_engine.recovery_engine.analyze_failure")
    async def test_recovery_scroll(self, mock_analyze):
        """Test that agent scrolls down if recovery engine suggests it."""
        # 1. Setup mock failure followed by success
        self.mock_client.click_element.side_effect = [
            TinyFishClientError("Element not found"),
            {"status": "success"} # Works after scroll
        ]
        
        # 2. Setup recovery strategy
        mock_analyze.return_value = [{"type": RecoveryStrategy.SCROLL, "direction": "down"}]
        
        # 3. Execute
        task = {
            "url": "https://example.com",
            "actions": [{"type": "click", "selector": "button.hidden"}]
        }
        
        # We need to patch the client creation inside the agent
        with patch("agents.base_agent.TinyFishClient", return_value=self.mock_client):
            result = await self.agent.execute(task)
            
        # 4. Assertions
        self.assertEqual(result["status"], "success")
        self.mock_client.scroll_page.assert_called_with("down") # Verified scroll happened
        self.assertEqual(self.mock_client.click_element.call_count, 2)
        print("\n[SUCCESS] Scroll-based autonomous recovery verified!")

    @patch("services.recovery_engine.recovery_engine.analyze_failure")
    async def test_recovery_alternate_selector(self, mock_analyze):
        """Test that agent tries an alternate selector if suggested."""
        # 1. Setup mock failures
        self.mock_client.click_element.side_effect = [
            TinyFishClientError("Invalid selector"),
            {"status": "success"}
        ]
        
        # 2. Setup recovery strategy
        mock_analyze.return_value = [
            {"type": RecoveryStrategy.ALTERNATE_SELECTOR, "selector": "button#correct", "reason": "Better ID"}
        ]
        
        # 3. Execute
        task = {
            "url": "https://example.com",
            "actions": [{"type": "click", "selector": "button.wrong"}]
        }
        
        with patch("agents.base_agent.TinyFishClient", return_value=self.mock_client):
            result = await self.agent.execute(task)
            
        # 4. Assertions
        self.assertEqual(result["status"], "success")
        # Check that the second call used the new selector
        args, kwargs = self.mock_client.click_element.call_args_list[1]
        self.assertEqual(kwargs["selector"], "button#correct")
        print("[SUCCESS] Selector-based autonomous recovery verified!")

if __name__ == "__main__":
    unittest.main()
