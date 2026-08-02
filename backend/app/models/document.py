from sqlalchemy import Column, ForeignKey, Integer, String
from sqlalchemy.orm import relationship
from app.core.database import Base
from app.models.base import BaseIdMixin, BaseTimeMixin


class Document(Base, BaseIdMixin, BaseTimeMixin):
    __tablename__ = "documents"

    collection_id = Column(
        ForeignKey("collections.id", ondelete="CASCADE"),
        nullable=False
    )
    name = Column(String, nullable=False)
    file_type = Column(String, nullable=False)  # pdf, docx, txt, md, pptx, xlsx, csv, png/jpg (ocr)
    storage_path = Column(String, nullable=False)
    size = Column(Integer, nullable=False)  # size in bytes
    version = Column(Integer, default=1, nullable=False)
    
    # Processing status for RAG pipeline: pending, processing, completed, failed
    status = Column(String, default="pending", nullable=False)
    error_message = Column(String, nullable=True)
    
    uploaded_by_id = Column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True
    )

    # Relationships
    collection = relationship("Collection", back_populates="documents")
    uploaded_by = relationship("User")
    versions = relationship(
        "DocumentVersion",
        back_populates="document",
        cascade="all, delete-orphan"
    )


class DocumentVersion(Base, BaseIdMixin, BaseTimeMixin):
    __tablename__ = "document_versions"

    document_id = Column(
        ForeignKey("documents.id", ondelete="CASCADE"),
        nullable=False
    )
    version_number = Column(Integer, nullable=False)
    storage_path = Column(String, nullable=False)
    size = Column(Integer, nullable=False)
    uploaded_by_id = Column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True
    )

    # Relationships
    document = relationship("Document", back_populates="versions")
    uploaded_by = relationship("User")
