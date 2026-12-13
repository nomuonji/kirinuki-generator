import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock,patch
from packages.shared.gdrive import upload_file

class DriveUploadTest(unittest.TestCase):
    def test_small_file_uses_multipart_execute(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"small.json";p.write_text("{}")
            service=Mock()
            request=service.files().create.return_value
            request.execute.return_value={"id":"small"}
            with patch("packages.shared.gdrive.MediaFileUpload") as media:
                media.return_value.resumable.return_value=False
                self.assertEqual(upload_file(service,p,p.name,"private"),"small")
                request.execute.assert_called_once()
                request.next_chunk.assert_not_called()
                self.assertFalse(media.call_args.kwargs["resumable"])
    def test_large_file_uses_resumable_chunks(self):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/"large.mp4";p.write_bytes(b"abc")
            service=Mock()
            request=service.files().create.return_value
            request.next_chunk.side_effect=[(None,None),(None,{"id":"large"})]
            with patch("packages.shared.gdrive.MediaFileUpload") as media:
                media.return_value.resumable.return_value=True
                self.assertEqual(upload_file(service,p,p.name,"private",resumable_threshold_bytes=1),"large")
                self.assertEqual(request.next_chunk.call_count,2)
                request.execute.assert_not_called()
                self.assertTrue(media.call_args.kwargs["resumable"])
if __name__=="__main__":unittest.main()
