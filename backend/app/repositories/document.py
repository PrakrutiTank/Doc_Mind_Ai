from typing import Any, List, Optional
from sqlalchemy.orm import Session
from app.models.document import Document, DocumentVersion
from app.models.workspace import Collection
from app.repositories.base import BaseRepository
from app.schemas.document import DocumentCreate, DocumentUpdate


class DocumentRepository(BaseRepository[Document, DocumentCreate, DocumentUpdate]):
    def get_by_collection_and_name(
        self, db: Session, *, collection_id: Any, name: str
    ) -> Optional[Document]:
        """Retrieve a document by name within a specific collection directory."""
        return (
            db.query(Document)
            .filter(Document.collection_id == collection_id, Document.name == name)
            .first()
        )

    def get_multi_by_collection(
        self, db: Session, *, collection_id: Any, skip: int = 0, limit: int = 100
    ) -> List[Document]:
        """Fetch all documents belonging to a collection folder."""
        return (
            db.query(Document)
            .filter(Document.collection_id == collection_id)
            .offset(skip)
            .limit(limit)
            .all()
        )

    def get_multi_by_workspace(
        self, db: Session, *, workspace_id: Any, skip: int = 0, limit: int = 100
    ) -> List[Document]:
        """Fetch all documents inside a workspace across all collections."""
        return (
            db.query(Document)
            .join(Collection)
            .filter(Collection.workspace_id == workspace_id)
            .offset(skip)
            .limit(limit)
            .all()
        )

    def create_new_version(
        self, db: Session, *, db_obj: Document, storage_path: str, size: int, uploaded_by_id: Any
    ) -> Document:
        """
        Update the current active file parameters and archive the previous state
        in the DocumentVersion table.
        """
        # Increment version counters
        old_version_number = db_obj.version
        new_version_number = old_version_number + 1
        
        # Create historical archive snapshot of the current state
        archive_version = DocumentVersion(
            document_id=db_obj.id,
            version_number=old_version_number,
            storage_path=db_obj.storage_path,
            size=db_obj.size,
            uploaded_by_id=db_obj.uploaded_by_id
        )
        db.add(archive_version)
        
        # Update active document metadata references
        db_obj.version = new_version_number
        db_obj.storage_path = storage_path
        db_obj.size = size
        db_obj.uploaded_by_id = uploaded_by_id
        db_obj.status = "pending"  # Reset status so the RAG ingestion pipeline parses the update
        
        db.add(db_obj)
        db.commit()
        db.refresh(db_obj)
        
        return db_obj


# Instantiate singleton for dependency injection
document_repo = DocumentRepository(Document)
