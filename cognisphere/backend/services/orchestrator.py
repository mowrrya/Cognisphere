"""
Orchestrator Engine — Goal parser, DAG builder, and async execution engine.
Supports task queue, parallel execution of independent nodes, and real-time status callbacks.
"""

from typing import List, Dict, Any, Optional, Callable, Awaitable
import uuid
import asyncio
import time
import logging
from datetime import datetime

from services.marketplace import marketplace

logger = logging.getLogger(__name__)


class TaskNode:
    """A node in the workflow DAG with full lifecycle tracking."""

    def __init__(self, task_id: str, name: str, agent_type: str, dependencies: List[str] = None):
        self.task_id = task_id
        self.name = name
        self.agent_type = agent_type
        self.dependencies = dependencies or []
        self.status = "pending"
        self.result: Optional[Dict] = None
        self.error: Optional[str] = None
        self.started_at: Optional[float] = None
        self.completed_at: Optional[float] = None
        self.execution_time: float = 0.0

    def to_dict(self) -> Dict[str, Any]:
        return {
            "task_id": self.task_id,
            "name": self.name,
            "agent_type": self.agent_type,
            "dependencies": self.dependencies,
            "status": self.status,
            "execution_time": round(self.execution_time, 2),
            "error": self.error,
        }


class OrchestratorEngine:
    """
    Converts natural language goals into structured DAG workflows.

    Pipeline:
    1. Parse the goal into components (intent + subject)
    2. Determine required tasks from templates
    3. Build dependency graph (DAG)
    4. Assign agents to tasks
    """

    GOAL_TEMPLATES = {
        "verify": ["search", "extract", "verify", "risk_scoring", "report"],
        "research": ["search", "extract", "report"],
        "monitor": ["search", "extract", "verify"],
        "compare": ["search", "extract", "extract", "report"],
        "audit": ["search", "extract", "verify", "risk_scoring", "report"],
        "investigate": ["search", "extract", "verify", "risk_scoring", "report"],
        "check": ["search", "extract", "verify", "risk_scoring", "report"],
        "discover": ["search", "batch_extract", "list_report"],
        "compliance": ["search", "compliance_check", "report"],
        "vendor_verification": ["search", "extract", "verify", "risk_scoring", "report"],
        "supplier_discovery": ["search", "batch_extract", "list_report"],
        "compliance_check": ["search", "compliance_check", "report"],
        "report": ["search", "extract", "verify", "risk_scoring", "report"],
        "intelligence": ["search", "extract", "news", "verify", "risk_scoring", "report"],
        "deep_research": ["search", "extract", "news", "verify", "risk_scoring", "report"],
        "unified_intelligence": ["search", "extract", "news", "verify", "risk_scoring", "report"],
        "market_research": ["search", "batch_extract", "news", "list_report"],
    }

    WORKFLOW_TEMPLATES = [
        {
            "id": "vendor_verification",
            "name": "Vendor Verification",
            "description": "Comprehensive check of a vendor's registry status, news sentiment, and professional profiles.",
            "icon": "ShieldCheck",
            "intent": "vendor_verification",
            "estimated_time": "2-3 mins",
            "goal_prefix": "Verify vendor "
        },
        {
            "id": "supplier_discovery",
            "name": "Supplier Discovery",
            "description": "Find and extract multiple leads/suppliers for a specific category or product.",
            "icon": "Search",
            "intent": "supplier_discovery",
            "estimated_time": "1-2 mins",
            "goal_prefix": "Find suppliers for "
        },
        {
            "id": "compliance_check",
            "name": "Compliance Check",
            "description": "Check if a company adheres to specific regulatory or internal compliance requirements.",
            "icon": "Activity",
            "intent": "compliance_check",
            "estimated_time": "3-5 mins",
            "goal_prefix": "Perform compliance check on "
        },
        {
            "id": "market_research",
            "name": "Market Research",
            "description": "Gather media sentiment and batch extract industry leaders for a specific niche.",
            "icon": "BarChart3",
            "intent": "market_research",
            "estimated_time": "5-8 mins",
            "goal_prefix": "Conduct market research on "
        }
    ]

    TASK_DEFINITIONS = {
        "search": {"name": "Search Target", "agent_type": "search"},
        "extract": {"name": "Extract Entity Data", "agent_type": "extraction"},
        "batch_extract": {"name": "Batch Extract Leads", "agent_type": "batch_extraction"},
        "verify": {"name": "Verify Registration", "agent_type": "verification"},
        "compliance_check": {"name": "Compliance Check", "agent_type": "compliance"},
        "negotiate": {"name": "Handle Interactions", "agent_type": "negotiation"},
        "news": {"name": "Media Monitoring", "agent_type": "news"},
        "risk_scoring": {"name": "AI Risk Scoring", "agent_type": "risk_scoring"},
        "report": {"name": "Generate Report", "agent_type": "report"},
        "list_report": {"name": "Generate List Report", "agent_type": "list_report"},
    }

    def parse_goal(self, goal: str) -> Dict[str, Any]:
        """Parse a natural language goal into structured intent."""
        goal_lower = goal.lower()
        intent = "verify"  # default

        for key in ["vendor verification", "supplier discovery", "compliance check", "deep research", "unified intelligence"]:
            if key in goal_lower:
                intent = key.replace(" ", "_")
                break

        if intent == "verify": # fall back to template search if not specific
            for key in self.GOAL_TEMPLATES:
                if key in goal_lower:
                    intent = key
                    break

        # Extract subject (everything after the action word)
        subject = goal
        for key in self.GOAL_TEMPLATES:
            if key in goal_lower:
                parts = goal_lower.split(key, 1)
                if len(parts) > 1:
                    subject = parts[1].strip().strip(":").strip()
                break

        # Clean up common prefixes
        for prefix in ["vendor", "company", "the", "a", "an"]:
            if subject.lower().startswith(prefix + " "):
                subject = subject[len(prefix) + 1:].strip()
            if subject.lower().startswith(prefix + ":"):
                subject = subject[len(prefix) + 1:].strip()

        return {"intent": intent, "subject": subject, "original_goal": goal}

    async def build_workflow(self, goal: str) -> List[TaskNode]:
        """
        Build a workflow DAG from a natural language goal.
        Uses Reusable workflows from DB first, then LLM Planner, falling back to templates.
        """
        from services.llm_planner import LLMPlanner
        from services.database import get_db
        from models import ReusableWorkflow
        from sqlalchemy import select
        from services.memory_graph import memory_graph
        from models import WorkflowHistory, AgentHistory, ExecutionLog, Report
        from services.analytics_service import analytics_service
        from services.marketplace import marketplace
        
        task_types = []
        
        # 1. Check for reusable workflow matches in DB
        try:
            async with get_db() as db:
                result = await db.execute(select(ReusableWorkflow).where(ReusableWorkflow.goal_pattern == goal))
                reusable = result.scalar_one_or_none()
                if reusable:
                    logger.info(f"Using reusable workflow for '{goal}': {reusable.task_list}")
                    task_types = reusable.task_list
                    reusable.use_count += 1
                    reusable.last_used = datetime.utcnow()
                    await db.commit()
                else:
                    # 2. Try LLM Planning
                    planner = LLMPlanner()
                    task_types = await planner.plan_workflow(goal)
                    
                    if task_types:
                        # 3. Store newly generated workflow for reuse
                        new_reusable = ReusableWorkflow(
                            id=str(uuid.uuid4()),
                            goal_pattern=goal,
                            task_list=task_types,
                            use_count=1
                        )
                        db.add(new_reusable)
                        await db.commit()
                        logger.info(f"Stored new reusable workflow for '{goal}'")
        except Exception as e:
            logger.warning(f"Database error in build_workflow: {e}")

        # 4. Fallback to templates if everything else fails
        if not task_types:
            parsed = self.parse_goal(goal)
            intent = parsed["intent"]
            task_types = self.GOAL_TEMPLATES.get(intent, ["search", "extract", "report"])

        nodes: List[TaskNode] = []
        prev_id = None

        for task_type in task_types:
            task_def = self.TASK_DEFINITIONS[task_type]
            task_id = str(uuid.uuid4())
            
            # Reports should depend on ALL previous tasks to synthesize everything
            if task_type in ["report", "list_report"]:
                dependencies = [n.task_id for n in nodes]
            else:
                dependencies = [prev_id] if prev_id else []
                
            node = TaskNode(
                task_id=task_id,
                name=task_def["name"],
                agent_type=task_def["agent_type"],
                dependencies=dependencies,
            )
            nodes.append(node)
            prev_id = task_id

        return nodes

    def get_ready_tasks(self, nodes: List[TaskNode]) -> List[TaskNode]:
        """Get tasks that are ready to execute (all dependencies met)."""
        completed_ids = {n.task_id for n in nodes if n.status == "completed"}
        return [
            n
            for n in nodes
            if n.status == "pending" and all(d in completed_ids for d in n.dependencies)
        ]

    def is_complete(self, nodes: List[TaskNode]) -> bool:
        """Check if all nodes are done (completed or failed)."""
        return all(n.status in ("completed", "failed") for n in nodes)

    def has_failure(self, nodes: List[TaskNode]) -> bool:
        """Check if any node has failed."""
        return any(n.status == "failed" for n in nodes)


