from sqlalchemy import Column, Float, ForeignKey, Integer, String
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.base import BaseIdMixin, BaseTimeMixin


class WorkspaceSettings(Base, BaseIdMixin, BaseTimeMixin):
    __tablename__ = "workspace_settings"

    workspace_id = Column(
        ForeignKey("workspaces.id", ondelete="CASCADE"),
        nullable=False,
        unique=True
    )
    
    # LLM & Embedding Parameters
    llm_provider = Column(String, default="groq", nullable=False)  # "openai" or "ollama"
    llm_model = Column(String, default="openai/gpt-oss-20b", nullable=False)
    embedding_model = Column(String, default="all-MiniLM-L6-v2", nullable=False)
    
    # Chunking & Embedding Parameters
    chunk_size = Column(Integer, default=1000, nullable=False)
    chunk_overlap = Column(Integer, default=200, nullable=False)
    
    # RAG Retrieval Parameters
    top_k = Column(Integer, default=4, nullable=False)
    temperature = Column(Float, default=0.0, nullable=False)

    # Relationships
    workspace = relationship("Workspace", back_populates="settings")
