"""
Database Models — SQLAlchemy ORM models for persistent storage.
Includes: WorkflowHistory, AgentHistory, ExecutionLogs, MemoryGraphNode.
"""

from sqlalchemy import (
    Column, String, Integer, Float, DateTime, Text, ForeignKey, JSON, Boolean
)
from sqlalchemy.orm import declarative_base, relationship
from datetime import datetime
import enum

Base = declarative_base()


class WorkflowStatus(str, enum.Enum):
    IDLE = "idle"
    RUNNING = "running"
    COMPLETED = "completed"
    FAILED = "failed"
    STOPPED = "stopped"


class AgentType(str, enum.Enum):
    SEARCH = "search"
    EXTRACTION = "extraction"
    VERIFICATION = "verification"
    NEGOTIATION = "negotiation"
    REPORT = "report"


# ─────────────────────────── Workflow History ───────────────────────────


class WorkflowHistory(Base):
    __tablename__ = "workflow_history"

    id = Column(String, primary_key=True)
    goal = Column(Text, nullable=False)
    status = Column(String, default="running")
    agents_used = Column(JSON, default=[])          # list of agent type strings
    websites_visited = Column(JSON, default=[])      # list of URL strings
    actions_performed = Column(JSON, default=[])     # list of action dicts
    success_rate = Column(Float, default=0.0)        # 0.0 - 1.0
    execution_time = Column(Float, default=0.0)      # seconds
    report_data = Column(JSON, default={})           # final report if any
    created_at = Column(DateTime, default=datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)

    agents = relationship("AgentHistory", back_populates="workflow", cascade="all, delete-orphan")
    logs = relationship("ExecutionLog", back_populates="workflow", cascade="all, delete-orphan")


# ─────────────────────────── Agent History ───────────────────────────


class AgentHistory(Base):
    __tablename__ = "agent_history"

    id = Column(String, primary_key=True)
    workflow_id = Column(String, ForeignKey("workflow_history.id"))
    agent_type = Column(String, nullable=False)
    name = Column(String, nullable=False)
    status = Column(String, default="queued")
    execution_time = Column(Float, default=0.0)
    steps_performed = Column(JSON, default=[])       # list of step strings
    websites_visited = Column(JSON, default=[])      # URLs this agent visited
    actions_performed = Column(JSON, default=[])     # actions this agent took
    result_summary = Column(Text, nullable=True)     # brief result text
    created_at = Column(DateTime, default=datetime.utcnow)

    workflow = relationship("WorkflowHistory", back_populates="agents")


# ─────────────────────────── Execution Logs ───────────────────────────


class ExecutionLog(Base):
    __tablename__ = "execution_logs"

    id = Column(String, primary_key=True)
    workflow_id = Column(String, ForeignKey("workflow_history.id"))
    agent_name = Column(String, nullable=True)
    timestamp = Column(DateTime, default=datetime.utcnow)
    message = Column(Text, nullable=False)
    level = Column(String, default="info")

    workflow = relationship("WorkflowHistory", back_populates="logs")


# ─────────────────────────── Memory Graph ───────────────────────────


class MemoryGraphNode(Base):
    __tablename__ = "memory_graph"

    id = Column(String, primary_key=True)
    node_type = Column(String, nullable=False)      # website, page, ui_element, action, outcome
    label = Column(String, nullable=False)
    domain = Column(String, nullable=True, index=True)  # e.g. "linkedin.com"
    data = Column(JSON, default={})                 # Action details, selectors, etc.
    ui_metadata = Column(JSON, default={})          # Visual info, coordinates, nearby text
    parent_id = Column(String, ForeignKey("memory_graph.id"), nullable=True)
    connections = Column(JSON, default=[])          # list of node IDs this connects to
    
    success_count = Column(Integer, default=0)
    fail_count = Column(Integer, default=0)
    success_rate = Column(Float, default=0.0)       # Calculated as success / (success + fail)
    path_reliability = Column(Float, default=0.0)   # Reliability score for navigation paths
    
    last_used = Column(DateTime, default=datetime.utcnow)
    created_at = Column(DateTime, default=datetime.utcnow)
    access_count = Column(Integer, default=0)

    children = relationship("MemoryGraphNode", backref="parent", remote_side=[id])


# ─────────────────────────── Reusable Workflows ───────────────────────────


class ReusableWorkflow(Base):
    __tablename__ = "reusable_workflows"

    id = Column(String, primary_key=True)
    goal_pattern = Column(String, nullable=False, unique=True)
    task_list = Column(JSON, nullable=False)  # list of task identifiers
    use_count = Column(Integer, default=0)
    last_used = Column(DateTime, default=datetime.utcnow)
    created_at = Column(DateTime, default=datetime.utcnow)


# ─────────────────────────── Final Reports ───────────────────────────────


class Report(Base):
    __tablename__ = "reports"

    id = Column(String, primary_key=True)
    workflow_id = Column(String, ForeignKey("workflow_history.id"), unique=True)
    vendor_name = Column(String, nullable=True)
    website = Column(String, nullable=True)
    registration_status = Column(String, nullable=True)
    risk_score = Column(Integer, default=100)
    compliance_score = Column(Integer, default=0)
    data = Column(JSON, default={})  # Full structured report details
    created_at = Column(DateTime, default=datetime.utcnow)

    workflow = relationship("WorkflowHistory", backref="report")


# ─────────────────────────── Global Analytics ───────────────────────────


class GlobalAnalytics(Base):
    __tablename__ = "global_analytics"

    id = Column(Integer, primary_key=True)  # Always 1
    total_workflows = Column(Integer, default=0)
    successful_workflows = Column(Integer, default=0)
    failed_workflows = Column(Integer, default=0)
    average_execution_time = Column(Float, default=0.0)
    most_used_websites = Column(JSON, default=[])  # Top domains
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
