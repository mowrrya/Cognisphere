"""
History Router — API endpoints for workflow history, memory graph, and replay.
"""

from fastapi import APIRouter, HTTPException, Query
from typing import Optional
import logging

from services.database import get_db
from services.memory_graph import memory_graph
from models import WorkflowHistory, AgentHistory, ExecutionLog
from sqlalchemy import select, func

router = APIRouter()
logger = logging.getLogger(__name__)


@router.get("/")
async def list_history(
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
    status: Optional[str] = None,
):
    """List all past workflow executions, newest first."""
    async with get_db() as db:
        query = select(WorkflowHistory).order_by(WorkflowHistory.created_at.desc())
        if status:
            query = query.where(WorkflowHistory.status == status)
        query = query.offset(offset).limit(limit)

        result = await db.execute(query)
        workflows = result.scalars().all()

        count_query = select(func.count(WorkflowHistory.id))
        if status:
            count_query = count_query.where(WorkflowHistory.status == status)
        total_result = await db.execute(count_query)
        total = total_result.scalar() or 0

        return {
            "total": total,
            "offset": offset,
            "limit": limit,
            "workflows": [
                {
                    "id": wf.id,
                    "goal": wf.goal,
                    "status": wf.status,
                    "agents_used": wf.agents_used or [],
                    "websites_visited": wf.websites_visited or [],
                    "success_rate": wf.success_rate,
                    "execution_time": wf.execution_time,
                    "created_at": wf.created_at.isoformat() if wf.created_at else None,
                    "completed_at": wf.completed_at.isoformat() if wf.completed_at else None,
                }
                for wf in workflows
            ],
        }


@router.get("/stats")
async def history_stats():
    """Get aggregate statistics across all workflows."""
    async with get_db() as db:
        total_result = await db.execute(select(func.count(WorkflowHistory.id)))
        total = total_result.scalar() or 0

        completed_result = await db.execute(
            select(func.count(WorkflowHistory.id)).where(WorkflowHistory.status == "completed")
        )
        completed = completed_result.scalar() or 0

        avg_time_result = await db.execute(
            select(func.avg(WorkflowHistory.execution_time)).where(
                WorkflowHistory.status == "completed"
            )
        )
        avg_time = avg_time_result.scalar() or 0.0

        avg_success_result = await db.execute(
            select(func.avg(WorkflowHistory.success_rate)).where(
                WorkflowHistory.status == "completed"
            )
        )
        avg_success = avg_success_result.scalar() or 0.0

    memory_stats = await memory_graph.get_stats()

    return {
        "total_workflows": total,
        "completed_workflows": completed,
        "failed_workflows": total - completed,
        "avg_execution_time": round(avg_time, 2),
        "avg_success_rate": round(avg_success, 4),
        "memory_graph": memory_stats,
    }


@router.get("/memory/domains")
async def get_memory_domains():
    """Get all domains known to the memory graph."""
    domains = await memory_graph.get_known_domains()
    return {"domains": domains}


@router.get("/memory/lookup")
async def lookup_memory(domain: str = Query(..., description="Domain to look up")):
    """Look up known navigation patterns for a specific domain."""
    patterns = await memory_graph.lookup_navigation(domain)
    return {
        "domain": domain,
        "patterns_found": len(patterns),
        "patterns": patterns,
    }


@router.get("/analytics/agents")
async def get_agent_analytics():
    """Get performance metrics per agent type."""
    async with get_db() as db:
        query = select(
            AgentHistory.agent_type,
            func.count(AgentHistory.id).label("count"),
            func.avg(AgentHistory.execution_time).label("avg_time"),
            func.count(AgentHistory.id)
            .filter(AgentHistory.status == "completed")
            .label("success_count"),
        ).group_by(AgentHistory.agent_type)

        result = await db.execute(query)
        rows = result.all()

        return {
            "agents": [
                {
                    "type": row.agent_type,
                    "count": row.count,
                    "avg_time": round(float(row.avg_time or 0.0), 2),
                    "success_rate": round(row.success_count / row.count, 2)
                    if row.count > 0
                    else 0.0,
                }
                for row in rows
            ]
        }


