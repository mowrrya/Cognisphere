"""
Memory Graph — Persistent knowledge graph for agent navigation optimization.
Stores Website → Page → Action → Result chains to SQLite.
Agents check memory before executing and record successful patterns after.
"""

from typing import Dict, List, Optional, Any
import uuid
from datetime import datetime
from urllib.parse import urlparse
import logging

from sqlalchemy import select, update, func, cast, Float
from services.database import get_db
from models import MemoryGraphNode

logger = logging.getLogger(__name__)


class MemoryGraph:
    """
    Persistent knowledge graph backed by SQLite.

    Nodes represent: Websites, Pages, UI Elements, Actions, Outcomes.
    Agents use this to optimize navigation on previously visited sites.
    """

    async def record_navigation(
        self,
        url: str,
        pages: List[str],
        actions: List[Dict[str, Any]],
        outcome: str,
        success: bool = True,
    ):
        """
        Record a navigation path for future reuse.

        Creates: Website → Page → Action → Result chain in DB.
        Increments success_count or fail_count accordingly.
        """
        domain = self._extract_domain(url)

        async with get_db() as db:
            # 1. Website node
            site_node = await self._get_or_create_node(
                db, "website", domain, domain=domain
            )

            prev_id = site_node.id

            # 2. Page nodes
            for page in pages:
                page_node = await self._get_or_create_node(
                    db, "page", page, domain=domain, parent_id=prev_id
                )
                prev_id = page_node.id

            # 3. Action nodes
            for action in actions:
                action_label = action.get("type", "click")
                action_detail = action.get("selector", action.get("value", ""))
                full_label = f"{action_label}: {action_detail}" if action_detail else action_label

                action_node = await self._get_or_create_node(
                    db, "action", full_label, domain=domain,
                    parent_id=prev_id, data=action
                )
                prev_id = action_node.id

            # 4. Outcome node
            outcome_node = await self._get_or_create_node(
                db, "outcome", outcome, domain=domain, parent_id=prev_id,
                data={"success": success}
            )

            # Update counts on all nodes in the chain
            stmt = (
                update(MemoryGraphNode)
                .where(MemoryGraphNode.domain == domain)
            )
            
            if success:
                stmt = stmt.values(
                    success_count=MemoryGraphNode.success_count + 1,
                    last_used=datetime.utcnow(),
                    access_count=MemoryGraphNode.access_count + 1,
                )
            else:
                stmt = stmt.values(
                    fail_count=MemoryGraphNode.fail_count + 1,
                    last_used=datetime.utcnow(),
                    access_count=MemoryGraphNode.access_count + 1,
                )
            
            await db.execute(stmt)
            
            # Recalculate success rates for all nodes in this domain
            await db.execute(
                update(MemoryGraphNode)
                .where(MemoryGraphNode.domain == domain)
                .values(
                    success_rate=cast(MemoryGraphNode.success_count, Float) / 
                                 cast(func.max(1, MemoryGraphNode.success_count + MemoryGraphNode.fail_count), Float)
                )
            )

    async def lookup_navigation(self, url: str) -> List[Dict[str, Any]]:
        """
        Look up known successful navigation patterns for a domain.
        """
        domain = self._extract_domain(url)

        async with get_db() as db:
            result = await db.execute(
                select(MemoryGraphNode)
                .where(
                    MemoryGraphNode.domain == domain,
                    MemoryGraphNode.node_type == "action",
                    MemoryGraphNode.success_rate > 0.5,
                )
                .order_by(MemoryGraphNode.success_rate.desc())
            )
            nodes = result.scalars().all()

            return [self._node_to_dict(n) for n in nodes]

    async def get_best_navigation_path(self, domain: str, goal: str = None) -> List[Dict[str, Any]]:
        """
        Reconstruct the most successful sequence of actions for a domain.
        Uses recursive path finding to find the chain with highest reliability.
        """
        async with get_db() as db:
            # Find the outcome nodes with high success count
            result = await db.execute(
                select(MemoryGraphNode)
                .where(
                    MemoryGraphNode.domain == domain,
                    MemoryGraphNode.node_type == "outcome",
                    MemoryGraphNode.success_count > 0
                )
                .order_by(MemoryGraphNode.success_count.desc())
                .limit(1)
            )
            best_outcome = result.scalar_one_or_none()
            
            if not best_outcome:
                return []

            # Trace back to the root website node
            path = []
            current = best_outcome
            
            while current and current.node_type != "website":
                if current.node_type == "action":
                    action_data = self._parse_json(current.data)
                    path.append({
                        "type": action_data.get("type"),
                        "selector": action_data.get("selector"),
                        "value": action_data.get("value"),
                        "label": current.label
                    })
                
                if current.parent_id:
                    res = await db.execute(select(MemoryGraphNode).where(MemoryGraphNode.id == current.parent_id))
                    current = res.scalar_one_or_none()
                else:
                    break
            
            # Reverse because we traced backwards
            return path[::-1]

    async def get_domain_details(self, domain: str) -> Dict[str, Any]:
        """Aggregate all learned knowledge for a specific domain."""
        async with get_db() as db:
            # 1. Domain summary
            res = await db.execute(
                select(MemoryGraphNode).where(
                    MemoryGraphNode.domain == domain,
                    MemoryGraphNode.node_type == "website"
                )
            )
            site = res.scalar_one_or_none()
            if not site:
                return {}

            # 2. Page summary
            res = await db.execute(
                select(MemoryGraphNode).where(
                    MemoryGraphNode.domain == domain,
                    MemoryGraphNode.node_type == "page"
                )
            )
            pages = [n.label for n in res.scalars().all()]

            # 3. Action success rates
            res = await db.execute(
                select(MemoryGraphNode).where(
                    MemoryGraphNode.domain == domain,
                    MemoryGraphNode.node_type == "action"
                ).order_by(MemoryGraphNode.success_rate.desc())
            )
            actions = [self._node_to_dict(n) for n in res.scalars().all()]

            return {
                "domain": domain,
                "access_count": site.access_count,
                "success_rate": site.success_rate,
                "pages_visited": len(pages),
                "known_pages": pages[:10],
                "common_actions": actions[:5],
                "last_used": site.last_used.isoformat() if site.last_used else None
            }

    async def get_known_domains(self) -> List[Dict[str, Any]]:
        """Get all domains the system has previously visited."""
        async with get_db() as db:
            result = await db.execute(
                select(MemoryGraphNode)
                .where(MemoryGraphNode.node_type == "website")
                .order_by(MemoryGraphNode.last_used.desc())
            )
            nodes = result.scalars().all()
            return [
                {
                    "domain": n.label,
                    "access_count": n.access_count,
                    "success_count": n.success_count,
                    "fail_count": n.fail_count,
                    "last_used": n.last_used.isoformat() if n.last_used else None,
                }
                for n in nodes
            ]

    async def get_stats(self) -> Dict[str, Any]:
        """Get graph statistics from DB."""
        async with get_db() as db:
            # Total nodes
            total_result = await db.execute(select(func.count(MemoryGraphNode.id)))
            total_nodes = total_result.scalar() or 0

            # Node type counts
            result = await db.execute(
                select(MemoryGraphNode.node_type, func.count(MemoryGraphNode.id))
                .group_by(MemoryGraphNode.node_type)
            )
            type_counts = {r[0]: r[1] for r in result.all()}

            # Domain count
            domain_result = await db.execute(
                select(func.count(func.distinct(MemoryGraphNode.domain)))
                .where(MemoryGraphNode.domain.isnot(None))
            )
            domain_count = domain_result.scalar() or 0

            return {
                "total_nodes": total_nodes,
                "type_counts": type_counts,
                "domains_known": domain_count,
            }

    async def get_full_graph(self) -> List[Dict[str, Any]]:
        """Get all nodes for visualization."""
        async with get_db() as db:
            result = await db.execute(
                select(MemoryGraphNode).order_by(MemoryGraphNode.created_at)
            )
            nodes = result.scalars().all()
            return [self._node_to_dict(n) for n in nodes]

    # ─────────────────────── Internal helpers ───────────────────────

    async def _get_or_create_node(
        self,
        db,
        node_type: str,
        label: str,
        domain: str = None,
        parent_id: str = None,
        data: Dict = None,
    ) -> MemoryGraphNode:
        """Find an existing node or create a new one."""
        query = select(MemoryGraphNode).where(
            MemoryGraphNode.node_type == node_type,
            MemoryGraphNode.label == label,
        )
        if domain:
            query = query.where(MemoryGraphNode.domain == domain)
        if parent_id:
            query = query.where(MemoryGraphNode.parent_id == parent_id)

        result = await db.execute(query)
        existing = result.scalar_one_or_none()

        if existing:
            existing.access_count += 1
            existing.last_used = datetime.utcnow()
            return existing

        node = MemoryGraphNode(
            id=str(uuid.uuid4()),
            node_type=node_type,
            label=label,
            domain=domain,
            parent_id=parent_id,
            data=data or {},
            connections=[],
            success_count=0,
            fail_count=0,
            access_count=1,
            last_used=datetime.utcnow(),
            created_at=datetime.utcnow(),
        )
        db.add(node)
        return node

    def _parse_json(self, value: Any) -> Dict[str, Any]:
        """Safely parse JSON value from database."""
        if value is None:
            return {}
        if isinstance(value, dict):
            return value
        if isinstance(value, str):
            import json
            try:
                return json.loads(value)
            except:
                return {}
        return {}

    def _extract_domain(self, url: str) -> str:
        """Extract domain from URL or return as-is if already a domain."""
        if "://" in url:
            return urlparse(url).netloc.lower()
        return url.lower().split("/")[0]

    def _node_to_dict(self, node: MemoryGraphNode) -> Dict[str, Any]:
        return {
            "id": node.id,
            "node_type": node.node_type,
            "label": node.label,
            "domain": node.domain,
            "data": node.data,
            "parent_id": node.parent_id,
            "connections": node.connections or [],
            "success_count": node.success_count,
            "fail_count": node.fail_count,
            "access_count": node.access_count,
            "last_used": node.last_used.isoformat() if node.last_used else None,
            "created_at": node.created_at.isoformat() if node.created_at else None,
        }


# Shared singleton
memory_graph = MemoryGraph()
