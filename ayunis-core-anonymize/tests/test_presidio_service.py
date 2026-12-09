import importlib
import os
import unittest
from unittest.mock import Mock, patch

from app import presidio_service
from app.presidio_service import PresidioService


class ChunkSettingsTests(unittest.TestCase):
    def tearDown(self):
        importlib.reload(presidio_service)

    def test_defaults_keep_presidios_chunking(self):
        self.assertEqual(presidio_service.GLINER_CHUNK_SIZE, 250)
        self.assertEqual(presidio_service.GLINER_CHUNK_OVERLAP, 50)

    def test_reads_the_chunk_size_and_overlap_from_the_environment(self):
        with patch.dict(
            os.environ, {"GLINER_CHUNK_SIZE": "500", "GLINER_CHUNK_OVERLAP": "100"}
        ):
            importlib.reload(presidio_service)

        self.assertEqual(presidio_service.GLINER_CHUNK_SIZE, 500)
        self.assertEqual(presidio_service.GLINER_CHUNK_OVERLAP, 100)

    def test_builds_the_recognizer_with_the_configured_chunks(self):
        with (
            patch.dict(
                os.environ,
                {"GLINER_CHUNK_SIZE": "500", "GLINER_CHUNK_OVERLAP": "100"},
            ),
        ):
            importlib.reload(presidio_service)
        with (
            patch.object(presidio_service, "NlpEngineProvider"),
            patch.object(presidio_service, "AnalyzerEngine"),
            patch.object(presidio_service, "BatchedGLiNERRecognizer") as recognizer,
        ):
            presidio_service.PresidioService()

        chunker = recognizer.call_args.kwargs["text_chunker"]
        self.assertEqual((chunker.chunk_size, chunker.chunk_overlap), (500, 100))


class PresidioServiceTests(unittest.TestCase):
    def test_hides_filler_lines_from_every_recognizer_without_moving_spans(self):
        text = "Unterschrift: " + "." * 2000 + "\nAnna Beispiel"
        service = object.__new__(PresidioService)
        service.analyzer = Mock()
        service.analyzer.analyze.side_effect = lambda text, **_: [
            Mock(
                entity_type="PERSON",
                start=text.index("Anna"),
                end=text.index("Anna") + 13,
                score=0.9,
            )
        ]

        results = service.analyze(text)

        analysed_text = service.analyzer.analyze.call_args.kwargs["text"]
        self.assertNotIn(".", analysed_text)
        self.assertEqual(len(analysed_text), len(text))
        self.assertEqual(
            [text[result["start"] : result["end"]] for result in results],
            ["Anna Beispiel"],
        )


if __name__ == "__main__":
    unittest.main()
