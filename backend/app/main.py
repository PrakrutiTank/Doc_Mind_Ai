import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.database import Base, engine, SessionLocal
from app.api.v1.api import api_router
from app.repositories.user import user_repo
from app.schemas.user import UserCreate


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    FastAPI Lifespan manager. Handles startup resource pooling,
    auto-creates database tables, and seeds the default administrator account.
    """
    # 1. Ensure local document storage directory exists
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    
    # 2. Build PostgreSQL database tables if they do not exist
    Base.metadata.create_all(bind=engine)
    
    # 3. Seed initial platform administrator (superuser)
    db = SessionLocal()
    try:
        admin_user = user_repo.get_by_email(db, email=settings.FIRST_SUPERUSER_EMAIL)
        if not admin_user:
            superuser_in = UserCreate(
                email=settings.FIRST_SUPERUSER_EMAIL,
                password=settings.FIRST_SUPERUSER_PASSWORD,
                full_name="Platform Administrator",
                is_superuser=True
            )
            user_repo.create(db, obj_in=superuser_in)
            print(f"DocMind AI Seed: Created superuser '{settings.FIRST_SUPERUSER_EMAIL}'")
    except Exception as e:
        print(f"DocMind AI Seed Error: Failed to seed default administrator: {e}")
    finally:
        db.close()
        
    yield
    # Shutdown tasks go here if needed


# Initialize FastAPI app
app = FastAPI(
    title=settings.PROJECT_NAME,
    description="DocMind AI: Multi-tenant Knowledge Management Platform RAG Backend Services.",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc"
)

# Configure Cross-Origin Resource Sharing (CORS)
# Allows our Vite React client to communicate with backend APIs
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify frontend domain e.g., ["http://localhost:3000"]
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount assembled v1 API routes
app.include_router(api_router, prefix=settings.API_V1_STR)


@app.get("/", tags=["healthcheck"])
def read_root():
    """Simple API check routing endpoint."""
    return {
        "status": "healthy",
        "project": settings.PROJECT_NAME,
        "api_version": "v1.0.0"
    }
