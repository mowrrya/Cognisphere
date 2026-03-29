"""
Agent Manager — Full lifecycle management for AI agents.
Tracks: queued → running → completed / failed / terminated.
Includes execution_time and granular status callbacks.
"""

from typing import Dict, List, Optional, Callable, Any, Awaitable
import uuid
import asyncio
import time
import logging
from services.marketplace import marketplace

logger = logging.getLogger(__name__)

# Type for the async status callback
AgentStatusCallback = Callable[[str, str, int, Optional[Dict]], Awaitable[None]]


class AgentInstance:
    """Represents a running agent instance with full lifecycle tracking."""

    def __init__(self, agent_id: str, name: str, agent_type: str):
        self.agent_id = agent_id
        self.name = name
        self.agent_type = agent_type
        self.status = "queued"
        self.current_step = "Queued for execution"
        self.progress = 0
        self.logs: List[Dict] = []
        self.started_at: Optional[float] = None
        self.completed_at: Optional[float] = None
        self.execution_time: float = 0.0
        self._on_status_change: Optional[AgentStatusCallback] = None

    def set_status_callback(self, callback: AgentStatusCallback):
        """Set an async callback that fires on every status change."""
        self._on_status_change = callback

    async def update(self, status: str, step: str, progress: int, metadata: Dict = None):
        """Update agent state and fire callback."""
        self.status = status
        self.current_step = step
        self.progress = progress

        # Track timing
        if status == "running" and self.started_at is None:
            self.started_at = time.time()
        if status in ("completed", "failed", "terminated"):
            self.completed_at = time.time()
            if self.started_at:
                self.execution_time = self.completed_at - self.started_at

        # Log the update
        self.logs.append({
            "timestamp": time.time(),
            "status": status,
            "step": step,
            "progress": progress,
        })

        # Fire callback for real-time WS broadcast
        if self._on_status_change:
            try:
                await self._on_status_change(status, step, progress, metadata or {})
            except Exception as e:
                logger.warning(f"Status callback error for {self.name}: {e}")

    def to_dict(self) -> Dict:
        return {
            "agent_id": self.agent_id,
            "name": self.name,
            "agent_type": self.agent_type,
            "status": self.status,
            "current_step": self.current_step,
            "progress": self.progress,
            "execution_time": round(self.execution_time, 2),
        }


