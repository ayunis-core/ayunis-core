import unittest
from unittest.mock import patch

import tldextract
from presidio_analyzer.predefined_recognizers import EmailRecognizer

import app.presidio_service  # noqa: F401  (configures tldextract on import)


class SuffixListTests(unittest.TestCase):
    def test_default_extractor_has_no_download_urls(self):
        self.assertEqual(tldextract.tldextract.TLD_EXTRACTOR.suffix_list_urls, ())

    def test_email_validation_works_without_any_http_request(self):
        with patch(
            "requests.sessions.Session.request",
            side_effect=AssertionError("unexpected HTTP request"),
        ):
            recognizer = EmailRecognizer()
            self.assertTrue(recognizer.validate_result("erika@stadt.example.co.uk"))
            self.assertEqual(tldextract.extract("stadt.example.co.uk").suffix, "co.uk")
