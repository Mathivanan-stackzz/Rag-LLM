"""
document_loader.py
Handles parsing of PDF, DOCX, and TXT files into LangChain Documents,
then splits them into chunks ready for embedding.
"""

import os
from typing import List

import fitz  # PyMuPDF
from docx import Document as DocxDocument
from langchain_core.documents import Document
from langchain_text_splitters import RecursiveCharacterTextSplitter

from config import CHUNK_SIZE, CHUNK_OVERLAP


# ── Text splitter (shared) ──────────────────────────────────────────────────
_splitter = RecursiveCharacterTextSplitter(
    chunk_size=CHUNK_SIZE,
    chunk_overlap=CHUNK_OVERLAP,
    separators=["\n\n", "\n", ". ", " ", ""],
)


def _load_pdf(file_path: str) -> List[Document]:
    """Extract text page-by-page from a PDF using PyMuPDF."""
    docs: List[Document] = []
    with fitz.open(file_path) as pdf:
        for page_num, page in enumerate(pdf, start=1):
            text = page.get_text("text").strip()
            if text:
                docs.append(
                    Document(
                        page_content=text,
                        metadata={
                            "source": os.path.basename(file_path),
                            "page": page_num,
                            "file_path": file_path,
                            "file_type": "pdf",
                        },
                    )
                )
    return docs


def _load_docx(file_path: str) -> List[Document]:
    """Extract text paragraph-by-paragraph from a Word document."""
    doc = DocxDocument(file_path)
    full_text = "\n".join(
        para.text for para in doc.paragraphs if para.text.strip()
    )
    if not full_text:
        return []
    return [
        Document(
            page_content=full_text,
            metadata={
                "source": os.path.basename(file_path),
                "page": 1,
                "file_path": file_path,
                "file_type": "docx",
            },
        )
    ]


def _load_txt(file_path: str) -> List[Document]:
    """Load a plain-text file."""
    with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
        text = f.read().strip()
    if not text:
        return []
    return [
        Document(
            page_content=text,
            metadata={
                "source": os.path.basename(file_path),
                "page": 1,
                "file_path": file_path,
                "file_type": "txt",
            },
        )
    ]


def load_and_chunk(file_path: str) -> List[Document]:
    """
    Load a document (PDF / DOCX / TXT) and return a list of chunked Documents.
    Raises ValueError for unsupported file types.
    """
    ext = os.path.splitext(file_path)[1].lower()

    if ext == ".pdf":
        raw_docs = _load_pdf(file_path)
    elif ext in (".docx", ".doc"):
        raw_docs = _load_docx(file_path)
    elif ext == ".txt":
        raw_docs = _load_txt(file_path)
    else:
        raise ValueError(f"Unsupported file type: {ext}")

    chunks = _splitter.split_documents(raw_docs)

    # Inject chunk index into metadata for traceability
    for i, chunk in enumerate(chunks):
        chunk.metadata["chunk_index"] = i

    return chunks
