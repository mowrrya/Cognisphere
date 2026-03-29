"""
Analytics Service — High-level metrics calculation and real-time broadcasting.
Updates GlobalAnalytics table and sends WebSocket updates.
"""

import logging
from datetime import datetime
from sqlalchemy import select, func
from services.database import get_db
from models import WorkflowHistory, GlobalAnalytics

logger = logging.getLogger(__name__)


class AnalyticsService:
    """
    Singleton service to manage global application analytics.
    """

    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(AnalyticsService, cls).__new__(cls)
        return cls._instance

    async def update_global_stats(self):
        """
        Recalculate global metrics and persist to DB.
        Then broadcast via WebSocket.
        """
        try:
            async with get_db() as db:
                # 1. Compute stats from WorkflowHistory
                total_q = select(func.count(WorkflowHistory.id))
                total_res = await db.execute(total_q)
                total = total_res.scalar() or 0

                success_q = select(func.count(WorkflowHistory.id)).where(WorkflowHistory.status == "completed")
                success_res = await db.execute(success_q)
                successful = success_res.scalar() or 0

                failed_q = select(func.count(WorkflowHistory.id)).where(WorkflowHistory.status == "failed")
                failed_res = await db.execute(failed_q)
                failed = failed_res.scalar() or 0

                avg_time_q = select(func.avg(WorkflowHistory.execution_time))
                avg_time_res = await db.execute(avg_time_q)
                avg_time = float(avg_time_res.scalar() or 0.0)

                # 2. Get/Update GlobalAnalytics record (ID=1)
                ga_q = select(GlobalAnalytics).where(GlobalAnalytics.id == 1)
                ga_res = await db.execute(ga_q)
                ga = ga_res.scalar_one_or_none()

                if not ga:
                    ga = GlobalAnalytics(id=1)
                    db.add(ga)

                ga.total_workflows = total
                ga.successful_workflows = successful
                ga.failed_workflows = failed
                ga.average_execution_time = avg_time
                ga.updated_at = datetime.utcnow()

                await db.commit()
                logger.info(f"[Analytics] Global stats updated: {total} total, {successful} success")

                # 3. Broadcast update via WebSocket
                from routers.websocket import manager as ws_manager
                await ws_manager.broadcast({
                    "type": "analytics_update",
                    "total_workflows": total,
                    "success_rate": round((successful / total * 100) if total > 0 else 0, 1),
                    "avg_execution_time": round(avg_time, 2),
                    "timestamp": ga.updated_at.isoformat(),
                })

        except Exception as e:
            logger.error(f"[Analytics] Failed to update global stats: {e}")


# Singleton instance
analytics_service = AnalyticsService()
