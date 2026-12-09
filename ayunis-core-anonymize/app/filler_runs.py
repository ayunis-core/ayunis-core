import re

# GLiNER treats every punctuation character as a word of its own, so a form's
# dotted or dashed signature line fills its chunks with several hundred words
# instead of about forty: three 600-dot lines in a 5,000-character text took
# 24.7s instead of 2.7s and 2.5 GB more memory (AYC-2411).
#
# Sixteen repeats is longer than the punctuation inside personal data, such as
# the stars of a masked card number, so those reach the model unchanged.
_FILLER_RUN = re.compile(r"([^\w\s]|_)(?:[ \t]?\1){15,}")
_MODEL_WORD = re.compile(r"\w+(?:[-_]\w+)*|\S")
_UNBROKEN_RUN = re.compile(r"\S+")


def blank_filler_runs(text: str) -> str:
    """Replaces each filler run with spaces of the same length, so spans found
    in the result are valid offsets into the original text.

    Nothing of a run is kept: the model reported a leftover "..." after
    "Unterschrift:" as a person.
    """
    return _FILLER_RUN.sub(lambda match: " " * len(match.group()), text)


def model_word_count(text: str) -> int:
    return sum(1 for _ in _MODEL_WORD.finditer(text))


def longest_unbroken_run(text: str) -> int:
    return max((len(run) for run in _UNBROKEN_RUN.findall(text)), default=0)
