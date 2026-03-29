"""
WebSocket Router — Broadcasts real-time agent progress events.
Events stream from the ExecutionEngine via the workflow router's status callback.
Supports workflow-specific subscriptions and heartbeat/ping-pong.
"""

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
from typing import List, Dict, Set
import asyncio
import json
import logging

router = APIRouter()
logger = logging.getLogger(__name__)


class ConnectionManager:
    """Manage WebSocket connections for real-time agent updates."""

    def __init__(self):
        self.active_connections: List[WebSocket] = []
        # Track which workflow_ids each client is subscribed to
        self.subscriptions: Dict[WebSocket, Set[str]] = {}

    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)
        self.subscriptions[websocket] = set()  # subscribe to all by default
        logger.info(f"WebSocket client connected. Total: {len(self.active_connections)}")

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)
        self.subscriptions.pop(websocket, None)
        logger.info(f"WebSocket client disconnected. Total: {len(self.active_connections)}")

    def subscribe(self, websocket: WebSocket, workflow_id: str):
        """Subscribe a client to a specific workflow's updates."""
        if websocket in self.subscriptions:
            self.subscriptions[websocket].add(workflow_id)

    async def broadcast(self, message: dict):
        """
        Broadcast a message to all connected clients.
        If a client has subscriptions, only send if the message's workflow_id matches.
        """
        workflow_id = message.get("workflow_id", "")
        disconnected = []

        for connection in self.active_connections:
            try:
                # If client has no subscriptions, send everything
                # If client has subscriptions, filter by workflow_id
                subs = self.subscriptions.get(connection, set())
                if not subs or workflow_id in subs:
                    await connection.send_json(message)
            except Exception:
                disconnected.append(connection)

        # Clean up broken connections
        for conn in disconnected:
            if conn in self.active_connections:
                self.active_connections.remove(conn)
            self.subscriptions.pop(conn, None)


# Shared instance — imported by workflow.py to send real-time updates
manager = ConnectionManager()


@router.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    """
    WebSocket endpoint for real-time agent monitoring.

    Clients connect and receive live agent_update / workflow_update events
    as the ExecutionEngine runs agents. Events include:
    - agent_name, current_step, progress_percentage, execution_time, status

    Client can send:
    - {"type": "subscribe", "workflow_id": "..."} to filter updates
    - {"type": "ping"} for keepalive
    """
    await manager.connect(websocket)
    try:
        # Send connection confirmation
        await websocket.send_json({
            "type": "connection",
            "status": "connected",
            "message": "Connected to Cognisphere real-time agent feed.",
        })

        # Keep connection alive — listen for client messages
        while True:
            try:
                data = await asyncio.wait_for(
                    websocket.receive_text(), timeout=30.0
                )
                try:
                    parsed = json.loads(data)
                    msg_type = parsed.get("type", "")

                    if msg_type == "ping":
                        await websocket.send_json({"type": "pong"})

                    elif msg_type == "subscribe":
                        wf_id = parsed.get("workflow_id", "")
                        if wf_id:
                            manager.subscribe(websocket, wf_id)
                            await websocket.send_json({
                                "type": "subscribed",
                                "workflow_id": wf_id,
                            })

                    elif msg_type == "get_status":
                        # Client requests current workflow status
                        from routers.workflow import workflows
                        wf_id = parsed.get("workflow_id", "")
                        if wf_id and wf_id in workflows:
                            await websocket.send_json({
                                "type": "workflow_snapshot",
                                "workflow": workflows[wf_id],
                            })

                    else:
                        await websocket.send_json({"type": "ack", "data": data})

                except json.JSONDecodeError:
                    await websocket.send_json({"type": "ack", "data": data})

            except asyncio.TimeoutError:
                # Send keepalive heartbeat
                try:
                    await websocket.send_json({"type": "heartbeat"})
                except Exception:
                    break

    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        logger.warning(f"WebSocket error: {e}")
        manager.disconnect(websocket)
