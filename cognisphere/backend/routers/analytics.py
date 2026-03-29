from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func, select, desc
from typing import List, Dict, Any
from services.database import get_db
from models import WorkflowHistory, AgentHistory, MemoryGraphNode
import logging

router = APIRouter()
logger = logging.getLogger(__name__)

@router.get("/summary")
async def get_analytics_summary():
    """Get global summary metrics for all workflows."""
    async with get_db() as db:
        try:
            # Total workflows
            total_query = select(func.count(WorkflowHistory.id))
            total_res = await db.execute(total_query)
            total_workflows = total_res.scalar() or 0

            # Success rate (workflows with status 'completed')
            success_query = select(func.count(WorkflowHistory.id)).where(WorkflowHistory.status == "completed")
            success_res = await db.execute(success_query)
            completed_workflows = success_res.scalar() or 0
            
            success_rate = (completed_workflows / total_workflows * 100) if total_workflows > 0 else 0

            # Average execution time
            avg_time_query = select(func.avg(WorkflowHistory.execution_time))
            avg_time_res = await db.execute(avg_time_query)
            avg_execution_time = float(avg_time_res.scalar() or 0.0)

            # Total learned paths (nodes in memory graph)
            learned_paths_query = select(func.count(MemoryGraphNode.id))
            learned_paths_res = await db.execute(learned_paths_query)
            total_learned_paths = learned_paths_res.scalar() or 0

            return {
                "total_workflows": total_workflows,
                "success_rate": round(success_rate, 1),
                "avg_execution_time": round(avg_execution_time, 2),
                "total_learned_paths": total_learned_paths
            }
        except Exception as e:
            logger.error(f"Error fetching analytics summary: {e}")
            raise HTTPException(status_code=500, detail=str(e))

@router.get("/agents")
async def get_agent_analytics():
    """Get performance metrics per agent type."""
    async with get_db() as db:
        try:
            query = select(
                AgentHistory.agent_type,
                func.count(AgentHistory.id).label("count"),
                func.avg(AgentHistory.execution_time).label("avg_time"),
                func.count(AgentHistory.id).filter(AgentHistory.status == "completed").label("success_count")
            ).group_by(AgentHistory.agent_type)
            
            result = await db.execute(query)
            rows = result.all()
            
            return [
                {
                    "agent_type": row.agent_type,
                    "count": row.count,
                    "avg_time": round(float(row.avg_time or 0.0), 2),
                    "success_rate": round((row.success_count / row.count * 100), 1) if row.count > 0 else 0
                } for row in rows
            ]
        except Exception as e:
            logger.error(f"Error fetching agent analytics: {e}")
            raise HTTPException(status_code=500, detail=str(e))

@router.get("/websites")
async def get_website_analytics():
    """Get most visited domains from the knowledge base."""
    async with get_db() as db:
        try:
            # Get unique domains and their access counts
            query = select(
                MemoryGraphNode.domain,
                func.sum(MemoryGraphNode.access_count).label("total_visits"),
                func.avg(MemoryGraphNode.success_rate).label("avg_success")
            ).where(MemoryGraphNode.domain.is_not(None)).group_by(MemoryGraphNode.domain).order_by(desc("total_visits")).limit(10)
            
            result = await db.execute(query)
            rows = result.all()
            
            return [
                {
                    "domain": row.domain,
                    "visits": row.total_visits or 0,
                    "reliability": round(float(row.avg_success or 0.0) * 100, 1)
                } for row in rows
            ]
        except Exception as e:
            logger.error(f"Error fetching website analytics: {e}")
            raise HTTPException(status_code=500, detail=str(e))
