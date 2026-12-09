import unittest

from app.filler_runs import (
    blank_filler_runs,
    longest_unbroken_run,
    model_word_count,
)


class BlankFillerRunsTests(unittest.TestCase):
    def test_keeps_the_length_so_spans_stay_valid_in_the_original_text(self):
        text = "Unterschrift: " + "." * 600 + "\nAnna Beispiel"

        blanked = blank_filler_runs(text)

        self.assertEqual(len(blanked), len(text))
        self.assertEqual(blanked.index("Anna"), text.index("Anna"))

    def test_blanks_dots_underscores_and_dashes(self):
        for character in "._-=*·…":
            with self.subTest(character=character):
                self.assertEqual(
                    blank_filler_runs("a " + character * 300 + " b"),
                    "a " + " " * 300 + " b",
                )

    def test_blanks_runs_whose_characters_are_spaced_out(self):
        blanked = blank_filler_runs("Inhalt " + ". " * 200 + "12")

        self.assertEqual(blanked.split(), ["Inhalt", "12"])

    def test_leaves_ordinary_text_untouched(self):
        for text in (
            "Sie fragte ... und er schwieg.....",
            "Karte **** **** **** 1234, Tel. 0851/40 00 00",
            "geboren am 01.02.1980 -- wohnhaft Am Mühlbach 3",
            "https://example.de/a_b-c?x=1&y=2",
            "",
        ):
            with self.subTest(text=text):
                self.assertEqual(blank_filler_runs(text), text)


class TextShapeTests(unittest.TestCase):
    def test_counts_words_the_way_the_model_splits_them(self):
        self.assertEqual(model_word_count("Anna-Lena wohnt hier."), 4)
        self.assertEqual(model_word_count("....."), 5)
        self.assertEqual(model_word_count(""), 0)

    def test_measures_the_longest_stretch_without_whitespace(self):
        self.assertEqual(longest_unbroken_run("ab " + "x" * 30 + "\ncd"), 30)
        self.assertEqual(longest_unbroken_run("  \n"), 0)


if __name__ == "__main__":
    unittest.main()
