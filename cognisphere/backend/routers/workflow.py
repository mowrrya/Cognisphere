"""
Workflow Router — Starts and manages real agent pipeline execution.
Uses ExecutionEngine for DAG-based async execution with real-time streaming.
Persists workflow history + memory graph to SQLite.
"""

from fastapi import APIRouter, HTTPException, BackgroundTasks
from pydantic import BaseModel
import uuid
import asyncio
import logging
from datetime import datetime

from services.orchestrator import ExecutionEngine
from services.database import get_db
from services.memory_graph import memory_graph
from models import WorkflowHistory, AgentHistory, ExecutionLog, Report
from services.analytics_service import analytics_service

router = APIRouter()
logger = logging.getLogger(__name__)

# Shared in-memory state — imported by report.py and websocket.py
workflows = {}
reports = {}


class WorkflowStartRequest(BaseModel):
    goal: str


class WorkflowStopRequest(BaseModel):
    workflow_id: str


# ─────────────────────────── Pipeline Execution ───────────────────────────


async def run_pipeline(workflow_id: str, goal: str):
    """
    Execute the full agent pipeline in the background via ExecutionEngine.
    Broadcasts granular step-by-step updates via WebSocket.
    """
    from routers.websocket import manager as ws_manager

    workflow = workflows.get(workflow_id)
    if not workflow:
        logger.error(f"Workflow {workflow_id} not found in memory")
        return

    logger.info(f"[Pipeline] Starting workflow {workflow_id} — goal: {goal!r}")

    try:
        async def on_status_change(update: dict):
            update["workflow_id"] = workflow_id
            ts = datetime.utcnow().isoformat()

            if update.get("type") == "agent_update":
                agent_id = update.get("agent_id", "")
                agent_name = update.get("agent_name", "")
                agent_type = update.get("agent_type", "")
                status = update.get("status", "")
                step = update.get("current_step", "")
                progress = update.get("progress_percentage", 0)
                exec_time = update.get("execution_time", 0.0)
                metadata = update.get("metadata", {})

                # Find or add agent entry in memory
                found = False
                for wf_agent in workflow["agents"]:
                    if wf_agent["id"] == agent_id:
                        wf_agent["status"] = status
                        wf_agent["current_step"] = step
                        wf_agent["progress"] = progress
                        wf_agent["execution_time"] = exec_time
                        if metadata:
                            wf_agent["metadata"] = metadata
                        found = True
                        break

                if not found:
                    agent_entry = {
                        "id": agent_id,
                        "name": agent_name,
                        "type": agent_type,
                        "status": status,
                        "current_step": step,
                        "progress": progress,
                        "execution_time": exec_time,
                    }
                    if metadata:
                        agent_entry["metadata"] = metadata
                    workflow["agents"].append(agent_entry)

                # Capture screenshot for replay
                screenshot = metadata.get("screenshot", "")
                if screenshot:
                    workflow["screenshots"].append({
                        "timestamp": ts,
                        "agent": agent_name,
                        "step": step,
                        "screenshot": screenshot,
                    })

                # Log entry
                log_entry = {
                    "timestamp": ts,
                    "message": step,
                    "level": "success" if status == "completed" else (
                        "error" if status == "failed" else "info"
                    ),
                    "agent": agent_name,
                }
                workflow["logs"].append(log_entry)

            elif update.get("type") == "workflow_update":
                wf_status = update.get("status", "")
                if wf_status and wf_status != "running":
                    # don't overwrite until final
                    pass

            # Broadcast to all WebSocket clients
            try:
                await ws_manager.broadcast(update)
            except Exception as ws_err:
                logger.warning(f"WebSocket broadcast error: {ws_err}")

        # Run the execution engine
        logger.info(f"[Pipeline] ExecutionEngine.run() started for {workflow_id}")
        engine = ExecutionEngine(on_status_change=on_status_change)
        result = await engine.run(goal)
        logger.info(f"[Pipeline] ExecutionEngine.run() finished — status={result.get('status')}")

        # Store report
        final_report = result.get("report", {})
        if final_report:
            reports[workflow_id] = {
                "id": f"report-{workflow_id}",
                "workflow_id": workflow_id,
                "vendor_name": final_report.get("vendor_name", result.get("subject", "")),
                "website": final_report.get("source_url", ""),
                "registration_status": final_report.get("registration_status", "unknown"),
                "compliance_score": final_report.get("compliance_score", 0),
                "risk_score": final_report.get("risk_score", 100),
                "details": final_report,
                "generated_at": datetime.utcnow().isoformat(),
            }

        workflow["status"] = result.get("status", "completed")
        workflow["completed_at"] = datetime.utcnow().isoformat()
        workflow["execution_time"] = result.get("execution_time", 0.0)

        # Persist to DB
        await _persist_workflow(workflow_id, goal, result, workflow)

        # Record to memory graph
        await _record_to_memory(result)

        # Update and broadcast analytics
        await analytics_service.update_global_stats()

        # Final broadcast
        await ws_manager.broadcast({
            "type": "workflow_update",
            "workflow_id": workflow_id,
            "status": workflow["status"],
            "execution_time": workflow["execution_time"],
            "report": final_report,
        })

        logger.info(f"[Pipeline] Workflow {workflow_id} completed — status={workflow['status']}")

    except Exception as e:
        logger.exception(f"[Pipeline] Fatal error for workflow {workflow_id}: {e}")
        workflow["status"] = "failed"
        workflow["error"] = str(e)

        log_entry = {
            "timestamp": datetime.utcnow().isoformat(),
            "message": f"Pipeline error: {str(e)[:200]}",
            "level": "error",
            "agent": "System",
        }
        workflow["logs"].append(log_entry)

        try:
            await _persist_workflow(workflow_id, goal, {"status": "failed"}, workflow)
        except Exception as persist_err:
            logger.warning(f"Failed to persist failed workflow: {persist_err}")

        try:
            from routers.websocket import manager as ws_manager
            await ws_manager.broadcast({
                "type": "workflow_update",
                "workflow_id": workflow_id,
                "status": "failed",
                "error": str(e),
            })
        except Exception:
            pass


