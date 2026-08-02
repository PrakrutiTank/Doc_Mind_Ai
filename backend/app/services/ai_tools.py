import json
import re
from typing import Any, Dict, List, Optional
from uuid import UUID
from sqlalchemy.orm import Session

from langchain_core.messages import SystemMessage, HumanMessage

from app.models.document import Document
from app.repositories.document import document_repo
from app.repositories.workspace import workspace_repo
from app.services.vector_store import vector_store_service
from app.services.rag import get_llm_model


class AIToolsService:
    def _read_document_text(self, db: Session, document: Document, max_chars: int = 15000) -> str:
        """
        Load document text directly from its storage path up to a safe character ceiling
        to prevent LLM context window issues.
        """
        file_path = document.storage_path
        file_type = document.file_type.lower()
        
        if not os.path.exists(file_path):
            raise FileNotFoundError(f"Source file not found at path: {file_path}")

        # Import helper parsing functions
        from app.services.document_processor import document_processor_service
        try:
            parsed_docs = document_processor_service.parse_file(file_path, file_type, ocr_enabled=True)
            full_text = "\n".join([d.page_content for d in parsed_docs])
            return full_text[:max_chars]
        except Exception as parse_err:
            raise ValueError(f"Failed to read file for AI analysis: {parse_err}")

    def _extract_json_from_llm(self, text: str) -> str:
        """
        Clean markdown block formatting (e.g. ```json ... ```) to extract a raw JSON string.
        """
        cleaned = text.strip()
        # Find JSON array or dictionary block
        match = re.search(r"(\[.*\]|\{.*\})", cleaned, re.DOTALL)
        if match:
            return match.group(1)
        return cleaned

    def summarize_document(self, db: Session, document_id: UUID) -> str:
        """Generate a concise executive summary and key findings."""
        doc = document_repo.get(db, id=document_id)
        workspace = doc.collection.workspace
        text = self._read_document_text(db, doc)

        system_prompt = (
            "You are an expert document summarizer. "
            "Write a concise executive summary of the document, followed by a bulleted list of the main findings and takeaways. "
            "Use clean Markdown formatting."
        )
        user_prompt = f"Document content:\n{text}\n\nSummary:"

        llm = get_llm_model(workspace.settings)
        response = llm.invoke([SystemMessage(content=system_prompt), HumanMessage(content=user_prompt)])
        return response.content

    def extract_key_points(self, db: Session, document_id: UUID) -> str:
        """Extract main conceptual key points and action items."""
        doc = document_repo.get(db, id=document_id)
        workspace = doc.collection.workspace
        text = self._read_document_text(db, doc)

        system_prompt = (
            "You are an expert research analyst. "
            "Extract the key points, core concepts, and any action items mentioned in the text. "
            "Group them logically with headings using Markdown."
        )
        user_prompt = f"Document content:\n{text}\n\nKey takeaways:"

        llm = get_llm_model(workspace.settings)
        response = llm.invoke([SystemMessage(content=system_prompt), HumanMessage(content=user_prompt)])
        return response.content

    def generate_flashcards(self, db: Session, document_id: UUID) -> List[Dict[str, str]]:
        """Generate structured question/answer flashcards."""
        doc = document_repo.get(db, id=document_id)
        workspace = doc.collection.workspace
        text = self._read_document_text(db, doc, max_chars=10000)

        system_prompt = (
            "You are an educational assistant. Generate 8-10 flashcards to test a student's knowledge on this text. "
            "You MUST return ONLY a valid JSON list of objects, where each object contains 'question' and 'answer' keys. "
            "Example format:\n"
            '[{"question": "What is the capital of France?", "answer": "Paris"}]\n'
            "Do not include any explanation, markdown formatting, or prefix code blocks. Return raw JSON text."
        )
        user_prompt = f"Document content:\n{text}"

        llm = get_llm_model(workspace.settings)
        response = llm.invoke([SystemMessage(content=system_prompt), HumanMessage(content=user_prompt)])
        
        try:
            json_str = self._extract_json_from_llm(response.content)
            return json.loads(json_str)
        except Exception:
            return [{"question": "Failed to parse generated flashcards.", "answer": "LLM did not return correct JSON output."}]

    def generate_quiz(self, db: Session, document_id: UUID) -> List[Dict[str, Any]]:
        """Generate a multiple-choice quiz with options and answer keys."""
        doc = document_repo.get(db, id=document_id)
        workspace = doc.collection.workspace
        text = self._read_document_text(db, doc, max_chars=10000)

        system_prompt = (
            "You are a teacher. Create a 5-question multiple choice quiz testing the contents of the text. "
            "You MUST return ONLY a valid JSON list of objects, where each object has fields: "
            "'question' (str), 'options' (list of 4 strings), and 'answer' (string matching the exact correct option text). "
            "Do not include markdown tags. Return raw JSON text."
        )
        user_prompt = f"Document content:\n{text}"

        llm = get_llm_model(workspace.settings)
        response = llm.invoke([SystemMessage(content=system_prompt), HumanMessage(content=user_prompt)])
        
        try:
            json_str = self._extract_json_from_llm(response.content)
            return json.loads(json_str)
        except Exception:
            return [{
                "question": "Failed to parse generated quiz.",
                "options": ["Error", "Retry", "Contact Admin", "LLM Error"],
                "answer": "Error"
            }]

    def compare_documents(self, db: Session, doc_a_id: UUID, doc_b_id: UUID) -> str:
        """Compare two documents, highlighting differences and contradictions."""
        doc_a = document_repo.get(db, id=doc_a_id)
        doc_b = document_repo.get(db, id=doc_b_id)
        workspace = doc_a.collection.workspace
        
        text_a = self._read_document_text(db, doc_a, max_chars=8000)
        text_b = self._read_document_text(db, doc_b, max_chars=8000)

        system_prompt = (
            "You are a comparative analyst. "
            "Compare the two provided text segments. Identify key similarities, differences, contradictions, "
            "and distinct viewpoints between Document A and Document B. Format clearly using Markdown headers and tables."
        )
        user_prompt = (
            f"Document A ({doc_a.name}):\n{text_a}\n\n"
            f"Document B ({doc_b.name}):\n{text_b}\n\n"
            f"Comparative analysis:"
        )

        llm = get_llm_model(workspace.settings)
        response = llm.invoke([SystemMessage(content=system_prompt), HumanMessage(content=user_prompt)])
        return response.content

    def explain_paragraph(self, db: Session, document_id: UUID, paragraph: str) -> str:
        """Deconstruct and explain a complex sentence or paragraph in plain terms."""
        doc = document_repo.get(db, id=document_id)
        workspace = doc.collection.workspace

        system_prompt = (
            "You are an educator. "
            "Deconstruct the user's paragraph. Explain its core arguments, terms, and context "
            "in simple, digestible terms. Use analogies if applicable."
        )
        user_prompt = f"Paragraph to explain:\n{paragraph}"

        llm = get_llm_model(workspace.settings)
        response = llm.invoke([SystemMessage(content=system_prompt), HumanMessage(content=user_prompt)])
        return response.content

    def translate_document(self, db: Session, document_id: UUID, target_language: str) -> str:
        """Translate the document text into a target language."""
        doc = document_repo.get(db, id=document_id)
        workspace = doc.collection.workspace
        text = self._read_document_text(db, doc, max_chars=8000)

        system_prompt = (
            f"You are a professional translator. Translate the user's text into {target_language}. "
            f"Maintain the original document format, tone, and technical terminology."
        )
        user_prompt = f"Text to translate:\n{text}"

        llm = get_llm_model(workspace.settings)
        response = llm.invoke([SystemMessage(content=system_prompt), HumanMessage(content=user_prompt)])
        return response.content

    def generate_meeting_notes(self, db: Session, document_id: UUID) -> str:
        """Summarize conversational audio transcripts into professional meeting notes."""
        doc = document_repo.get(db, id=document_id)
        workspace = doc.collection.workspace
        text = self._read_document_text(db, doc)

        system_prompt = (
            "You are a secretarial AI. Formulate professional meeting minutes from the provided audio transcription. "
            "Include: Meeting Date/Topic, List of Speakers (if identifiable), Summary of discussions, "
            "Action Items (bulleted with assignees if clear), and Next Steps. Format with Markdown."
        )
        user_prompt = f"Transcript to structure:\n{text}"

        llm = get_llm_model(workspace.settings)
        response = llm.invoke([SystemMessage(content=system_prompt), HumanMessage(content=user_prompt)])
        return response.content

    def generate_faqs(self, db: Session, document_id: UUID) -> List[Dict[str, str]]:
        """Extract frequently asked questions and corresponding answers from the file."""
        doc = document_repo.get(db, id=document_id)
        workspace = doc.collection.workspace
        text = self._read_document_text(db, doc, max_chars=10000)

        system_prompt = (
            "You are a customer support manager. Create a list of 5-8 Frequently Asked Questions (FAQ) with answers "
            "based on the document. Return ONLY a valid JSON list of objects containing 'question' and 'answer' fields. "
            "Do not include markdown tags. Return raw JSON text."
        )
        user_prompt = f"Document content:\n{text}"

        llm = get_llm_model(workspace.settings)
        response = llm.invoke([SystemMessage(content=system_prompt), HumanMessage(content=user_prompt)])
        
        try:
            json_str = self._extract_json_from_llm(response.content)
            return json.loads(json_str)
        except Exception:
            return [{"question": "Failed to generate FAQs.", "answer": "LLM did not return correct JSON."}]

    def find_similar_documents(
        self, db: Session, document_id: UUID, workspace_id: UUID
    ) -> List[Dict[str, Any]]:
        """
        Use vector space queries to identify other documents in the workspace
        that share high semantic similarity.
        """
        workspace = workspace_repo.get(db, id=workspace_id)
        doc = document_repo.get(db, id=document_id)
        
        # 1. Fetch ChromaDB wrapper instance
        vdb = vector_store_service.get_vector_db(
            workspace_settings=workspace.settings,
            collection_name=workspace.chroma_collection_name
        )
        
        # 2. Extract embedding representational features of document A
        # Get raw collection client of ChromaDB
        chroma_col = vdb._collection
        
        # Query chunks belonging to document_id
        res = chroma_col.get(
            where={"document_id": str(document_id)},
            include=["embeddings"]
        )
        
        if not res or not res.get("embeddings") or len(res["embeddings"]) == 0:
            return []
            
        # Use first chunk embedding as doc representation
        doc_embedding = res["embeddings"][0]
        
        # 3. Search for other documents inside the collection excluding document_id
        similarity_results = chroma_col.query(
            query_embeddings=[doc_embedding],
            n_results=10,
            where={"document_id": {"$ne": str(document_id)}}
        )
        
        if not similarity_results or not similarity_results.get("metadatas"):
            return []
            
        # Aggregate scores (distances) per unique document_id
        doc_scores = {}
        for index, metadata_list in enumerate(similarity_results["metadatas"]):
            for i, metadata in enumerate(metadata_list):
                target_doc_id = metadata.get("document_id")
                target_doc_name = metadata.get("filename", "Unknown")
                distance = similarity_results["distances"][index][i]
                
                # Chroma uses L2 distance (lower is more similar).
                # Convert to custom similarity score: 1 / (1 + distance)
                similarity = round(1 / (1 + distance), 4)
                
                if target_doc_id not in doc_scores:
                    doc_scores[target_doc_id] = {
                        "id": target_doc_id,
                        "name": target_doc_name,
                        "score": similarity
                    }
                else:
                    # Keep maximum similarity score
                    doc_scores[target_doc_id]["score"] = max(
                        doc_scores[target_doc_id]["score"], similarity
                    )
                    
        # Sort documents by similarity score
        sorted_docs = sorted(doc_scores.values(), key=lambda x: x["score"], reverse=True)
        return sorted_docs[:5]


import os
ai_tools_service = AIToolsService()
