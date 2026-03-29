"""
Knowledge Base Router — API endpoints for exploring learned website patterns.
"""

from fastapi import APIRouter, Depends, HTTPException
from typing import List, Dict, Any
import logging

from services.memory_graph import memory_graph
from services.database import get_db

router = APIRouter(prefix="/knowledge", tags=["knowledge"])
logger = logging.getLogger(__name__)

@router.get("/")
async def get_all_knowledge():
    """Get summarized knowledge for all visited domains."""
    try:
        domains = await memory_graph.get_known_domains()
        return {"domains": domains, "status": "success"}
    except Exception as e:
        logger.error(f"Failed to fetch domains: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/{domain}")
async def get_domain_knowledge(domain: str):
    """Get detailed patterns and statistics for a specific domain."""
    try:
        details = await memory_graph.get_domain_details(domain)
        if not details:
            raise HTTPException(status_code=404, detail="Domain not found in knowledge base")
        
        # Also get the best path if available
        best_path = await memory_graph.get_best_navigation_path(domain)
        details["best_path"] = best_path
        
        return {"details": details, "status": "success"}
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Failed to fetch domain details for {domain}: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/stats")
async def get_knowledge_stats():
    """Get overall knowledge base statistics."""
    try:
        stats = await memory_graph.get_stats()
        return {"stats": stats, "status": "success"}
    except Exception as e:
        logger.error(f"Failed to fetch knowledge stats: {e}")
        raise HTTPException(status_code=500, detail=str(e))