# ─────────────────────────── API Endpoints ───────────────────────────


@router.post("/start")
async def start_workflow(
    request: WorkflowStartRequest, background_tasks: BackgroundTasks
):
    """Start a new workflow — agents run in the background via ExecutionEngine."""
    workflow_id = str(uuid.uuid4())
    workflow = {
        "workflow_id": workflow_id,
        "goal": request.goal,
        "status": "running",
        "started_at": datetime.utcnow().isoformat(),
        "completed_at": None,
        "agents": [],
        "logs": [
            {
                "timestamp": datetime.utcnow().isoformat(),
                "message": f"Workflow started — Goal: {request.goal}",
                "level": "info",
                "agent": "System",
            }
        ],
        "screenshots": [],
        "execution_time": 0.0,
    }
    workflows[workflow_id] = workflow

    logger.info(f"[API] Workflow {workflow_id} registered, launching pipeline...")

    # Use asyncio.create_task for reliable long-running async execution
    # (BackgroundTasks can be dropped by FastAPI before completion)
    asyncio.create_task(run_pipeline(workflow_id, request.goal))

    return workflow


@router.post("/test")
async def run_test_workflow(background_tasks: BackgroundTasks):
    """Run the built-in Tesla vendor verification test workflow."""
    test_goal = "Verify vendor: Tesla"
    logger.info(f"[API] Running test workflow: {test_goal!r}")
    request = WorkflowStartRequest(goal=test_goal)
    return await start_workflow(request, background_tasks)


@router.post("/stop")
async def stop_workflow(request: WorkflowStopRequest):
    """Stop a running workflow."""
    if request.workflow_id not in workflows:
        raise HTTPException(status_code=404, detail="Workflow not found")
    workflows[request.workflow_id]["status"] = "stopped"
    return {"workflow_id": request.workflow_id, "status": "stopped"}


@router.get("/status")
async def get_workflow_status():
    """Get status of all in-memory workflows with live agent data."""
    return {"workflows": list(workflows.values())}


@router.get("/templates")
async def get_workflow_templates():
    """Get list of predefined workflow templates."""
    return [
        {
            "id": "vendor-verification",
            "name": "Vendor Verification",
            "description": "Verify a vendor's legitimacy, registration status, and compliance score.",
            "icon": "ShieldCheck",
            "goal_prefix": "Verify vendor: ",
            "estimated_time": "~2-3 min",
        },
        {
            "id": "supplier-discovery",
            "name": "Supplier Discovery",
            "description": "Search and discover potential suppliers for a given product or service.",
            "icon": "Search",
            "goal_prefix": "Find suppliers for: ",
            "estimated_time": "~1-2 min",
        },
        {
            "id": "compliance-check",
            "name": "Compliance Check",
            "description": "Run a compliance audit on a company or domain.",
            "icon": "Activity",
            "goal_prefix": "Compliance check: ",
            "estimated_time": "~3-5 min",
        },
        {
            "id": "market-analysis",
            "name": "Market Analysis",
            "description": "Analyze market trends and competitors for a given industry.",
            "icon": "BarChart3",
            "goal_prefix": "Analyze market for: ",
            "estimated_time": "~5-8 min",
        },
    ]


