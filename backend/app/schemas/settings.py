from datetime import datetime
from typing import Optional
from uuid import UUID
from pydantic import BaseModel, Field, field_validator


class WorkspaceSettingsBase(BaseModel):
    llm_provider: str = Field("groq", description="Groq, OpenAI, or Ollama LLM endpoint provider")
    llm_model: str = Field("llama-3.1-70b-versatile", description="Model identifier to query")
    embedding_model: str = Field("all-MiniLM-L6-v2", description="Sentence Transformer embedder name")
    chunk_size: int = Field(1000, ge=100, le=10000, description="RAG parsing characters partition length")
    chunk_overlap: int = Field(200, ge=0, description="Sliding window token overlap margin")
    top_k: int = Field(4, ge=1, le=50, description="Maximum vector chunks to extract per query")
    temperature: float = Field(0.0, ge=0.0, le=2.0, description="LLM generation creativity parameters")


class WorkspaceSettingsUpdate(BaseModel):
    llm_provider: Optional[str] = None
    llm_model: Optional[str] = None
    embedding_model: Optional[str] = None
    chunk_size: Optional[int] = Field(None, ge=100, le=10000)
    chunk_overlap: Optional[int] = Field(None, ge=0)
    top_k: Optional[int] = Field(None, ge=1, le=50)
    temperature: Optional[float] = Field(None, ge=0.0, le=2.0)

    @field_validator("llm_provider")
    @classmethod
    def validate_provider(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and v.lower() not in ["openai", "ollama", "groq"]:
            raise ValueError("LLM provider must be either 'openai', 'ollama', or 'groq'")
        return v.lower() if v is not None else None


class WorkspaceSettingsResponse(WorkspaceSettingsBase):
    id: UUID
    workspace_id: UUID
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True
