from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from routers import workflow, websocket, report, history, knowledge, analytics

app = FastAPI(
    title="Cognisphere API",
    description="Autonomous Web Workforce Backend — Agent orchestration, workflow management, and persistent memory",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(workflow.router, prefix="/workflow", tags=["Workflows"])
app.include_router(websocket.router, tags=["WebSocket"])
app.include_router(report.router, tags=["Reports"])
app.include_router(history.router, prefix="/history", tags=["History"])
app.include_router(knowledge.router, tags=["Knowledge"])
app.include_router(analytics.router, prefix="/analytics", tags=["Analytics"])


@app.on_event("startup")
async def startup():
    """Initialize database tables on startup."""
    from services.database import init_db
    await init_db()


@app.get("/")
async def root():
    return {
        "name": "Cognisphere API",
        "version": "2.0.0",
        "description": "Autonomous Web Workforce Backend with Persistent Memory",
    }


@app.get("/health")
async def health():
    return {"status": "healthy"}
