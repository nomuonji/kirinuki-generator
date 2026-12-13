"""Editorial comments must be sourced to a transcript cue, not imagined viewers."""
import unittest
import json
import tempfile
from pathlib import Path

from apps.cli.generate_reactions import _sanitize_editorial_entries, _load_transcript, _window_segments


class TranscriptInputTests(unittest.TestCase):
    def load(self, rows):
        with tempfile.TemporaryDirectory() as d:
            path = Path(d) / "transcript.json"
            path.write_text(json.dumps(rows, ensure_ascii=False), encoding="utf-8")
            return _load_transcript(path)

    def test_canonical_end_only_is_usable_for_editorial_timing(self):
        rows = [{"start": 0, "end": 2.5, "text": "友達だと思ってた"},
                {"start": 2.5, "end": 6.1, "text": "でも気になっている"}]
        self.assertEqual(self.load(rows), rows)
        window = _window_segments(self.load(rows), 0.3, 6.1)
        self.assertEqual(window[0]["start"], 0)
        self.assertAlmostEqual(window[0]["duration"], 2.2)
        result = _sanitize_editorial_entries([
            {"triggerText": "友達だと思ってた", "startTimeSec": 2.2,
             "durationSec": 1.5, "text": "転機"}],
            max_reactions=3, clip_duration=5.8, segments=window)
        self.assertEqual(result[0]["startTimeSec"], 2.38)

    def test_legacy_duration_and_explicit_zero_are_preserved(self):
        rows = {"segments": [
            {"start": 0, "startTime": 10, "dur": 2, "text": "zero"},
            {"startTime": 2, "durationSec": 3, "text": "legacy"},
            {"start": 5, "end": 7, "duration": 99, "text": "explicit end"}]}
        self.assertEqual(self.load(rows), [
            {"start": 0, "end": 2, "text": "zero"},
            {"start": 2, "end": 5, "text": "legacy"},
            {"start": 5, "end": 7, "text": "explicit end"}])

    def test_invalid_or_missing_times_are_not_repaired(self):
        rows = [{"start": 1, "end": 0, "dur": 5, "text": "bad end"},
                {"start": -1, "end": 3, "text": "negative"},
                {"start": 0, "end": float("nan"), "text": "not finite"},
                {"start": 1, "duration": float("inf"), "text": "infinite"},
                {"duration": 4, "text": "missing start"}]
        with self.assertRaisesRegex(ValueError, "usable segments"):
            self.load(rows)


class EditorialCommentTimingTests(unittest.TestCase):
    def setUp(self):
        self.segments = [
            {"start": 0.2, "duration": 1.4, "text": "最初は友達だと思ってた"},
            {"start": 7.0, "duration": 1.8, "text": "でも昨日から気になってる"},
            {"start": 14.0, "duration": 1.4, "text": "やっぱり好きだった"},
        ]

    def test_cue_is_aligned_to_spoken_line_end_not_shown_before_it(self):
        result = _sanitize_editorial_entries([
            {"triggerText": "友達だと思ってた", "startTimeSec": 1.5,
             "durationSec": 2.1, "text": "ここから変わる？"},
            {"triggerText": "昨日から気になってる", "startTimeSec": 8.7,
             "durationSec": 2.0, "text": "あ、流れが変わった"},
        ], max_reactions=3, clip_duration=20, segments=self.segments)
        self.assertEqual([r["startTimeSec"] for r in result], [1.78, 8.98])
        self.assertTrue(all(r["emotion"] == "editorial" for r in result))

    def test_fabricated_or_badly_timed_cues_cannot_be_rendered(self):
        result = _sanitize_editorial_entries([
            {"triggerText": "存在しない台詞", "startTimeSec": 1.4,
             "durationSec": 2.0, "text": "捏造"},
            {"triggerText": "最初は友達", "startTimeSec": 18,
             "durationSec": 2.0, "text": "時刻が違う"},
            {"triggerText": "好きだった", "startTimeSec": 15.3,
             "durationSec": 2.0, "text": "長すぎるので十九文字以上にしてはいけないです"},
        ], max_reactions=3, clip_duration=20, segments=self.segments)
        self.assertEqual(result, [])

    def test_overlapping_comments_are_suppressed(self):
        result = _sanitize_editorial_entries([
            {"triggerText": "最初は友達", "startTimeSec": 1.5,
             "durationSec": 2.3, "text": "一つ目"},
            {"triggerText": "友達だと思ってた", "startTimeSec": 1.5,
             "durationSec": 2.3, "text": "同じタイミング"},
        ], max_reactions=3, clip_duration=20, segments=self.segments)
        self.assertEqual(len(result), 1)


if __name__ == "__main__":
    unittest.main()
