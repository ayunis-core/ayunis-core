import unittest

from presidio_analyzer.chunkers import CharacterBasedTextChunker

from app.bounded_text_chunker import BoundedTextChunker


class BoundedTextChunkerTests(unittest.TestCase):
    def test_chunks_ordinary_text_exactly_like_presidio(self):
        text = "Frau Anna Beispiel wohnt in der Lindenallee 3 in Passau.\n" * 40

        self.assertEqual(
            BoundedTextChunker().chunk(text),
            CharacterBasedTextChunker().chunk(text),
        )

    def test_limits_a_chunk_when_the_text_has_no_space_or_newline(self):
        text = "Anhang: " + "QUJDREVGR0hJSktM" * 200 + " Ende"

        chunks = BoundedTextChunker().chunk(text)

        self.assertLessEqual(max(len(chunk.text) for chunk in chunks), 300)

    def test_covers_the_whole_text_with_overlapping_chunks(self):
        text = "x" * 1234 + " Anna Beispiel " + "y" * 777

        chunks = BoundedTextChunker().chunk(text)

        self.assertEqual(chunks[0].start, 0)
        self.assertEqual(chunks[-1].end, len(text))
        for chunk in chunks:
            self.assertEqual(chunk.text, text[chunk.start : chunk.end])
        for previous, following in zip(chunks, chunks[1:]):
            self.assertEqual(following.start, previous.end - 50)

    def test_returns_no_chunks_for_empty_text(self):
        self.assertEqual(BoundedTextChunker().chunk(""), [])


if __name__ == "__main__":
    unittest.main()