@router.get("/history/list")
async def list_history(status: str = None):
    """Get list of previous workflows from DB."""
    async with get_db() as db:
        from sqlalchemy import select, desc
        from models import WorkflowHistory

        query = select(WorkflowHistory).order_by(desc(WorkflowHistory.created_at)).limit(50)
        if status:
            query = query.where(WorkflowHistory.status == status)

        result = await db.execute(query)
        wfs = result.scalars().all()

        return {
            "workflows": [
                {
                    "id": wf.id,
                    "goal": wf.goal,
                    "status": wf.status,
                    "agents_used": wf.agents_used or [],
                    "success_rate": wf.success_rate,
                    "execution_time": wf.execution_time,
                    "created_at": wf.created_at.isoformat() if wf.created_at else None,
                }
                for wf in wfs
            ]
        }


@router.get("/history/stats")
async def get_history_stats():
    """Get aggregated metrics and memory stats."""
    async with get_db() as db:
        from sqlalchemy import func, select
        from models import WorkflowHistory, MemoryGraphNode

        stats_query = select(
            func.count(WorkflowHistory.id).label("total"),
            func.avg(WorkflowHistory.execution_time).label("avg_time"),
            func.avg(WorkflowHistory.success_rate).label("avg_success"),
        )
        stats_res = await db.execute(stats_query)
        stats = stats_res.one()

        completed_res = await db.execute(
            select(func.count(WorkflowHistory.id)).where(WorkflowHistory.status == "completed")
        )
        failed_res = await db.execute(
            select(func.count(WorkflowHistory.id)).where(WorkflowHistory.status == "failed")
        )

        nodes_count = await db.execute(select(func.count(MemoryGraphNode.id)))
        domains_count = await db.execute(
            select(func.count(func.distinct(MemoryGraphNode.domain)))
        )

        return {
            "total_workflows": stats.total or 0,
            "completed_workflows": completed_res.scalar() or 0,
            "failed_workflows": failed_res.scalar() or 0,
            "avg_execution_time": float(stats.avg_time or 0.0),
            "avg_success_rate": float(stats.avg_success or 0.0),
            "memory_graph": {
                "total_nodes": nodes_count.scalar() or 0,
                "domains_known": domains_count.scalar() or 0,
            },
        }


@router.get("/analytics/agents")
async def get_agent_analytics():
    """Get performance metrics per agent type."""
    async with get_db() as db:
        from sqlalchemy import func, select
        from models import AgentHistory

        query = select(
            AgentHistory.agent_type,
            func.count(AgentHistory.id).label("count"),
            func.avg(AgentHistory.execution_time).label("avg_time"),
            func.count(AgentHistory.id).filter(AgentHistory.status == "completed").label("success_count"),
        ).group_by(AgentHistory.agent_type)

        result = await db.execute(query)
        rows = result.all()

        return {
            "agents": [
                {
                    "type": row.agent_type,
                    "count": row.count,
                    "avg_time": float(row.avg_time or 0.0),
                    "success_rate": row.success_count / row.count if row.count > 0 else 0.0,
                }
                for row in rows
            ]
        }


@router.post("/rerun")
async def rerun_workflow(request: WorkflowStopRequest, background_tasks: BackgroundTasks):
    """Re-run a previous workflow by ID."""
    async with get_db() as db:
        from sqlalchemy import select
        from models import WorkflowHistory

        res = await db.execute(select(WorkflowHistory).where(WorkflowHistory.id == request.workflow_id))
        wf = res.scalar_one_or_none()
        if not wf:
            raise HTTPException(status_code=404, detail="Workflow not found")
        goal = wf.goal
        return await start_workflow(WorkflowStartRequest(goal=goal), background_tasks)


@router.get("/{workflow_id}")
async def get_workflow(workflow_id: str):
    """Get details of a specific workflow from memory or DB."""
    if workflow_id in workflows:
        return workflows[workflow_id]

    async with get_db() as db:
        from sqlalchemy import select
        from models import WorkflowHistory, AgentHistory, ExecutionLog

        result = await db.execute(
            select(WorkflowHistory).where(WorkflowHistory.id == workflow_id)
        )
        wf = result.scalar_one_or_none()
        if not wf:
            raise HTTPException(status_code=404, detail="Workflow not found")

        agent_res = await db.execute(
            select(AgentHistory).where(AgentHistory.workflow_id == workflow_id)
        )
        log_res = await db.execute(
            select(ExecutionLog).where(ExecutionLog.workflow_id == workflow_id)
        )

        return {
            "id": wf.id,
            "workflow_id": wf.id,
            "goal": wf.goal,
            "status": wf.status,
            "agents_used": wf.agents_used or [],
            "websites_visited": wf.websites_visited or [],
            "success_rate": wf.success_rate,
            "execution_time": wf.execution_time,
            "report_data": wf.report_data or {},
            "created_at": wf.created_at.isoformat() if wf.created_at else None,
            "completed_at": wf.completed_at.isoformat() if wf.completed_at else None,
            "agents": [
                {
                    "id": a.id,
                    "agent_type": a.agent_type,
                    "name": a.name,
                    "status": a.status,
                    "execution_time": a.execution_time,
                    "steps_performed": a.steps_performed or [],
                    "result_summary": a.result_summary,
                }
                for a in agent_res.scalars().all()
            ],
            "logs": [
                {
                    "agent_name": l.agent_name,
                    "timestamp": l.timestamp.isoformat() if l.timestamp else None,
                    "message": l.message,
                    "level": l.level,
                }
                for l in log_res.scalars().all()
            ],
        }


