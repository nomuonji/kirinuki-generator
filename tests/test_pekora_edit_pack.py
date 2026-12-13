import unittest
from types import SimpleNamespace
from unittest.mock import patch
from packages import pekora_edit_pack as p

class PackTests(unittest.TestCase):
    def test_caption_anchor_and_effect_limits(self):
        rows=[dict(startFrame=0,endFrame=60,text="本当に好き"),dict(startFrame=60,endFrame=90,text="ありがとう")]
        a,b,e=p.apply_plan(rows,[{"index":0,"quote":"invented","ink":"red"},{"index":0,"quote":"本当に好き","ink":"purple","bloom":True,"effect":"hearts"}],90)
        self.assertEqual(a[0]["motion"],"bloom")
        self.assertEqual(a[1]["ink"],"normal")
        self.assertEqual(e,[dict(startFrame=0,endFrame=30,kind="hearts")])
        self.assertFalse(b)
    def test_overlap_and_clamp(self):
        rows=p.normalize_captions([dict(startFrame=0,endFrame=50,text="あ"),dict(startFrame=40,endFrame=90,text="い")],80)
        a,b,e=p.apply_plan(rows,[],80)
        self.assertEqual(b[0]["endFrame"],80)
        self.assertEqual(b[0]["text"],"い")
    def test_full_group(self):
        self.assertIsNone(p.group_crop([],1280,720))
        self.assertIsNone(p.group_crop([(0,100,100,100),(1180,100,100,100)],1280,720))
        c=p.group_crop([(500,200,100,100)],1280,720)
        self.assertTrue(0<=c["x"]<=1-c["w"])
        self.assertAlmostEqual(c["w"]*1280/(c["h"]*720),720/462,places=4)
    def test_provider_failure_never_changes_words(self):
        self.assertEqual(p.make_plan({"a":[]},complete=lambda *a,**k:SimpleNamespace(text="bad")), {})
    def test_real_prop_shape(self):
        props=dict(durationInFrames=60,topRichText="会話の**変化**",bottomRichText="返答",subtitleTimeline=[dict(startFrame=0,endFrame=60,text="元の台詞")],reactionTimeline=[dict(startFrame=30,durationInFrames=20,text="編集者の補足",emotion="editorial")])
        with patch.object(p,"inspect_video",return_value=(16/9,60)):
            x=p.prepare(props,"test.mp4",[],crops=[])
        self.assertEqual(x["editPack"],p.PACK_ID)
        self.assertEqual(x["captions"][0]["text"],"元の台詞")
        self.assertEqual(x["effects"][0]["kind"],"comment")
        self.assertEqual(x["layoutMode"],"human")
        self.assertTrue(x["smoothHumanCrop"])
        self.assertEqual(x["audio"],[])
        self.assertEqual(x["sourceVolume"],1)
        self.assertEqual(x["title"][0][1]["color"],"red")

if __name__=="__main__":unittest.main()
