from fastapi import APIRouter

from app.api.v1.endpoints import (
    auth,
    workspaces,
    documents,
    chat,
    ai_tools,
    admin,
    settings
)

api_router = APIRouter()

# Register Auth endpoints under "/auth" namespace
api_router.include_router(auth.router, prefix="/auth", tags=["authentication"])

# Register Workspace & Collection lifecycles
api_router.include_router(workspaces.router, tags=["workspaces & collections"])

# Register Document processing & storage
api_router.include_router(documents.router, tags=["documents"])

# Register RAG Streaming & History
api_router.include_router(chat.router, tags=["conversations & Q&A"])

# Register Workspace Settings configurations
api_router.include_router(settings.router, tags=["configurations"])

# Register advanced AI summaries, quizzes and translations
api_router.include_router(ai_tools.router, prefix="/ai", tags=["AI analysis tools"])

# Register Admin dashboard controls under "/admin" namespace
api_router.include_router(admin.router, prefix="/admin", tags=["SaaS administration"])