# ─────────────────────── DB Persistence Helpers ───────────────────────


async def _persist_workflow(workflow_id: str, goal: str, result: dict, workflow: dict):
    """Save workflow + agents + logs to SQLite."""
    try:
        agents_used = [a.get("type", "") for a in workflow.get("agents", [])]
        websites = []
        agent_results = result.get("agent_results", {})
        search_result = agent_results.get("search_result", {})
        if isinstance(search_result, dict):
            websites.extend(search_result.get("urls", []))

        total_agents = len(workflow.get("agents", []))
        successful = sum(1 for a in workflow.get("agents", []) if a.get("status") == "completed")
        success_rate = successful / total_agents if total_agents > 0 else 0.0

        # Include screenshots in actions_performed for replay
        actions_performed = workflow.get("screenshots", [])

        async with get_db() as db:
            wf_record = WorkflowHistory(
                id=workflow_id,
                goal=goal,
                status=result.get("status", "failed"),
                agents_used=agents_used,
                websites_visited=websites,
                actions_performed=actions_performed,
                success_rate=success_rate,
                execution_time=result.get("execution_time", 0.0),
                report_data=result.get("report", {}),
                created_at=datetime.fromisoformat(
                    workflow.get("started_at", datetime.utcnow().isoformat())
                ),
                completed_at=datetime.utcnow(),
            )
            db.add(wf_record)

            # ─────────────────────────── Save Report ───────────────────────────
            report_data = result.get("report", {})
            if report_data:
                report_record = Report(
                    id=str(uuid.uuid4()),
                    workflow_id=workflow_id,
                    vendor_name=report_data.get("vendor_name"),
                    website=report_data.get("website"),
                    registration_status=report_data.get("registration_status"),
                    risk_score=report_data.get("risk_score", 100),
                    confidence_score=report_data.get("confidence_score", 0),
                    data=report_data,
                    created_at=datetime.utcnow()
                )
                db.add(report_record)
                logger.info(f"[DB] Report for {workflow_id} saved to database")

            for agent_data in workflow.get("agents", []):
                agent_record = AgentHistory(
                    id=agent_data.get("id", str(uuid.uuid4())),
                    workflow_id=workflow_id,
                    agent_type=agent_data.get("type", ""),
                    name=agent_data.get("name", ""),
                    status=agent_data.get("status", "failed"),
                    execution_time=agent_data.get("execution_time", 0.0),
                    steps_performed=[agent_data.get("current_step", "")],
                    websites_visited=[],
                    actions_performed=[],
                    result_summary=agent_data.get("current_step", ""),
                )
                db.add(agent_record)

            for log in workflow.get("logs", []):
                log_record = ExecutionLog(
                    id=str(uuid.uuid4()),
                    workflow_id=workflow_id,
                    agent_name=log.get("agent", ""),
                    message=log.get("message", ""),
                    level=log.get("level", "info"),
                )
                db.add(log_record)

        logger.info(f"[DB] Workflow {workflow_id} persisted to database")
    except Exception as e:
        logger.warning(f"[DB] Failed to persist workflow {workflow_id}: {e}")


import uuid  # noqa: E402 (needed at module level)


async def _record_to_memory(result: dict):
    """Record navigation patterns to the memory graph."""
    try:
        agent_results = result.get("agent_results", {})
        is_success = result.get("status") == "completed"

        search_result = agent_results.get("search_result", {})
        if isinstance(search_result, dict):
            urls = search_result.get("urls", [])
            for url in urls[:5]:
                await memory_graph.record_navigation(
                    url=url,
                    pages=["search_result"],
                    actions=[{"type": "search", "value": result.get("subject", "")}],
                    outcome="found" if is_success else "not_found",
                    success=is_success,
                )

        extraction_result = agent_results.get("extraction_result", {})
        if isinstance(extraction_result, dict) and extraction_result.get("url"):
            await memory_graph.record_navigation(
                url=extraction_result["url"],
                pages=["company_page"],
                actions=[{"type": "extract", "selector": "body"}],
                outcome="extracted" if is_success else "failed",
                success=is_success,
            )
    except Exception as e:
        logger.warning(f"[Memory] Failed to record to memory graph: {e}")
