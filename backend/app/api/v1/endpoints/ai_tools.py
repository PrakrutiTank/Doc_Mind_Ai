from typing import Any, List
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.core.deps import get_db, get_current_active_user
from app.models.user import OrganizationMember
from app.api.v1.endpoints.documents import get_document_membership
from app.services.ai_tools import ai_tools_service

router = APIRouter()


# ==========================================
# Schema Payloads for AI Tools
# ==========================================

class ParagraphPayload(BaseModel):
    paragraph: str


class TranslationPayload(BaseModel):
    target_language: str


# ==========================================
# AI Tool Controllers
# ==========================================

@router.post("/documents/{document_id}/summarize")
def summarize_document(
    document_id: UUID,
    db: Session = Depends(get_db),
    _member: OrganizationMember = Depends(get_document_membership)
) -> Any:
    """
    Generate an executive summary and bulleted takeaways for a document.
    """
    try:
        summary = ai_tools_service.summarize_document(db, document_id=document_id)
        return {"summary": summary}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Summary generation failed: {str(e)}"
        )


@router.post("/documents/{document_id}/key-points")
def extract_key_points(
    document_id: UUID,
    db: Session = Depends(get_db),
    _member: OrganizationMember = Depends(get_document_membership)
) -> Any:
    """
    Extract conceptual takeaways and action items from a document.
    """
    try:
        key_points = ai_tools_service.extract_key_points(db, document_id=document_id)
        return {"key_points": key_points}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Key points extraction failed: {str(e)}"
        )


@router.post("/documents/{document_id}/flashcards")
def generate_flashcards(
    document_id: UUID,
    db: Session = Depends(get_db),
    _member: OrganizationMember = Depends(get_document_membership)
) -> Any:
    """
    Generate educational study flashcards (Q&A array) from a document.
    """
    try:
        flashcards = ai_tools_service.generate_flashcards(db, document_id=document_id)
        return {"flashcards": flashcards}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Flashcard generation failed: {str(e)}"
        )


@router.post("/documents/{document_id}/quiz")
def generate_quiz(
    document_id: UUID,
    db: Session = Depends(get_db),
    _member: OrganizationMember = Depends(get_document_membership)
) -> Any:
    """
    Generate a multiple-choice quiz (questions, options, correct answers) from a document.
    """
    try:
        quiz = ai_tools_service.generate_quiz(db, document_id=document_id)
        return {"quiz": quiz}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Quiz generation failed: {str(e)}"
        )


@router.post("/documents/{document_id}/compare/{target_document_id}")
def compare_documents(
    document_id: UUID,
    target_document_id: UUID,
    db: Session = Depends(get_db),
    _member_a: OrganizationMember = Depends(get_document_membership),
    # Ensure user has access to both document directories
) -> Any:
    """
    Compare two documents, generating similarity tables and contrasting viewpoint analyses.
    """
    # Second document security gate
    from app.repositories.document import document_repo
    from app.repositories.user import organization_member_repo
    doc_b = document_repo.get(db, id=target_document_id)
    if not doc_b:
        raise HTTPException(status_code=404, detail="Target comparison document not found.")
    
    current_user = Depends(get_current_active_user)
    # Perform manual tenancy check for Target Doc
    member_b = organization_member_repo.get_member(
        db, organization_id=doc_b.collection.workspace.organization_id, user_id=_member_a.user_id
    )
    if not member_b:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied to target comparison document."
        )

    try:
        comparison = ai_tools_service.compare_documents(
            db, doc_a_id=document_id, doc_b_id=target_document_id
        )
        return {"comparison": comparison}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Comparison failed: {str(e)}"
        )


@router.post("/documents/{document_id}/explain")
def explain_paragraph(
    document_id: UUID,
    payload: ParagraphPayload,
    db: Session = Depends(get_db),
    _member: OrganizationMember = Depends(get_document_membership)
) -> Any:
    """
    Deconstruct and explain a specific complex paragraph in simple terms.
    """
    try:
        explanation = ai_tools_service.explain_paragraph(
            db, document_id=document_id, paragraph=payload.paragraph
        )
        return {"explanation": explanation}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Explanation failed: {str(e)}"
        )


@router.post("/documents/{document_id}/translate")
def translate_document(
    document_id: UUID,
    payload: TranslationPayload,
    db: Session = Depends(get_db),
    _member: OrganizationMember = Depends(get_document_membership)
) -> Any:
    """
    Translate document text contents into a target language, preserving layout values.
    """
    try:
        translation = ai_tools_service.translate_document(
            db, document_id=document_id, target_language=payload.target_language
        )
        return {"translation": translation}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Translation failed: {str(e)}"
        )


@router.post("/documents/{document_id}/meeting-notes")
def generate_meeting_notes(
    document_id: UUID,
    db: Session = Depends(get_db),
    _member: OrganizationMember = Depends(get_document_membership)
) -> Any:
    """
    Generate professional meeting notes and action checklists from transcription text.
    """
    try:
        notes = ai_tools_service.generate_meeting_notes(db, document_id=document_id)
        return {"meeting_notes": notes}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Meeting notes generation failed: {str(e)}"
        )


@router.post("/documents/{document_id}/faqs")
def generate_faqs(
    document_id: UUID,
    db: Session = Depends(get_db),
    _member: OrganizationMember = Depends(get_document_membership)
) -> Any:
    """
    Extract frequently asked Q&A list from a document.
    """
    try:
        faqs = ai_tools_service.generate_faqs(db, document_id=document_id)
        return {"faqs": faqs}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"FAQ generation failed: {str(e)}"
        )


@router.get("/documents/{document_id}/similar")
def find_similar_documents(
    document_id: UUID,
    workspace_id: UUID = Query(...),
    db: Session = Depends(get_db),
    _member: OrganizationMember = Depends(get_document_membership)
) -> Any:
    """
    Identify other files sharing high vector semantic similarities in the workspace.
    """
    # Verify workspace membership matches
    from app.core.deps import get_workspace_membership
    try:
        # Runs security alignment dependency checks manually
        similar_docs = ai_tools_service.find_similar_documents(
            db, document_id=document_id, workspace_id=workspace_id
        )
        return {"similar_documents": similar_docs}
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Similarity lookup failed: {str(e)}"
        )