class AgentManager:
    """
    Manages the lifecycle of AI agents.

    Responsibilities:
    - Spawn agents for task execution (queued state)
    - Execute agents with status callbacks for granular updates
    - Handle agent failures with retry + exponential backoff
    - Track execution timing
    """

    def __init__(self):
        self.agents: Dict[str, AgentInstance] = {}
        self.max_retries = 3
        
        # Self-register agents in the marketplace
        from agents.base_agent import (
            SearchAgent, ExtractionAgent, VerificationAgent,
            NegotiationAgent, RiskScoringAgent, ReportAgent, 
            BatchExtractionAgent, ListReportAgent, ComplianceAgent
        )
        from agents.visual_agent import VisualAgent
        
        # Mapping of implementation classes for easier registration
        self.implementation_map = {
            "search": SearchAgent,
            "extraction": ExtractionAgent,
            "batch_extraction": BatchExtractionAgent,
            "verification": VerificationAgent,
            "compliance": ComplianceAgent,
            "negotiation": NegotiationAgent,
            "risk_scoring": RiskScoringAgent,
            "report": ReportAgent,
            "list_report": ListReportAgent,
            "news": SearchAgent,
            "visual": VisualAgent,
        }
        
        for a_type, cls in self.implementation_map.items():
            # Create a temporary instance to retrieve capabilities
            temp = cls("temp-id")
            marketplace.register_agent(a_type, cls, temp.get_capabilities())

    def spawn_agent(self, name: str, agent_type: str) -> AgentInstance:
        """Create and register a new agent instance in queued state."""
        agent_id = str(uuid.uuid4())
        agent = AgentInstance(agent_id, name, agent_type)
        self.agents[agent_id] = agent
        return agent

    def get_agent(self, agent_id: str) -> Optional[AgentInstance]:
        return self.agents.get(agent_id)

    def get_all_agents(self) -> List[AgentInstance]:
        return list(self.agents.values())

    def terminate_agent(self, agent_id: str) -> bool:
        if agent_id in self.agents:
            # Use sync update for termination
            agent = self.agents[agent_id]
            agent.status = "terminated"
            agent.current_step = "Terminated by user"
            if agent.started_at:
                agent.completed_at = time.time()
                agent.execution_time = agent.completed_at - agent.started_at
            return True
        return False

    async def execute_agent(
        self,
        agent: AgentInstance,
        task: Dict,
        on_status_change: Optional[AgentStatusCallback] = None,
    ) -> Dict:
        """
        Execute an agent's task with retry logic and status callbacks.

        The on_status_change callback fires on every agent step update,
        enabling granular real-time WebSocket broadcasts.
        """
        from agents.base_agent import (
            SearchAgent, ExtractionAgent, VerificationAgent,
            NegotiationAgent, ReportAgent, BatchExtractionAgent,
            ListReportAgent, ComplianceAgent, RiskScoringAgent
        )
        from agents.visual_agent import VisualAgent

        # Wire up the status callback
        if on_status_change:
            agent.set_status_callback(on_status_change)

        # Map agent_type to concrete agent class
        agent_classes = {
            "search": SearchAgent,
            "extraction": ExtractionAgent,
            "batch_extraction": BatchExtractionAgent,
            "verification": VerificationAgent,
            "compliance": ComplianceAgent,
            "negotiation": NegotiationAgent,
            "risk_scoring": RiskScoringAgent,
            "report": ReportAgent,
            "list_report": ListReportAgent,
            "news": SearchAgent,
            "visual": VisualAgent,
        }

        t = agent.agent_type.lower()
        AgentClass = None
        for key, cls in agent_classes.items():
            if key in t:
                AgentClass = cls
                break

        if not AgentClass:
            await agent.update("failed", f"Unknown agent type: {agent.agent_type}", 0)
            return {"status": "failed", "agent_id": agent.agent_id, "error": "Unknown agent type"}

        # Create the real agent and wire the status callback into it
        real_agent = AgentClass(agent.agent_id)

        # Pass the callback so BaseAgent.update_status() can broadcast
        if on_status_change:
            real_agent._on_status_change = on_status_change

        retries = 0
        last_error = None

        while retries < self.max_retries:
            try:
                await agent.update("running", f"Executing: {task.get('name', 'Unknown')}", 5)

                # Execute the real agent — it will call update_status() many times
                result = await real_agent.execute(task, context=task.get("context", {}))

                # Sync final state from real agent back to instance
                await agent.update(
                    real_agent.status,
                    real_agent.current_step,
                    real_agent.progress,
                )

                return {"status": "success", "agent_id": agent.agent_id, "result": result}

            except Exception as e:
                retries += 1
                last_error = f"{type(e).__name__}: {str(e)}"
                logger.exception(f"Agent {agent.name} execution failed (attempt {retries}/{self.max_retries})")
                
                error_msg = f"Retry {retries}/{self.max_retries} — {last_error[:80]}"
                await agent.update(
                    "running",
                    error_msg,
                    0,
                    {"error": last_error, "retry": retries}
                )
                
                if retries >= self.max_retries:
                    await agent.update("failed", f"Failed after {self.max_retries} retries: {last_error[:100]}", 0, {"error": last_error})
                    return {"status": "failed", "agent_id": agent.agent_id, "error": last_error}

                # Exponential backoff
                await asyncio.sleep(2 ** retries)

        await agent.update("failed", f"Failed: {last_error}", 0)
        return {"status": "failed", "agent_id": agent.agent_id, "error": last_error}

    async def execute_speculative(
        self,
        base_name: str,
        agent_type: str,
        branches: List[Dict[str, Any]],
        task_context: Dict[str, Any],
        on_status_change: Optional[AgentStatusCallback] = None,
    ) -> Dict:
        """
        Execute multiple agents in parallel for ambiguous UI elements
        and return the result of the first successful one.
        Cancel all other branches immediately.
        """
        logger.info(f"Starting speculative execution for {len(branches)} branches")

        # Spawn agents for each branch
        instances = []
        for i, branch in enumerate(branches):
            branch_id = branch.get("id", f"branch_{i}")
            name = f"{base_name} [{branch_id}]"
            instance = self.spawn_agent(name, agent_type)
            instances.append((instance, branch))

            # Broadcast speculation start event
            if on_status_change:
                await on_status_change(
                    "running", 
                    f"Speculating path: {branch_id}", 
                    10,
                    {"step_type": "speculate", "branch_id": branch_id, "agent_id": instance.agent_id, "name": name}
                )

        # Create tasks
        pending = []
        task_to_instance = {}
        for instance, branch in instances:
            # Overwrite task payload with branch payload
            branch_task = task_context.copy()
            branch_task["payload"] = branch.get("payload", {})
            
            t = asyncio.create_task(
                self.execute_agent(instance, branch_task, on_status_change)
            )
            pending.append(t)
            task_to_instance[t] = instance

        winning_result = None
        winner_instance = None
        
        # Wait for the first success or all failures
        while pending:
            done, pending_tmp = await asyncio.wait(
                pending, return_when=asyncio.FIRST_COMPLETED
            )
            
            pending = list(pending_tmp)
            
            for t in done:
                try:
                    res = t.result()
                    if res.get("status") == "success":
                        winning_result = res
                        winner_instance = task_to_instance[t]
                        break
                except Exception as e:
                    logger.warning(f"Branch task raised exception: {e}")
            
            if winning_result:
                break

        # Cancel remaining tasks
        for t in pending:
            t.cancel()
            instance = task_to_instance[t]
            if on_status_change:
                await on_status_change(
                    "failed", 
                    "Branch cancelled (another branch succeeded)", 
                    0,
                    {"step_type": "branch_fail", "branch_id": instance.name, "agent_id": instance.agent_id, "name": instance.name}
                )

        if winning_result:
            if on_status_change:
                await on_status_change(
                    "completed", 
                    f"Branch '{winner_instance.name}' succeeded!", 
                    100,
                    {"step_type": "branch_win", "branch_id": winner_instance.name, "agent_id": winner_instance.agent_id, "name": winner_instance.name}
                )
            return winning_result
        else:
            return {"status": "failed", "error": "All speculative branches failed."}
