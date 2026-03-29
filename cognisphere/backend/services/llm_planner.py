import os
import json
import logging
from typing import List, Dict, Any
from openai import AsyncOpenAI
from dotenv import load_dotenv

load_dotenv()
logger = logging.getLogger(__name__)

class LLMPlanner:
    """
    Goal Planner using LLM to decompose natural language goals into task sequences.
    """
    def __init__(self):
        self.api_key = os.getenv("OPENAI_API_KEY")
        if not self.api_key or self.api_key == "your_openai_api_key_here":
            logger.warning("OPENAI_API_KEY not set or invalid. LLM Planning will be disabled.")
            self.client = None
        else:
            self.client = AsyncOpenAI(api_key=self.api_key)
        
        self.model = "gpt-4-turbo-preview"  # Using a recent model for better reasoning

    async def plan_workflow(self, goal: str) -> List[str]:
        """
        Generate a list of task identifiers for a given goal.
        Returns empty list if planning fails or client is not configured.
        """
        if not self.client:
            # Fallback for common goals
            goal_lower = goal.lower()
            if "verify" in goal_lower or "verification" in goal_lower or "check" in goal_lower:
                return ["search", "extract", "verify", "report"]
            if "supplier" in goal_lower or "discovery" in goal_lower or "find" in goal_lower:
                return ["search", "batch_extract", "list_report"]
            if "compliance" in goal_lower or "audit" in goal_lower:
                return ["search", "extract", "compliance_check", "report"]
            if "competitors" in goal_lower or "market" in goal_lower:
                return ["search", "batch_extract", "list_report"]
            
            # Catch-all default
            return ["search", "extract", "report"]

        prompt = f"""
You are the Cognisphere AI Planner. Your job is to decompose a user's high-level goal into a sequence of specialized agent tasks.

Available Tasks:
- "search": Look up information on search engines.
- "extract": Visit a website and extract structured company/entity data.
- "batch_extract": Visit multiple websites to extract leads/contact info.
- "verify": Check registration status against government/public databases.
- "compliance_check": Check for regulatory violations, penalties, or license status.
- "negotiate": Handle interactive web elements or multi-step form fills.
- "report": Generate a comprehensive analytic report.
- "list_report": Generate a tabular list-based report for multiple entities.

User Goal: {goal}

Reason through the steps required. Then, provide the task sequence as a JSON object with a "tasks" key.
Example: {{ "tasks": ["search", "extract", "verify", "report"] }}

Output only the JSON.
"""
        try:
            response = await self.client.chat.completions.create(
                model=self.model,
                messages=[
                    {"role": "system", "content": "You are a helpful assistant that outputs only JSON."},
                    {"role": "user", "content": prompt}
                ],
                response_format={"type": "json_object"}
            )
            
            content = response.choices[0].message.content
            data = json.loads(content)
            tasks = data.get("tasks", [])
            
            # Validation: Ensure all tasks are valid
            valid_tasks = ["search", "extract", "batch_extract", "verify", "compliance_check", "negotiate", "report", "list_report"]
            filtered_tasks = [t for t in tasks if t in valid_tasks]
            
            logger.info(f"LLM Planner generated sequence for '{goal}': {filtered_tasks}")
            return filtered_tasks

        except Exception as e:
            logger.error(f"LLM Planning error: {e}")
            return []
