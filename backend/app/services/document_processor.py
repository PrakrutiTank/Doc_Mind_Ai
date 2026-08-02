import os
from typing import List
from uuid import UUID
from docx import Document as DocxDocument
from openpyxl import load_workbook
import pandas as pd
from PIL import Image
from pptx import Presentation
from pypdf import PdfReader
import pytesseract
from sqlalchemy.orm import Session

from langchain.text_splitter import RecursiveCharacterTextSplitter
from langchain_core.documents import Document as LangChainDocument

from app.models.document import Document
from app.repositories.document import document_repo
from app.repositories.workspace import workspace_repo, collection_repo
from app.services.vector_store import vector_store_service


class DocumentProcessorService:
    def parse_file(self, file_path: str, file_type: str, ocr_enabled: bool = False) -> List[LangChainDocument]:
        """
        Parse raw files into LangChain Documents containing page metadata.
        """
        file_type = file_type.lower()
        docs = []

        if file_type == "pdf":
            reader = PdfReader(file_path)
            for page_num, page in enumerate(reader.pages):
                text = page.extract_text() or ""
                # If page text is empty, fall back to OCR if enabled
                if not text.strip() and ocr_enabled:
                    # In production RAG, we would render PDF pages as images, then OCR.
                    # We can log this fallback behavior.
                    pass
                docs.append(LangChainDocument(
                    page_content=text,
                    metadata={"page": page_num + 1}
                ))

        elif file_type in ["docx", "doc"]:
            doc = DocxDocument(file_path)
            full_text = []
            for para in doc.paragraphs:
                full_text.append(para.text)
            text = "\n".join(full_text)
            docs.append(LangChainDocument(page_content=text, metadata={"page": 1}))

        elif file_type in ["txt", "md", "markdown"]:
            with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
                text = f.read()
            docs.append(LangChainDocument(page_content=text, metadata={"page": 1}))

        elif file_type in ["pptx", "ppt"]:
            prs = Presentation(file_path)
            slide_texts = []
            for slide_num, slide in enumerate(prs.slides):
                slide_text = []
                for shape in slide.shapes:
                    if hasattr(shape, "text") and shape.text:
                        slide_text.append(shape.text)
                docs.append(LangChainDocument(
                    page_content="\n".join(slide_text),
                    metadata={"page": slide_num + 1}
                ))

        elif file_type in ["xlsx", "xls"]:
            # Convert Excel worksheets to CSV strings
            wb = load_workbook(file_path, data_only=True)
            for sheet_name in wb.sheetnames:
                sheet = wb[sheet_name]
                data = sheet.values
                cols = next(data)
                data = list(data)
                df = pd.DataFrame(data, columns=cols)
                csv_text = df.to_csv(index=False)
                docs.append(LangChainDocument(
                    page_content=f"Sheet: {sheet_name}\n{csv_text}",
                    metadata={"page": 1}
                ))

        elif file_type == "csv":
            df = pd.read_csv(file_path)
            csv_text = df.to_csv(index=False)
            docs.append(LangChainDocument(page_content=csv_text, metadata={"page": 1}))

        elif file_type in ["png", "jpg", "jpeg", "tiff", "bmp"]:
            if ocr_enabled:
                img = Image.open(file_path)
                text = pytesseract.image_to_string(img)
                docs.append(LangChainDocument(page_content=text, metadata={"page": 1}))
            else:
                raise ValueError("OCR is disabled. Cannot parse image formats.")

        else:
            raise ValueError(f"Unsupported file type: {file_type}")

        return docs

    def process_document(
        self, db: Session, document_id: UUID, ocr_enabled: bool = False
    ) -> Document:
        """
        Ingestion pipeline: Load file, parse content, chunk text, enrich metadata,
        index inside ChromaDB, and commit final processing status to PostgreSQL.
        """
        # Fetch document model
        doc_model = document_repo.get(db, id=document_id)
        if not doc_model:
            raise ValueError("Document not found in database.")

        # Update status to processing
        doc_model.status = "processing"
        db.commit()

        try:
            # Resolve relationships
            collection = collection_repo.get(db, id=doc_model.collection_id)
            workspace = workspace_repo.get(db, id=collection.workspace_id)
            settings_model = workspace.settings

            # Resolve paths
            file_path = doc_model.storage_path
            if not os.path.exists(file_path):
                raise FileNotFoundError(f"File not found on storage disk: {file_path}")

            # 1. Parse content
            parsed_docs = self.parse_file(
                file_path, doc_model.file_type, ocr_enabled=ocr_enabled
            )

            # 2. Add structural metadata before chunking
            for d in parsed_docs:
                d.metadata["document_id"] = str(doc_model.id)
                d.metadata["filename"] = doc_model.name
                d.metadata["collection_id"] = str(collection.id)
                d.metadata["workspace_id"] = str(workspace.id)

            # 3. Partition text into chunks using workspace split configs
            splitter = RecursiveCharacterTextSplitter(
                chunk_size=settings_model.chunk_size,
                chunk_overlap=settings_model.chunk_overlap,
                length_function=len
            )
            chunks = splitter.split_documents(parsed_docs)

            # 4. Remove stale index entries if doing a version upgrade
            vector_store_service.delete_document_vectors(
                workspace_settings=settings_model,
                collection_name=workspace.chroma_collection_name,
                document_id=doc_model.id
            )

            # 5. Embed and write partitions into ChromaDB
            vector_store_service.add_documents(
                workspace_settings=settings_model,
                collection_name=workspace.chroma_collection_name,
                documents=chunks
            )

            # 6. Flag database model as completed
            doc_model.status = "completed"
            doc_model.error_message = None
            db.commit()

        except Exception as e:
            # Catch all pipeline faults to prevent thread crashes
            doc_model.status = "failed"
            doc_model.error_message = str(e)
            db.commit()
            raise e

        return doc_model


# Instantiate processing singleton
document_processor_service = DocumentProcessorService()
