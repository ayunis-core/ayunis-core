from presidio_analyzer.chunkers import CharacterBasedTextChunker
from presidio_analyzer.chunkers.base_chunker import TextChunk


class BoundedTextChunker(CharacterBasedTextChunker):
    """Cuts inside a word when no space or newline follows soon enough.

    Presidio's chunker extends every chunk to the next space or newline
    without limit, so a stretch without either becomes one chunk of any
    length, and the model pads the whole batch to its longest chunk. A
    2,000-character base64-like string inside a 5,000-character text took the
    process past 12 GB; the same length of semicolon-separated values took
    11s and 5.2 GB instead of 2.7s and 3.0 GB (AYC-2411).
    """

    def __init__(self, max_extension: int = 50, **kwargs):
        if max_extension < 0:
            raise ValueError("max_extension must not be negative")
        self.max_extension = max_extension
        super().__init__(**kwargs)

    def chunk(self, text: str) -> list[TextChunk]:
        chunks = []
        start = 0
        while start < len(text):
            end = min(start + self.chunk_size, len(text))
            limit = min(end + self.max_extension, len(text))
            while end < limit and text[end] not in self.boundary_chars:
                end += 1
            chunks.append(TextChunk(text=text[start:end], start=start, end=end))
            if end >= len(text):
                break
            start = end - self.chunk_overlap
        return chunks
