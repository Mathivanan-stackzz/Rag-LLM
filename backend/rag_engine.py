"""
rag_engine.py
Core RAG pipeline — works with langchain >= 0.2 / langchain-core >= 0.3
Uses LCEL (LangChain Expression Language) instead of legacy chain classes.
"""

from typing import List, Dict, Any

from langchain_google_genai import ChatGoogleGenerativeAI
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser
from langchain_core.runnables import RunnablePassthrough
from langchain.schema import Document

from config import GOOGLE_API_KEY, GEMINI_MODEL, TOP_K_RESULTS
import vector_store as vs


# ── System prompt ─────────────────────────────────────────────────────────
RAG_SYSTEM_PROMPT = """You are an expert document assistant. Your task is to answer the user's question based ONLY on the provided context from the uploaded documents.

Instructions:
- Answer concisely and accurately using only the context below.
- If the answer is not in the context, say: "I couldn't find relevant information in the uploaded documents for this question."
- Cite the source document name when relevant (e.g., "According to [filename]...").
- Use markdown formatting for clarity (bullet points, bold text, etc.).
- Never make up information that isn't in the context.

Context from documents:
{context}"""

RAG_PROMPT = ChatPromptTemplate.from_messages([
    ("system", RAG_SYSTEM_PROMPT),
    ("human", "{question}"),
])


def _get_llm() -> ChatGoogleGenerativeAI:
    return ChatGoogleGenerativeAI(
        model=GEMINI_MODEL,
        google_api_key=GOOGLE_API_KEY,
        temperature=0.2,
        max_output_tokens=2048,
    )


def _format_docs(docs: List[Document]) -> str:
    """Format retrieved docs into a single context string."""
    parts = []
    for doc in docs:
        src = doc.metadata.get("source", "unknown")
        page = doc.metadata.get("page", 1)
        parts.append(f"[Source: {src}, Page {page}]\n{doc.page_content}")
    return "\n\n---\n\n".join(parts)


def answer_question(
    question: str,
    session_filter: str | None = None,
) -> Dict[str, Any]:
    """
    Run the RAG pipeline using LCEL:
    1. Retrieve top-k relevant chunks
    2. Format into context string
    3. Pass to Gemini with grounded prompt
    4. Return answer + source citations

    Args:
        question: User's natural language question.
        session_filter: Optional filename to restrict retrieval to one doc.

    Returns:
        {"answer": str, "sources": [...]}
    """
    # ── 1. Retrieve relevant chunks ───────────────────────────────────────
    vector_store = vs.get_vector_store()

    if session_filter:
        retriever = vector_store.as_retriever(
            search_type="similarity",
            search_kwargs={
                "k": TOP_K_RESULTS,
                "filter": {"source": session_filter},
            },
        )
    else:
        retriever = vector_store.as_retriever(
            search_type="similarity",
            search_kwargs={"k": TOP_K_RESULTS},
        )

    # ── 2. Retrieve docs first (so we can return them as sources) ─────────
    retrieved_docs: List[Document] = retriever.invoke(question)

    # ── 3. Build LCEL chain ────────────────────────────────────────────────
    llm = _get_llm()

    chain = (
        {
            "context": lambda _: _format_docs(retrieved_docs),
            "question": RunnablePassthrough(),
        }
        | RAG_PROMPT
        | llm
        | StrOutputParser()
    )

    # ── 4. Invoke ─────────────────────────────────────────────────────────
    answer = chain.invoke(question)

    # ── 5. Build deduplicated source list ─────────────────────────────────
    seen = set()
    sources = []
    for doc in retrieved_docs:
        meta = doc.metadata
        key = (meta.get("source", ""), meta.get("page", 0))
        if key not in seen:
            seen.add(key)
            sources.append({
                "source":    meta.get("source", "Unknown"),
                "page":      meta.get("page", 1),
                "file_type": meta.get("file_type", "unknown"),
                "content":   doc.page_content[:400],
            })

    return {"answer": answer, "sources": sources}
