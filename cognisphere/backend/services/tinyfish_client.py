"""
TinyFish Web Agent API Client — CORRECT goal-based implementation.

The TinyFish API is a goal-based autonomous web agent API, NOT a low-level
browser control API. You give it a URL + a natural language 'goal', and
TinyFish's own AI agent handles all browser automation automatically.

Endpoints used:
  POST /run        — synchronous execution, returns final result
  POST /run-sse    — streaming execution with live SSE events
  POST /run-async  — async job creation, poll with GET /run/{id}
  GET  /run/{id}   — poll async run status

No mock data. All calls go to the real TinyFish API.
"""

import os
import asyncio
import logging
import httpx
import json
from typing import Dict, Any, Optional, Callable, Awaitable, List
from datetime import datetime
from dotenv import load_dotenv

load_dotenv()
logger = logging.getLogger(__name__)

TINYFISH_BASE_URL = "https://agent.tinyfish.ai/v1/automation"


class TinyFishClientError(Exception):
    """Raised on TinyFish API errors."""
    pass


class TinyFishSSEEvent:
    """Parsed SSE event from a /run-sse stream."""

    def __init__(self, event_type: str, data: Dict[str, Any]):
        self.type = event_type          # e.g. "THINKING", "ACTION", "COMPLETE", "ERROR"
        self.data = data
        self.timestamp = datetime.utcnow().isoformat()

    def __repr__(self):
        return f"TinyFishSSEEvent(type={self.type!r}, data={self.data!r})"