@router.get("/{workflow_id}/replay")
async def get_workflow_replay(workflow_id: str):
    """
    Get step-by-step replay data for a workflow.
    Returns timestamps, actions, and screenshots for each step.
    """
    # First check in-memory (for live/recent workflows)
    from routers.workflow import workflows as live_workflows
    if workflow_id in live_workflows:
        wf = live_workflows[workflow_id]
        screenshots = wf.get("screenshots", [])
        logs = wf.get("logs", [])
        return {
            "workflow_id": workflow_id,
            "goal": wf.get("goal", ""),
            "status": wf.get("status", "unknown"),
            "total_steps": len(screenshots),
            "steps": [
                {
                    "step_number": i + 1,
                    "timestamp": s.get("timestamp", ""),
                    "agent": s.get("agent", ""),
                    "action": s.get("step", s.get("action", "")),
                    "screenshot": s.get("screenshot", ""),
                }
                for i, s in enumerate(screenshots)
            ],
            "logs": logs,
        }

    # Fallback: load from DB
    async with get_db() as db:
        result = await db.execute(
            select(WorkflowHistory).where(WorkflowHistory.id == workflow_id)
        )
        wf = result.scalar_one_or_none()
        if not wf:
            raise HTTPException(status_code=404, detail="Workflow not found in history")

        # actions_performed stores screenshots from the pipeline
        screenshots = wf.actions_performed or []
        logs_result = await db.execute(
            select(ExecutionLog)
            .where(ExecutionLog.workflow_id == workflow_id)
            .order_by(ExecutionLog.timestamp)
        )
        logs = logs_result.scalars().all()

        return {
            "workflow_id": workflow_id,
            "goal": wf.goal,
            "status": wf.status,
            "total_steps": len(screenshots),
            "steps": [
                {
                    "step_number": i + 1,
                    "timestamp": s.get("timestamp", "") if isinstance(s, dict) else "",
                    "agent": s.get("agent", "") if isinstance(s, dict) else "",
                    "action": s.get("step", s.get("action", "")) if isinstance(s, dict) else str(s),
                    "screenshot": s.get("screenshot", "") if isinstance(s, dict) else "",
                }
                for i, s in enumerate(screenshots)
            ],
            "logs": [
                {
                    "agent_name": log.agent_name,
                    "timestamp": log.timestamp.isoformat() if log.timestamp else None,
                    "message": log.message,
                    "level": log.level,
                }
                for log in logs
            ],
        }


@router.get("/{workflow_id}")
async def get_history_detail(workflow_id: str):
    """Get full detail of a specific historical workflow."""
    async with get_db() as db:
        result = await db.execute(
            select(WorkflowHistory).where(WorkflowHistory.id == workflow_id)
        )
        wf = result.scalar_one_or_none()
        if not wf:
            raise HTTPException(status_code=404, detail="Workflow not found in history")

        agents_result = await db.execute(
            select(AgentHistory).where(AgentHistory.workflow_id == workflow_id)
        )
        agents = agents_result.scalars().all()

        logs_result = await db.execute(
            select(ExecutionLog).where(ExecutionLog.workflow_id == workflow_id)
        )
        logs = logs_result.scalars().all()

        return {
            "id": wf.id,
            "goal": wf.goal,
            "status": wf.status,
            "agents_used": wf.agents_used or [],
            "websites_visited": wf.websites_visited or [],
            "actions_performed": wf.actions_performed or [],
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
                    "websites_visited": a.websites_visited or [],
                    "actions_performed": a.actions_performed or [],
                    "result_summary": a.result_summary,
                }
                for a in agents
            ],
            "logs": [
                {
                    "agent_name": log.agent_name,
                    "timestamp": log.timestamp.isoformat() if log.timestamp else None,
                    "message": log.message,
                    "level": log.level,
                }
                for log in logs
            ],
        }


@router.post("/rerun/{workflow_id}")
async def rerun_workflow(workflow_id: str):
    """Re-run a previous workflow. Returns the goal for frontend to submit."""
    async with get_db() as db:
        result = await db.execute(
            select(WorkflowHistory).where(WorkflowHistory.id == workflow_id)
        )
        wf = result.scalar_one_or_none()
        if not wf:
            raise HTTPException(status_code=404, detail="Workflow not found")
        return {"status": "success", "goal": wf.goal}
