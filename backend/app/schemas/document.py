from datetime import datetime
from typing import Optional
from uuid import UUID
from pydantic import BaseModel


# ==========================================
# Document Schemas
# ==========================================

class DocumentBase(BaseModel):
    name: str
    file_type: str
    size: int


class DocumentCreate(DocumentBase):
    collection_id: UUID
    storage_path: str
    uploaded_by_id: Optional[UUID] = None


class DocumentUpdate(BaseModel):
    name: Optional[str] = None
    status: Optional[str] = None  # "pending", "processing", "completed", "failed"
    error_message: Optional[str] = None
    version: Optional[int] = None


class DocumentResponse(DocumentBase):
    id: UUID
    collection_id: UUID
    version: int
    status: str
    error_message: Optional[str] = None
    uploaded_by_id: Optional[UUID] = None
    created_at: datetime

    class Config:
        from_attributes = True


# ==========================================
# Document Version History Schemas
# ==========================================

class DocumentVersionResponse(BaseModel):
    id: UUID
    document_id: UUID
    version_number: int
    size: int
    uploaded_by_id: Optional[UUID] = None
    created_at: datetime

    class Config:
        from_attributes = True


# ==========================================
# Ingestion Overrides Payload
# ==========================================

class DocumentIngestConfig(BaseModel):
    chunk_size: Optional[int] = None
    chunk_overlap: Optional[int] = None
    ocr_enabled: bool = False
