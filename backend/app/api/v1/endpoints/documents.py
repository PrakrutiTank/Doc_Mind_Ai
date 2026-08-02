import os
import shutil
from typing import Any, List
from uuid import UUID
from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    File,
    Form,
    HTTPException,
    UploadFile,
    status,
    Response
)
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.deps import (
    get_db,
    get_current_active_user,
    get_workspace_membership
)
from app.models.user import User, OrganizationMember
from app.repositories.workspace import workspace_repo, collection_repo
from app.repositories.document import document_repo
from app.schemas.document import DocumentResponse, DocumentVersionResponse
from app.services.document_processor import document_processor_service
from app.services.vector_store import vector_store_service
from app.api.v1.endpoints.workspaces import get_collection_membership

router = APIRouter()


@router.post("/collections/{collection_id}/upload", response_model=DocumentResponse, status_code=status.HTTP_201_CREATED)
def upload_document(
    collection_id: UUID,
    background_tasks: BackgroundTasks,
    *,
    db: Session = Depends(get_db),
    file: UploadFile = File(...),
    ocr_enabled: bool = Form(False),
    current_user: User = Depends(get_current_active_user),
    member: OrganizationMember = Depends(get_collection_membership)
) -> Any:
    """
    Upload a document. If a document with the exact same name exists in the collection,
    increment the document's version archive, overwrite the primary file, and queue background
    re-indexing.
    """
    # 1. Enforce Role permissions
    if member.role not in ["owner", "admin", "editor"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient permissions to upload files to this collection."
        )

    collection = collection_repo.get(db, id=collection_id)
    workspace = workspace_repo.get(db, id=collection.workspace_id)

    # 2. Build upload destination folders
    workspace_upload_dir = os.path.join(settings.UPLOAD_DIR, str(workspace.id))
    os.makedirs(workspace_upload_dir, exist_ok=True)
    
    file_extension = file.filename.split(".")[-1]
    safe_filename = file.filename
    storage_path = os.path.join(workspace_upload_dir, f"{safe_filename}")

    # Write temporarily / overwrite
    with open(storage_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
        
    file_size = os.path.getsize(storage_path)

    # 3. Check for document collision to run version updates
    existing_doc = document_repo.get_by_collection_and_name(
        db, collection_id=collection_id, name=safe_filename
    )

    if existing_doc:
        # File collision - archive old version, upgrade index and reset processing
        doc_model = document_repo.create_new_version(
            db,
            db_obj=existing_doc,
            storage_path=storage_path,
            size=file_size,
            uploaded_by_id=current_user.id
        )
    else:
        # Create fresh document metadata entry
        from app.schemas.document import DocumentCreate
        doc_in = DocumentCreate(
            name=safe_filename,
            file_type=file_extension,
            storage_path=storage_path,
            size=file_size,
            collection_id=collection_id,
            uploaded_by_id=current_user.id
        )
        doc_model = document_repo.create(db, obj_in=doc_in)

    # 4. Trigger asynchronous text parsing and ChromaDB embedding calculations
    background_tasks.add_task(
        document_processor_service.process_document,
        db=db,
        document_id=doc_model.id,
        ocr_enabled=ocr_enabled
    )

    return doc_model


@router.get("/workspaces/{workspace_id}/documents", response_model=List[DocumentResponse])
def read_workspace_documents(
    workspace_id: UUID,
    db: Session = Depends(get_db),
    _member: OrganizationMember = Depends(get_workspace_membership)
) -> Any:
    """
    List all documents uploaded to a workspace.
    """
    return document_repo.get_multi_by_workspace(db, workspace_id=workspace_id)


@router.get("/collections/{collection_id}/documents", response_model=List[DocumentResponse])
def read_collection_documents(
    collection_id: UUID,
    db: Session = Depends(get_db),
    _member: OrganizationMember = Depends(get_collection_membership)
) -> Any:
    """
    List all documents inside a specific collection.
    """
    return document_repo.get_multi_by_collection(db, collection_id=collection_id)


def get_document_membership(
    document_id: UUID,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_active_user)
) -> OrganizationMember:
    """Helper validator injecting document membership context."""
    doc = document_repo.get(db, id=document_id)
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found"
        )
    workspace = doc.collection.workspace
    member = organization_member_repo.get_member(
        db, organization_id=workspace.organization_id, user_id=current_user.id
    )
    if not member:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied to document"
        )
    return member


@router.get("/documents/{document_id}", response_model=DocumentResponse)
def read_document(
    document_id: UUID,
    db: Session = Depends(get_db),
    _member: OrganizationMember = Depends(get_document_membership)
) -> Any:
    """
    Retrieve specific details of a document.
    """
    return document_repo.get(db, id=document_id)


@router.get("/documents/{document_id}/download")
def download_document(
    document_id: UUID,
    db: Session = Depends(get_db),
    _member: OrganizationMember = Depends(get_document_membership)
) -> Any:
    """
    Download the raw document binary file from the disk storage.
    """
    doc = document_repo.get(db, id=document_id)
    if not os.path.exists(doc.storage_path):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="File binary not found on disk"
        )
    return FileResponse(
        path=doc.storage_path,
        filename=doc.name,
        media_type="application/octet-stream"
    )


@router.delete("/documents/{document_id}", status_code=status.HTTP_204_NO_CONTENT, response_class=Response)
def delete_document(
    document_id: UUID,
    *,
    db: Session = Depends(get_db),
    member: OrganizationMember = Depends(get_document_membership)
) -> Response:
    """
    Remove a document, clear its vector chunks from ChromaDB, and delete its binary file.
    """
    if member.role not in ["owner", "admin", "editor"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Insufficient permissions to delete documents."
        )

    doc = document_repo.get(db, id=document_id)
    workspace = doc.collection.workspace

    # 1. Clear vector embeddings from ChromaDB
    try:
        vector_store_service.delete_document_vectors(
            workspace_settings=workspace.settings,
            collection_name=workspace.chroma_collection_name,
            document_id=doc.id
        )
    except Exception as e:
        print(f"Failed to clear ChromaDB vectors during document deletion: {e}")

    # 2. Delete file binary from local disk
    if os.path.exists(doc.storage_path):
        try:
            os.remove(doc.storage_path)
        except OSError as e:
            print(f"Failed to remove local file during document deletion: {e}")

    # 3. Clean up DB records
    document_repo.remove(db, id=document_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/documents/{document_id}/versions", response_model=List[DocumentVersionResponse])
def read_document_versions(
    document_id: UUID,
    db: Session = Depends(get_db),
    _member: OrganizationMember = Depends(get_document_membership)
) -> Any:
    """
    Retrieve version archive listings of a document.
    """
    doc = document_repo.get(db, id=document_id)
    return doc.versions


from app.repositories.user import organization_member_repo
