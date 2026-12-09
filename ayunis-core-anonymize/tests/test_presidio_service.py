import unittest
from unittest.mock import Mock

from app.presidio_service import PresidioService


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
