import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch,Mock
from packages import source_cache as c

class SourceCacheTest(unittest.TestCase):
    def test_opt_in_and_separation(self):
        with patch.dict(os.environ,{"KIRINUKI_PRIVATE_SOURCE_CACHE_FOLDER_ID":"stock"}):
            self.assertIsNone(c.cache_folder("stock"))
        with patch.dict(os.environ,{"KIRINUKI_PRIVATE_SOURCE_CACHE_FOLDER_ID":"private"}):
            self.assertEqual(c.cache_folder("stock"),"private")
    def test_verified_restore_and_wrong_source(self):
        with tempfile.TemporaryDirectory() as d:
            src=Path(d)/"src.json";src.write_text('{"text":"fixture"}')
            out=Path(d)/"out.json";svc=Mock()
            with patch("packages.shared.gdrive.upload_file",return_value="file") as up:
                receipt=c.save(svc,"private","source","transcript",src)
                self.assertEqual(c.save(svc,"private","source","transcript",src,receipt),receipt)
                self.assertEqual(up.call_count,1)
            svc.files().get().execute.return_value={"parents":["private"],"name":receipt["name"],"size":receipt["bytes"]}
            with patch("packages.shared.gdrive.download_file_bytes",return_value=src.read_bytes()) as down:
                self.assertFalse(c.restore(svc,"private","wrong","transcript",out,receipt))
                down.assert_not_called()
                self.assertTrue(c.restore(svc,"private","source","transcript",out,receipt))
                self.assertEqual(out.read_bytes(),src.read_bytes())
            out.unlink()
            with patch("packages.shared.gdrive.download_file_bytes",return_value=b'{"text":"damaged"}'):
                self.assertFalse(c.restore(svc,"private","source","transcript",out,receipt))
                self.assertFalse(out.exists())
    def test_invalid_metadata_never_downloaded(self):
        with tempfile.TemporaryDirectory() as d:
            src=Path(d)/"src.json";src.write_text('{}')
            svc=Mock()
            with patch("packages.shared.gdrive.upload_file",return_value="file"):
                receipt=c.save(svc,"private","source","transcript",src)
            svc.files().get().execute.return_value={"parents":["stock"],"name":receipt["name"],"size":receipt["bytes"]}
            with patch("packages.shared.gdrive.download_file_bytes") as down:
                self.assertFalse(c.restore(svc,"private","source","transcript",Path(d)/"out.json",receipt))
                down.assert_not_called()
if __name__=="__main__":unittest.main()
