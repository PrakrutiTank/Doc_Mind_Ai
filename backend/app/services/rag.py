import json
from typing import Any, Generator, Optional
from uuid import UUID
from sqlalchemy.orm import Session

from langchain_openai import ChatOpenAI
from langchain_community.chat_models import ChatOllama
from langchain_groq import ChatGroq
from langchain_core.messages import SystemMessage, HumanMessage

from app.core.config import settings
from app.models.settings import WorkspaceSettings
from app.repositories.chat import chat_message_repo
from app.schemas.chat import ChatMessageCreate
from app.services.vector_store import vector_store_service


def get_llm_model(workspace_settings: WorkspaceSettings) -> Any:
    """Resolve and instantiate the LLM interface based on workspace configuration."""
    provider = workspace_settings.llm_provider.lower()
    model_name = workspace_settings.llm_model
    temp = workspace_settings.temperature

    if provider == "openai":
        if not settings.OPENAI_API_KEY:
            raise ValueError("OpenAI API Key is missing. Please configure it in your Settings.")
        return ChatOpenAI(
            model=model_name,
            temperature=temp,
            openai_api_key=settings.OPENAI_API_KEY,
            streaming=True
        )
    elif provider == "groq":
        if not settings.GROQ_API_KEY:
            raise ValueError("Groq API Key is missing. Please configure it in your Settings.")
        return ChatGroq(
            model_name=model_name,
            temperature=temp,
            groq_api_key=settings.GROQ_API_KEY,
            streaming=True
        )
    elif provider == "ollama":
        return ChatOllama(
            base_url=settings.OLLAMA_BASE_URL,
            model=model_name,
            temperature=temp
        )
    else:
        raise ValueError(f"Unsupported LLM Provider: {provider}")


class RAGService:
    def stream_rag_response(
        self,
        db: Session,
        session_id: UUID,
        workspace_settings: WorkspaceSettings,
        chroma_collection_name: str,
        query: str,
        collection_id: Optional[UUID] = None
    ) -> Generator[str, None, None]:
        """
        Extract relevant context from vector database, format prompt templates,
        stream LLM tokens, and log conversation history inside PostgreSQL database.
        """
        # 1. Search semantic vector space
        chunks = vector_store_service.similarity_search(
            workspace_settings=workspace_settings,
            collection_name=chroma_collection_name,
            query=query,
            collection_id=collection_id
        )

        # 2. Extract citations mapping
        citations = []
        seen_citations = set()
        for chunk in chunks:
            filename = chunk.metadata.get("filename", "Unknown Document")
            page = chunk.metadata.get("page", 1)
            cit_key = f"{filename}:{page}"
            
            if cit_key not in seen_citations:
                seen_citations.add(cit_key)
                citations.append({
                    "document_name": filename,
                    "page": page
                })

        # Yield citations first as a structured metadata token for frontend processing
        yield f"[CITATIONS]{json.dumps(citations)}\n"

        # 3. Assemble prompting context
        context_parts = []
        for i, chunk in enumerate(chunks):
            filename = chunk.metadata.get("filename", "Unknown Document")
            page = chunk.metadata.get("page", 1)
            context_parts.append(
                f"Document Source [{i+1}]: {filename} (Page {page})\n"
                f"Content: {chunk.page_content}"
            )
        context_str = "\n\n".join(context_parts)

        # Prompt engineering constraint
        system_prompt = (
            "You are DocMind AI, a helpful knowledge management assistant. "
            "Your task is to answer the user's question using ONLY the provided document context below.\n"
            "Strict Guidelines:\n"
            "1. Answer the question using ONLY the retrieved facts.\n"
            "2. If the answer cannot be found in the context, respond EXACTLY with: "
            "'I couldn't find that information in your documents.'\n"
            "3. Do NOT make up, assume, or extrapolate any information.\n"
            "4. Always mention the exact document source name and page number for facts you cite."
        )

        user_prompt = (
            f"Document Context:\n"
            f"{context_str}\n\n"
            f"User Question: {query}\n\n"
            f"Answer:"
        )

        messages = [
            SystemMessage(content=system_prompt),
            HumanMessage(content=user_prompt)
        ]

        # 4. Stream LLM tokens
        full_response = ""
        try:
            llm = get_llm_model(workspace_settings)
            for chunk in llm.stream(messages):
                token = chunk.content
                full_response += token
                yield token
        except Exception as e:
            # Yield error token without crashing stream loop
            yield f"\n[ERROR] LLM query failed: {str(e)}"
            return

        # 5. Commit transaction exchange history to DB
        try:
            # Save user prompt
            user_msg = ChatMessageCreate(
                session_id=session_id,
                role="user",
                content=query
            )
            chat_message_repo.create_message(db, obj_in=user_msg)

            # Save assistant response along with its citations
            assistant_msg = ChatMessageCreate(
                session_id=session_id,
                role="assistant",
                content=full_response,
                citations=citations
            )
            chat_message_repo.create_message(db, obj_in=assistant_msg)
        except Exception as db_err:
            # Log DB mapping faults while preserving stream integrity
            print(f"Error logging chat history: {db_err}")


# Instantiate RAG singleton
rag_service = RAGService()
