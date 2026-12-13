import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
from types import SimpleNamespace
from packages.source_failure import classify_bbdown, failure_reason, stop_provider, PERMANENT_SOURCE
from bilibili_source import _run_bbdown, SourceFailure

class SourceFailureTests(unittest.TestCase):
    def test_backoff_is_bounded_and_denial_never_retried_immediately(self):
        from packages.source_failure import retry_cooldown_hours
        self.assertEqual([retry_cooldown_hours(i,"bilibili_transport") for i in (1,2,3)], [6,24,72])
        self.assertEqual(retry_cooldown_hours(1,"bilibili_access_denied"),24)

    def test_bounded_diagnostic_classes(self):
        for raw,expected in [
            ("HTTP status code: 403 Forbidden",20),
            ("HTTPError 429 Too Many Requests",20),
            ("response status code 404",21),
            ("SocketException: connection reset",22),
            ("ffmpeg not found",23),
            ("unrecognized failure; signed URL https://example.test/?sig=secret403",24),
        ]:
            self.assertEqual(classify_bbdown(raw),expected)
        self.assertEqual(classify_bbdown("",timed_out=True),22)
    def test_circuit_does_not_probe_other_sources_on_access_denial(self):
        self.assertTrue(stop_provider(failure_reason(20),0))
        self.assertNotIn(failure_reason(20),PERMANENT_SOURCE) # rate-limits must not permanently discard the source
        self.assertFalse(stop_provider(failure_reason(21),0))
        self.assertFalse(stop_provider(failure_reason(22),1))
        self.assertTrue(stop_provider(failure_reason(22),2))
        self.assertFalse(stop_provider(failure_reason(24),4))
    def test_adapter_reports_only_class_not_secret_url(self):
        def fail(cmd,**kwargs):
            kwargs["stdout"].write(b"response status code: 403 Forbidden https://example.test/?secret=abc")
            return SimpleNamespace(returncode=1)
        with tempfile.TemporaryDirectory() as d,patch("bilibili_source.shutil.which",return_value="BBDown"),patch("bilibili_source.subprocess.run",side_effect=fail),patch("builtins.print") as log:
            with self.assertRaises(SourceFailure) as e:
                _run_bbdown("https://example.test",1,Path(d),[],1)
            self.assertEqual(e.exception.code,20)
            self.assertNotIn("secret",str(log.call_args_list))
    def test_adapter_handles_wall_timeout(self):
        with tempfile.TemporaryDirectory() as d,patch("bilibili_source.shutil.which",return_value="BBDown"),patch("bilibili_source.subprocess.run",side_effect=subprocess.TimeoutExpired("BBDown",1)):
            with self.assertRaises(SourceFailure) as e:
                _run_bbdown("https://example.test",1,Path(d),[],1)
            self.assertEqual(e.exception.code,22)
if __name__=="__main__":unittest.main()
