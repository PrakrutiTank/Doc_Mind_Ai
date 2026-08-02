import chromadb
from typing import Any, Dict, List, Optional
from uuid import UUID
from langchain_community.embeddings import HuggingFaceEmbeddings
from langchain_openai import OpenAIEmbeddings
from langchain_community.vectorstores import Chroma
from langchain_core.documents import Document as LangChainDocument

from app.core.config import settings
from app.models.settings import WorkspaceSettings

# In-memory dictionary cache to prevent reloading heavy embedding models on every request
_embedding_cache: Dict[str, Any] = {}


def get_embedding_model(workspace_settings: WorkspaceSettings) -> Any:
    """Resolve and cache embedding functions dynamically based on settings."""
    provider = workspace_settings.llm_provider
    model_name = workspace_settings.embedding_model
    cache_key = f"{provider}:{model_name}"

    if cache_key not in _embedding_cache:
        if provider == "openai" and settings.OPENAI_API_KEY:
            _embedding_cache[cache_key] = OpenAIEmbeddings(
                model=model_name,
                openai_api_key=settings.OPENAI_API_KEY
            )
        else:
            # Local sentence-transformer fallback
            _embedding_cache[cache_key] = HuggingFaceEmbeddings(
                model_name=model_name,
                encode_kwargs={"normalize_embeddings": True}
            )
            
    return _embedding_cache[cache_key]


class VectorStoreService:
    def __init__(self):
        # Configure http client to interface with the standalone ChromaDB container
        self.chroma_client = chromadb.HttpClient(
            host=settings.CHROMA_HOST,
            port=int(settings.CHROMA_PORT)
        )

    def get_vector_db(
        self, workspace_settings: WorkspaceSettings, collection_name: str
    ) -> Chroma:
        """Instantiate a LangChain Chroma wrapper client linked to a specific workspace."""
        embedding_function = get_embedding_model(workspace_settings)
        return Chroma(
            client=self.chroma_client,
            collection_name=collection_name,
            embedding_function=embedding_function
        )

    def add_documents(
        self,
        workspace_settings: WorkspaceSettings,
        collection_name: str,
        documents: List[LangChainDocument]
    ) -> None:
        """Embed and insert text chunks with associated metadata metadata into Chroma."""
        if not documents:
            return
        db = self.get_vector_db(workspace_settings, collection_name)
        db.add_documents(documents)

    def delete_document_vectors(
        self,
        workspace_settings: WorkspaceSettings,
        collection_name: str,
        document_id: UUID
    ) -> None:
        """Remove all vector chunks associated with a specific document ID."""
        try:
            collection = self.chroma_client.get_collection(collection_name)
        except Exception:
            # Collection doesn't exist yet (e.g. first-time processing of a
            # document in a brand-new workspace) — nothing to delete.
            return
        collection.delete(where={"document_id": str(document_id)})

    def similarity_search(
        self,
        workspace_settings: WorkspaceSettings,
        collection_name: str,
        query: str,
        top_k: Optional[int] = None,
        collection_id: Optional[UUID] = None
    ) -> List[LangChainDocument]:
        """Perform semantic search with metadata filters (such as collection scoping)."""
        db = self.get_vector_db(workspace_settings, collection_name)
        
        # Configure filter payload
        search_filter = {}
        if collection_id:
            search_filter["collection_id"] = str(collection_id)
            
        k = top_k or workspace_settings.top_k
        
        # Retrieve similarities
        return db.similarity_search(
            query,
            k=k,
            filter=search_filter if search_filter else None
        )


# Instantiate vector database service singleton
vector_store_service = VectorStoreService()