class TinyFishClient:
    """
    Client for the TinyFish Web Agent API.

    Usage pattern:
        client = TinyFishClient()
        result = await client.run(url="https://example.com", goal="Extract the company name and email")

    Or with streaming:
        async def on_event(event: TinyFishSSEEvent):
            print(event.type, event.data)
        result = await client.run_with_stream(url, goal, on_event)
    """

    def __init__(self, api_key: str = None):
        self.api_key = api_key or os.getenv("TINYFISH_API_KEY", "")
        if not self.api_key:
            raise TinyFishClientError(
                "TINYFISH_API_KEY is not set. Set it in .env or pass it to TinyFishClient()."
            )
        self.base_url = TINYFISH_BASE_URL
        self.headers = {
            "X-API-Key": self.api_key,
            "Content-Type": "application/json",
        }
        # Track all actions taken during a session for replay
        self.action_history: List[Dict[str, Any]] = []

    # ─────────────────────── Synchronous Run ───────────────────────

    async def run(
        self,
        url: str,
        goal: str,
        schema: Optional[Dict] = None,
        max_steps: int = 20,
        timeout: float = 120.0,
    ) -> Dict[str, Any]:
        """
        Run a synchronous web agent task. Blocks until completion.

        Args:
            url: Starting URL for the agent
            goal: Natural language description of what to accomplish
            schema: Optional JSON schema for structured output
            max_steps: Max browser actions the agent may take
            timeout: HTTP timeout in seconds

        Returns:
            dict with keys: status, result, steps, error
        """
        logger.info(f"[TinyFish] run() — url={url!r}, goal={goal[:80]!r}")
        payload: Dict[str, Any] = {
            "url": url,
            "goal": goal,
            "max_steps": max_steps,
        }
        if schema:
            payload["schema"] = schema

        async with httpx.AsyncClient(headers=self.headers, timeout=timeout) as client:
            try:
                resp = await client.post(f"{self.base_url}/run", json=payload)
                resp.raise_for_status()
                data = resp.json()
                logger.info(f"[TinyFish] run() completed — status={data.get('status')}")
                self._record_action("run", url, goal, data)
                return data
            except httpx.HTTPStatusError as e:
                body = e.response.text[:500]
                logger.error(f"[TinyFish] run() HTTP error {e.response.status_code}: {body}")
                raise TinyFishClientError(f"TinyFish API error {e.response.status_code}: {body}")
            except httpx.RequestError as e:
                logger.error(f"[TinyFish] run() network error: {e}")
                raise TinyFishClientError(f"TinyFish network error: {e}")

    # ─────────────────────── Streaming Run (SSE) ───────────────────────

    async def run_with_stream(
        self,
        url: str,
        goal: str,
        on_event: Optional[Callable[[TinyFishSSEEvent], Awaitable[None]]] = None,
        schema: Optional[Dict] = None,
        max_steps: int = 20,
        timeout: float = 180.0,
    ) -> Dict[str, Any]:
        """
        Run a web agent task with real-time SSE streaming.

        Fires on_event callback for EVERY event (THINKING, ACTION, COMPLETE, ERROR).
        Returns the final result dict when complete.

        Args:
            url: Starting URL for the agent
            goal: Natural language goal
            on_event: Async callback(TinyFishSSEEvent) fired on each event
            schema: Optional JSON schema for structured output
            max_steps: Max browser actions
            timeout: HTTP timeout in seconds

        Returns:
            dict with final result
        """
        logger.info(f"[TinyFish] run_with_stream() — url={url!r}, goal={goal[:80]!r}")
        payload: Dict[str, Any] = {
            "url": url,
            "goal": goal,
            "max_steps": max_steps,
        }
        if schema:
            payload["schema"] = schema

        final_result: Dict[str, Any] = {"status": "unknown", "result": None}
        events_received = 0
        screenshots: List[str] = []

        try:
            async with httpx.AsyncClient(
                headers=self.headers,
                timeout=httpx.Timeout(timeout, connect=30.0),
            ) as client:
                async with client.stream("POST", f"{self.base_url}/run-sse", json=payload) as resp:
                    if resp.status_code >= 400:
                        body = await resp.aread()
                        raise TinyFishClientError(
                            f"TinyFish SSE error {resp.status_code}: {body[:500].decode('utf-8', errors='replace')}"
                        )

                    async for line in resp.aiter_lines():
                        line = line.strip()
                        if not line:
                            continue

                        # SSE format: "data: {...}" or "event: type\ndata: {...}"
                        if line.startswith("data:"):
                            raw_data = line[5:].strip()
                            if raw_data == "[DONE]":
                                break

                            try:
                                data = json.loads(raw_data)
                            except json.JSONDecodeError:
                                logger.debug(f"[TinyFish] Non-JSON SSE line: {raw_data[:100]}")
                                continue

                            events_received += 1
                            event_type = data.get("type", "UNKNOWN")
                            event = TinyFishSSEEvent(event_type, data)

                            # Track screenshots for replay
                            if data.get("screenshot"):
                                screenshots.append({
                                    "timestamp": event.timestamp,
                                    "action": data.get("action", event_type),
                                    "screenshot": data["screenshot"],
                                })

                            # Extract final result
                            if event_type in ("COMPLETE", "COMPLETED"):
                                final_result = {
                                    "status": "success",
                                    "result": data.get("result") or data.get("output") or data,
                                    "run_id": data.get("run_id", ""),
                                    "steps": data.get("steps", events_received),
                                    "screenshots": screenshots,
                                }
                            elif event_type == "ERROR":
                                final_result = {
                                    "status": "error",
                                    "error": data.get("message", "Unknown TinyFish error"),
                                    "screenshots": screenshots,
                                }

                            # Fire the callback
                            if on_event:
                                try:
                                    await on_event(event)
                                except Exception as cb_err:
                                    logger.warning(f"[TinyFish] on_event callback error: {cb_err}")

        except TinyFishClientError:
            raise
        except httpx.RequestError as e:
            logger.error(f"[TinyFish] run_with_stream() network error: {e}")
            raise TinyFishClientError(f"TinyFish network error: {e}")

        logger.info(
            f"[TinyFish] run_with_stream() done — events={events_received}, "
            f"status={final_result.get('status')}"
        )
        self._record_action("run_with_stream", url, goal, final_result)
        return final_result

    # ─────────────────────── Async Run ───────────────────────

    async def run_async(
        self,
        url: str,
        goal: str,
        schema: Optional[Dict] = None,
        max_steps: int = 20,
    ) -> str:
        """
        Start an async run. Returns run_id for polling.
        """
        logger.info(f"[TinyFish] run_async() — url={url!r}")
        payload: Dict[str, Any] = {"url": url, "goal": goal, "max_steps": max_steps}
        if schema:
            payload["schema"] = schema

        async with httpx.AsyncClient(headers=self.headers, timeout=30.0) as client:
            resp = await client.post(f"{self.base_url}/run-async", json=payload)
            resp.raise_for_status()
            data = resp.json()
            run_id = data.get("run_id") or data.get("id") or ""
            logger.info(f"[TinyFish] run_async() started — run_id={run_id!r}")
            return run_id

    async def get_run(self, run_id: str, timeout: float = 30.0) -> Dict[str, Any]:
        """Poll status of an async run."""
        async with httpx.AsyncClient(headers=self.headers, timeout=timeout) as client:
            resp = await client.get(f"{self.base_url}/run/{run_id}")
            resp.raise_for_status()
            return resp.json()

    async def wait_for_run(
        self,
        run_id: str,
        poll_interval: float = 3.0,
        max_wait: float = 300.0,
    ) -> Dict[str, Any]:
        """Poll an async run until completion."""
        elapsed = 0.0
        while elapsed < max_wait:
            data = await self.get_run(run_id)
            status = data.get("status", "")
            if status in ("COMPLETED", "FAILED", "CANCELLED", "completed", "failed"):
                return data
            await asyncio.sleep(poll_interval)
            elapsed += poll_interval
        raise TinyFishClientError(f"Run {run_id} timed out after {max_wait}s")

    # ─────────────────────── Internal helpers ───────────────────────

    def _record_action(self, action_type: str, url: str, goal: str, result: Dict):
        """Record an action for replay history."""
        self.action_history.append({
            "timestamp": datetime.utcnow().isoformat(),
            "action": action_type,
            "url": url,
            "goal": goal[:100],
            "status": result.get("status", "unknown"),
        })
