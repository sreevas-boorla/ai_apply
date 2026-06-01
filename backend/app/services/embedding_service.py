"""OpenAI Embeddings and Cosine Similarity service."""
import math
import logging
from typing import List
from app.config import OPENAI_API_KEY
from openai import OpenAI

logger = logging.getLogger("autoapply.embedding_service")

# Initialize OpenAI client if api key is valid
client = OpenAI(api_key=OPENAI_API_KEY) if OPENAI_API_KEY and OPENAI_API_KEY != "sk-your-openai-api-key-here" else None


def get_embedding(text: str) -> List[float]:
    """Generate vector embedding for a text string using OpenAI or smart mock fallback."""
    if not text:
        return [0.0] * 384

    if not client:
        # Fall back to a smart, deterministic keyword-overlap mock vector
        return _generate_deterministic_mock_embedding(text)

    try:
        # Clean text (remove excessive whitespaces)
        clean_text = " ".join(text.split())
        response = client.embeddings.create(
            model="text-embedding-3-small",
            input=[clean_text]
        )
        return response.data[0].embedding
    except Exception as e:
        logger.error(f"OpenAI embedding generation failed: {str(e)}. Falling back to mock vector.")
        return _generate_deterministic_mock_embedding(text)


def calculate_similarity(v1: List[float], v2: List[float]) -> float:
    """Calculate the Cosine Similarity between two embedding vectors."""
    if not v1 or not v2 or len(v1) != len(v2):
        return 0.0

    dot_product = sum(a * b for a, b in zip(v1, v2))
    norm_a = math.sqrt(sum(a * a for a in v1))
    norm_b = math.sqrt(sum(b * b for b in v2))

    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0

    return dot_product / (norm_a * norm_b)


def _generate_deterministic_mock_embedding(text: str) -> List[float]:
    """Generate a deterministic 384-dimensional unit vector based on text keyword features.
    
    This guarantees that similar keyword profiles yield higher cosine similarity scores
    even when running offline without active OpenAI API keys.
    """
    dimensions = 384
    vector = [0.0] * dimensions
    words = text.lower().split()
    
    for word in words:
        # Clean word
        clean_word = "".join(c for c in word if c.isalnum())
        if not clean_word or len(clean_word) < 3:
            continue
            
        # Simple polynomial rolling hash to get index
        h = 0
        for char in clean_word:
            h = (h * 31 + ord(char)) % dimensions
            
        vector[h] += 1.0

    # Project a small uniform background vector to prevent completely sparse matches
    for i in range(dimensions):
        vector[i] += 0.05

    # Normalize vector to unit length
    norm = math.sqrt(sum(x * x for x in vector))
    if norm > 0.0:
        vector = [x / norm for x in vector]

    return vector
