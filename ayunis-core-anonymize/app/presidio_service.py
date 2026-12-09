import os
import threading

import tldextract
from presidio_analyzer import AnalyzerEngine
from presidio_analyzer.nlp_engine import NlpEngineProvider

from app.batched_gliner_recognizer import BatchedGLiNERRecognizer
from app.bounded_text_chunker import BoundedTextChunker
from app.filler_runs import blank_filler_runs


# Presidio's e-mail recognizer calls the module-level tldextract.extract(),
# whose default extractor downloads the public suffix list on first use. With
# no URLs and no cache it reads the list bundled with the library instead, so
# the service makes no outgoing request at runtime (AYC-2373).
tldextract.tldextract.TLD_EXTRACTOR = tldextract.TLDExtract(
    suffix_list_urls=(), cache_dir=None
)

GLINER_BATCH_SIZE = int(os.getenv("GLINER_BATCH_SIZE", "16"))

# Presidio's defaults. One 5,000-character request is about 25 chunks at this
# size, and larger chunks mean fewer model passes: locally 500/100 was 19%
# faster and 1,000/200 31% faster, but 1,500 missed ID numbers. The model
# also drops everything after 384 words of a chunk without an error, so the
# default stays until a size is measured on labelled German text (AYC-2412).
GLINER_CHUNK_SIZE = int(os.getenv("GLINER_CHUNK_SIZE", "250"))
GLINER_CHUNK_OVERLAP = int(os.getenv("GLINER_CHUNK_OVERLAP", "50"))

# Deliberately not raised: on German text, 0.5 removed mostly pronoun false
# positives ("Ich") but also a third of the detected ID numbers and some names.
# The false positives that remain score above 0.9.
GLINER_THRESHOLD = 0.3

# Organizations, places and generic dates are deliberately not labels: they
# are not personal data on their own, and in municipal text (authorities,
# towns, meeting dates) they were the bulk of false positives. "address"
# covers the places that are personal data.
GLINER_ENTITY_MAPPING = {
    "person": "PERSON",
    "address": "LOCATION",
    "phone number": "PHONE_NUMBER",
    "email": "EMAIL_ADDRESS",
    "credit card number": "CREDIT_CARD",
    "date of birth": "DATE_TIME",
    "ip address": "IP_ADDRESS",
    "passport number": "PASSPORT",
    "iban": "IBAN_CODE",
    "social security number": "US_SSN",
    # "driver license" alone matched the topic, e.g. "Kfz-Zulassung".
    "driver's license number": "US_DRIVER_LICENSE",
    "url": "URL",
    "bank account number": "US_BANK_NUMBER",
    "medical record number": "MEDICAL_LICENSE",
    "Personalnummer": "PERSONNEL_NUMBER",
}


class PresidioService:
    """Service for PII detection using Microsoft Presidio with GLiNER"""

    def __init__(self, config_path: str = "config/languages-config.yml"):
        """
        Initialize Presidio analyzer with GLiNER-based NER and multi-language support.

        Args:
            config_path: Path to the languages configuration YAML file
        """
        # Small spaCy models for tokenization only
        provider = NlpEngineProvider(conf_file=config_path)
        nlp_engine = provider.create_engine()

        self.analyzer = AnalyzerEngine(
            nlp_engine=nlp_engine,
            supported_languages=["de"],
        )

        # GLiNER for NER (replaces spaCy NER). The model is multilingual, so
        # German-only registration still detects PII in any language. Batching
        # preserves Presidio's chunk boundaries while amortizing model passes.
        gliner_recognizer = BatchedGLiNERRecognizer(
            batch_size=GLINER_BATCH_SIZE,
            model_name="urchade/gliner_multi_pii-v1",
            supported_language="de",
            entity_mapping=GLINER_ENTITY_MAPPING,
            threshold=GLINER_THRESHOLD,
            flat_ner=False,
            multi_label=True,
            map_location="cpu",
            text_chunker=BoundedTextChunker(
                chunk_size=GLINER_CHUNK_SIZE,
                chunk_overlap=GLINER_CHUNK_OVERLAP,
            ),
        )
        self.analyzer.registry.add_recognizer(gliner_recognizer)

        # Remove spaCy NER if registered (GLiNER replaces it)
        try:
            self.analyzer.registry.remove_recognizer("SpacyRecognizer")
        except ValueError:
            pass

        # Only dates of birth are personal data; GLiNER detects those.
        self.analyzer.registry.remove_recognizer("DateRecognizer")

    def analyze(
        self,
        text: str,
        entities: list[str] | None = None,
    ) -> list[dict]:
        """
        Analyze text for PII entities.

        Args:
            text: Text to analyze
            entities: Optional list of specific entity types to detect

        Returns:
            List of detected PII entities with type, position, and confidence score
        """
        # Every recognizer gets the blanked text, not only GLiNER: Presidio's
        # URL pattern alone took 12s on one line of 2,000 dots.
        results = self.analyzer.analyze(
            text=blank_filler_runs(text),
            language="de",
            entities=entities,
        )

        return [
            {
                "entity_type": result.entity_type,
                "start": result.start,
                "end": result.end,
                "score": result.score,
            }
            for result in results
        ]


presidio_service: PresidioService | None = None
_presidio_service_lock = threading.Lock()


def is_presidio_service_loaded() -> bool:
    return presidio_service is not None


def get_presidio_service() -> PresidioService:
    """
    Get or create the global PresidioService instance.

    Locked because requests are served from a threadpool: without it, two
    callers arriving before the first load finishes would each construct a
    PresidioService, and a second copy of the model is roughly 1.9 GB.

    Returns:
        Singleton PresidioService instance
    """
    global presidio_service
    if presidio_service is None:
        with _presidio_service_lock:
            if presidio_service is None:
                presidio_service = PresidioService()
    return presidio_service
