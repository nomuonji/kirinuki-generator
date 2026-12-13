import json
import unittest
from types import SimpleNamespace
from unittest.mock import patch
from packages import semantic_edit_patterns as s
from packages import pekora_edit_pack as p

def rows():
    return [dict(startFrame=0,endFrame=45,text="何が必要？"),dict(startFrame=45,endFrame=90,text="まず生活費を計算"),dict(startFrame=90,endFrame=135,text="貯金が必要だから")]

def plan():
    return dict(pattern="question_answer",beats=[dict(role=role,index=i,quote=r["text"]) for i,(role,r) in enumerate(zip(["question","answer","reason"],rows()))],evidenceFlags=[])

class SemanticTests(unittest.TestCase):
    def test_catalog_drives_style_not_llm(self):
        directives,audit=s.compile_plan(rows(),plan())
        self.assertEqual(audit["pattern"],"question_answer")
        self.assertEqual([x["ink"] for x in directives],["purple","gold"])
        self.assertEqual([x["effect"] for x in directives],[None,None])
        self.assertEqual(audit["anchors"][1]["startFrame"],45)
        self.assertEqual(s.compile_plan(rows(),plan()),(directives,audit))
    def test_rejects_unknown_style_path_and_mismatched_quote(self):
        for bad in [{**plan(),"audio":"../../secret"}, {**plan(),"pattern":"unknown"}, {**plan(),"evidenceFlags":["explicit_mutual_affection"]}, {**plan(),"beats":[{**plan()["beats"][0],"ink":"red"},*plan()["beats"][1:]]}, {**plan(),"beats":[{**plan()["beats"][0],"quote":"invented"},*plan()["beats"][1:]]}, {**plan(),"beats":plan()["beats"][1:]}]:
            directives,audit=s.compile_plan(rows(),bad)
            self.assertEqual(directives,[])
            self.assertEqual(audit["pattern"],"neutral")
    def test_only_verified_semantic_focus_cropped(self):
        rect=dict(x=.2,y=.2,w=.5,h=.5)
        _,audit=s.compile_plan(rows(),plan())
        self.assertEqual(s.focus_tracks([dict(startFrame=0,endFrame=135,rect=rect)],audit),[dict(startFrame=45,endFrame=90,rect=rect)])
        self.assertEqual(s.focus_tracks([dict(startFrame=60,endFrame=75,rect=rect)],audit),[])
        self.assertEqual(s.focus_tracks([dict(startFrame=0,endFrame=135,rect=rect)],{}),[])
    def test_overlapping_focus_anchors_do_not_create_overlapping_tracks(self):
        rect=dict(x=.2,y=.2,w=.5,h=.5)
        audit=dict(focusRoles=["affection","response"],anchors=[dict(role="affection",startFrame=10,endFrame=50),dict(role="response",startFrame=40,endFrame=80)])
        self.assertEqual(s.focus_tracks([dict(startFrame=0,endFrame=100,rect=rect)],audit),[dict(startFrame=10,endFrame=80,rect=rect)])
        self.assertEqual(s.focus_tracks([dict(startFrame=0,endFrame=20,rect=rect)],audit),[])
    def test_explicit_affection_effect_requires_matching_flag(self):
        captions=[dict(startFrame=0,endFrame=45,text="好きだよ"),dict(startFrame=45,endFrame=90,text="私も好き")]
        d=dict(pattern="affection",beats=[dict(role="affection",index=0,quote="好きだよ"),dict(role="response",index=1,quote="私も好き")],evidenceFlags=[])
        a,_=s.compile_plan(captions,d)
        self.assertFalse(any(x["effect"] for x in a))
        d["evidenceFlags"]=["explicit_mutual_affection"]
        a,_=s.compile_plan(captions,d)
        self.assertEqual([x["effect"] for x in a],[None,"hearts"])
    def test_one_batch_call_and_no_legacy_directives_from_model(self):
        payload={"a":rows(),"b":rows()}
        response=SimpleNamespace(text=json.dumps({"a":plan(),"b":[{"index":0,"ink":"red"}],"unknown":plan()}))
        with patch.object(p.semantic,"prompt",wraps=s.prompt) as prompt:
            answer=p.make_plan(payload,complete=lambda *args,**kwargs:response)
        self.assertEqual(set(answer),{"a"})
        self.assertEqual(prompt.call_count,1)
    def test_actual_prepare_keeps_original_words_and_audio(self):
        props=dict(durationInFrames=135,topRichText="何が必要？",bottomRichText="生活費",subtitleTimeline=rows(),reactionTimeline=[])
        with patch.object(p,"inspect_video",return_value=(16/9,135)):
            x=p.prepare(props,"fake",plan(),crops=[dict(startFrame=0,endFrame=135,rect=dict(x=.2,y=.2,w=.5,h=.5))])
            y=p.prepare(props,"fake",{"pattern":"unknown"},crops=[])
        self.assertEqual([v["text"] for v in x["captions"]],[v["text"] for v in rows()])
        self.assertEqual(x["audio"],[])
        self.assertEqual(x["sourceVolume"],1)
        self.assertEqual(x["faceCrops"][0]["startFrame"],45)
        self.assertTrue(all(v["ink"]=="normal" for v in y["captions"]))
        self.assertEqual(y["faceCrops"],[])
if __name__=="__main__":unittest.main()
