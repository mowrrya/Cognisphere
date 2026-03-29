import logging
import json
import os
import base64
from typing import List, Dict, Any, Optional
from openai import AsyncOpenAI
from dotenv import load_dotenv

load_dotenv()
logger = logging.getLogger(__name__)

class RecoveryStrategy:
    RETRY = "retry"
    SCROLL = "scroll"
    ALTERNATE_SELECTOR = "alternate_selector"
    VISION_CLICK = "vision_click"
    STRATEGY_CHANGE = "strategy_change"

class RecoveryEngine:
    """
    Engine that analyzes agent failures and suggests autonomous recovery strategies.
    Uses LLM for complex reasoning and Vision for coordinate-based recovery.
    """
    def __init__(self):
        self.api_key = os.getenv("OPENAI_API_KEY")
        if not self.api_key or self.api_key == "your_openai_api_key_here":
            logger.warning("OPENAI_API_KEY not set for RecoveryEngine. LLM recovery will be limited.")
            self.client = None
        else:
            self.client = AsyncOpenAI(api_key=self.api_key)
        
        self.model = "gpt-4-turbo-preview"
        self.vision_model = "gpt-4-vision-preview"

    async def analyze_failure(
        self, 
        error_msg: str, 
        selector: Optional[str] = None, 
        page_source: Optional[str] = None, 
        screenshot: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        """
        Analyze a browser action failure and return a prioritized list of recovery strategies.
        """
        strategies = []
        
        # 1. Heuristic-based analysis (Works even without OpenAI)
        error_lower = error_msg.lower()
        
        if "not found" in error_lower or "timeout" in error_lower or "could not find" in error_lower:
            # Suggest a retry first if it's the first failure (this logic is controlled by attempt count in agent)
            strategies.append({
                "type": RecoveryStrategy.RETRY,
                "reason": "Temporary network lag or partial page load"
            })
            
            # Suggest scrolling if the page might be long
            strategies.append({
                "type": RecoveryStrategy.SCROLL,
                "direction": "down",
                "reason": "Element might be below the fold"
            })
            
            # Generic selector simplification heuristic
            if selector and (">" in selector or ":" in selector or "." in selector.split(" ")[-1]):
                simplified = selector.split(" ")[-1] # Just use the last part
                if "." in simplified:
                    simplified = simplified.split(".")[0] # Use just the tag
                
                if simplified and simplified != selector:
                    strategies.append({
                        "type": RecoveryStrategy.ALTERNATE_SELECTOR,
                        "selector": simplified,
                        "reason": "Original selector might be too specific"
                    })
        
        # 2. LLM-based analysis if client is configured
        if self.client:
            llm_strategies = await self._get_llm_strategies(error_msg, selector, page_source, screenshot)
            strategies.extend(llm_strategies)
        
        return strategies

    async def _get_llm_strategies(
        self, 
        error_msg: str, 
        selector: Optional[str], 
        page_source: Optional[str], 
        screenshot: Optional[str] = None
    ) -> List[Dict[str, Any]]:
        """Use LLM to generate recovery strategies."""
        if not self.client:
            return []

        prompt = f"""
You are the Cognisphere Recovery Engine. A web agent action failed.
Error: {error_msg}
Target Selector: {selector}
Page Context (Snippet): {page_source[:2000] if page_source else "None"}

Your goal is to suggest 1-3 specific recovery strategies.
Valid strategy types:
- "retry": Simple retry with backoff.
- "scroll": Scroll "down" or "up" and retry.
- "alternate_selector": Provide a better CSS selector.
- "vision_click": (Only if screenshot provided) Provide {{ "x": int, "y": int }} for coordinate-based click.
- "strategy_change": Suggest a different path (e.g., "Navigate to /contact directly").

Output only a JSON array of strategy objects.
Example: [{{ "type": "alternate_selector", "selector": "button.submit-btn", "reason": "Selector was too specific" }}]
"""
        messages = [{"role": "user", "content": prompt}]
        
        # Add vision support if screenshot exists
        current_model = self.model
        if screenshot:
            current_model = self.vision_model
            messages = [
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": prompt},
                        {
                            "type": "image_url",
                            "image_url": {
                                "url": f"data:image/png;base64,{screenshot}"
                            }
                        }
                    ]
                }
            ]

        try:
            response = await self.client.chat.completions.create(
                model=current_model,
                messages=messages,
                max_tokens=500,
                response_format={"type": "json_object"} if current_model != self.vision_model else None
            )
            
            content = response.choices[0].message.content
            # Vision model might not support response_format="json_object" strictly in all versions, 
            # so we manually parse if needed.
            try:
                data = json.loads(content)
                if isinstance(data, list):
                    return data
                if isinstance(data, dict) and "strategies" in data:
                    return data["strategies"]
                return []
            except:
                # Try to extract JSON from text if it's not pure JSON
                import re
                match = re.search(r"\[.*\]", content, re.DOTALL)
                if match:
                    return json.loads(match.group(0))
                return []

        except Exception as e:
            logger.error(f"RecoveryEngine LLM error: {e}")
            return []

recovery_engine = RecoveryEngine()