# ─────────────────────────── Status callback type ───────────────────────────

StatusCallback = Callable[[Dict[str, Any]], Awaitable[None]]


class ExecutionEngine:
    """
    Async execution engine that runs a workflow DAG.

    Features:
    - asyncio.Queue task queue
    - DAG-aware parallel execution of independent nodes
    - Status callback for granular real-time updates
    - Failure recovery with context propagation
    """

    def __init__(self, on_status_change: Optional[StatusCallback] = None):
        self.on_status_change = on_status_change
        self.orchestrator = OrchestratorEngine()
        self.task_queue: asyncio.Queue = asyncio.Queue()
        self.agent_results: Dict[str, Dict] = {}

    async def _notify(self, update: Dict[str, Any]):
        """Fire the status callback if set."""
        if self.on_status_change:
            try:
                await self.on_status_change(update)
            except Exception as e:
                logger.warning(f"Status callback error: {e}")

    async def _execute_node(
        self,
        node: TaskNode,
        subject: str,
        pipeline_context: Dict[str, Any],
    ):
        """Execute a single DAG node via the AgentManager."""
        from services.agent_manager import AgentManager

        manager = AgentManager()
        node.status = "running"
        node.started_at = time.time()

        # Broadcast agent start
        await self._notify({
            "type": "agent_update",
            "agent_id": node.task_id,
            "agent_name": node.name,
            "agent_type": node.agent_type,
            "status": "running",
            "current_step": f"Starting {node.name}...",
            "progress_percentage": 0,
            "execution_time": 0.0,
        })

        # Build task payload with context from prior agents
        task = {"name": node.name, "subject": subject, "context": dict(pipeline_context)}

        # Agent results are stored as raw dicts (direct return from agent.execute())
        # because execute_agent() unpacks them: self.agent_results[key] = result (the actual dict)
        if node.agent_type == "extraction":
            search_res = self.agent_results.get("search_result", {})
            search_urls = search_res.get("urls", [])
            if search_urls:
                task["url"] = search_urls[0]
                pipeline_context["urls"] = search_urls

        if node.agent_type in ("verification", "compliance"):
            task["company_name"] = subject

        if node.agent_type == "risk_scoring":
            pipeline_context["search_result"] = self.agent_results.get("search_result", {})
            pipeline_context["extraction_result"] = self.agent_results.get("extraction_result", {})
            pipeline_context["verification_result"] = self.agent_results.get("verification_result", {})
            task["context"] = dict(pipeline_context)

        if node.agent_type == "report":
            pipeline_context["search_result"] = self.agent_results.get("search_result", {})
            pipeline_context["extraction_result"] = self.agent_results.get("extraction_result", {})
            pipeline_context["verification_result"] = self.agent_results.get("verification_result", {})
            pipeline_context["risk_scoring_result"] = self.agent_results.get("risk_scoring_result", {})
            pipeline_context["company_name"] = subject
            task["context"] = dict(pipeline_context)

        if node.agent_type == "list_report":
            pipeline_context["suppliers"] = self.agent_results.get("batch_extraction_result", {}).get("suppliers", [])
            task["context"] = dict(pipeline_context)

        # Create a status callback that captures node info + timing
        async def agent_status_cb(status: str, step: str, progress: int, metadata: Dict = None):
            elapsed = time.time() - (node.started_at or time.time())
            await self._notify({
                "type": "agent_update",
                "agent_id": node.task_id,
                "agent_name": node.name,
                "agent_type": node.agent_type,
                "status": status,
                "current_step": step,
                "progress_percentage": progress,
                "execution_time": round(elapsed, 2),
                "metadata": metadata or {}
            })

        # 1. Get bids from Marketplace (Decentralized selection)
        winner_type = await marketplace.get_bids(node.agent_type, on_bid_event=agent_status_cb)
        if not winner_type:
            logger.warning(f"Marketplace: No winner for {node.agent_type}, falling back to default implementation.")
            winner_type = node.agent_type

        # 2. Spawn and execute agent
        agent_instance = manager.spawn_agent(node.name, winner_type)
        result = await manager.execute_agent(
            agent_instance, task, on_status_change=agent_status_cb
        )

        # Finalize node
        node.completed_at = time.time()
        node.execution_time = node.completed_at - node.started_at

        # result here is the raw dict returned by execute_agent (the full wrapper)
        # Inner agent result is under result["result"] when status=="success"
        inner = result.get("result", result) if result.get("status") == "success" else result
        if result.get("status") == "success":
            node.status = "completed"
            node.result = inner
            # Store the inner agent result directly for context access
            self.agent_results[f"{node.agent_type}_result"] = inner
        else:
            node.status = "failed"
            node.error = result.get("error", "Unknown error")
            node.result = result
            # Store partial result for downstream agents
            self.agent_results[f"{node.agent_type}_result"] = inner or {}

        # Broadcast agent completion
        await self._notify({
            "type": "agent_update",
            "agent_id": node.task_id,
            "agent_name": node.name,
            "agent_type": node.agent_type,
            "status": node.status,
            "current_step": agent_instance.current_step,
            "progress_percentage": 100 if node.status == "completed" else 0,
            "execution_time": round(node.execution_time, 2),
        })

    async def run(self, goal: str) -> Dict[str, Any]:
        """
        Run the full workflow for a goal.

        Returns workflow result with all node outcomes.
        """
        parsed = self.orchestrator.parse_goal(goal)
        subject = parsed.get("subject", goal)
        nodes = await self.orchestrator.build_workflow(goal)

        logger.info(f"Execution engine starting — Goal: '{goal}', Subject: '{subject}', Nodes: {len(nodes)}")

        await self._notify({
            "type": "workflow_update",
            "status": "running",
            "total_agents": len(nodes),
            "goal": goal,
            "subject": subject,
        })

        pipeline_context: Dict[str, Any] = {"company_name": subject}
        overall_start = time.time()

        # DAG execution loop — run all ready nodes in parallel, repeat until done
        while not self.orchestrator.is_complete(nodes):
            ready = self.orchestrator.get_ready_tasks(nodes)
            if not ready:
                # No nodes ready but not all done — deadlock or all remaining failed
                failed_deps = [
                    n for n in nodes
                    if n.status == "pending" and any(
                        dep_id in {fn.task_id for fn in nodes if fn.status == "failed"}
                        for dep_id in n.dependencies
                    )
                ]
                for fd in failed_deps:
                    fd.status = "failed"
                    fd.error = "Dependency failed"
                    await self._notify({
                        "type": "agent_update",
                        "agent_id": fd.task_id,
                        "agent_name": fd.name,
                        "agent_type": fd.agent_type,
                        "status": "failed",
                        "current_step": "Skipped — dependency failed",
                        "progress_percentage": 0,
                        "execution_time": 0.0,
                    })
                if not failed_deps:
                    break  # Safety: avoid infinite loop

            # Execute all ready nodes concurrently
            if ready:
                await asyncio.gather(
                    *(self._execute_node(n, subject, pipeline_context) for n in ready)
                )

        overall_time = time.time() - overall_start
        has_failures = self.orchestrator.has_failure(nodes)

        # Build final result
        # Agents that succeed return dict directly; report agent returns {"report": {...}, "status": "success"}
        final_status = "failed" if has_failures else "completed"
        report_result = self.agent_results.get("report_result", {})
        report_data = report_result.get("report", {}) if isinstance(report_result, dict) else {}

        # For list_report workflows
        if not report_data:
            list_result = self.agent_results.get("list_report_result", {})
            if isinstance(list_result, dict) and "report" in list_result:
                report_data = list_result.get("report", {})

        await self._notify({
            "type": "workflow_update",
            "status": final_status,
            "execution_time": round(overall_time, 2),
            "total_agents": len(nodes),
        })

        return {
            "status": final_status,
            "execution_time": round(overall_time, 2),
            "subject": subject,
            "nodes": [n.to_dict() for n in nodes],
            "report": report_data,
            "agent_results": self.agent_results,
        }
