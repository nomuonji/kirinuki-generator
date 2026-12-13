import unittest
from packages.review_audio import make_preview
class ReviewAudioTests(unittest.TestCase):
    def setUp(self):
        self.props=dict(editPack="pekora-dense-v1",audio=[],captions=[dict(startFrame=0,endFrame=30,text="原音")],durationInFrames=90,sourceVolume=1)
        self.track=dict(id="test",expectedSeconds=81,sha256="example")
        self.review=dict(sourceUseAuthorized=True,sourceMusicChecked=True,noConflictingMusic=True,termsChecked=True,evidence="owned synthetic fixture")
    def test_requires_explicit_source_music_check(self):
        with self.assertRaisesRegex(ValueError,"explicit"):
            make_preview(self.props,self.track,"review-audio/test.mp3",{**self.review,"sourceMusicChecked":False})
    def test_only_preview_and_source_volume_unchanged(self):
        x=make_preview(self.props,self.track,"review-audio/test.mp3",self.review)
        self.assertTrue(x["audioPreviewOnly"])
        self.assertTrue(x["audio"][0]["duckWithCaptions"])
        self.assertEqual(x["sourceVolume"],1)
        self.assertEqual(self.props["audio"],[])
        self.assertEqual(x["audio"][0]["endFrame"],90)
if __name__=="__main__":unittest.main()
