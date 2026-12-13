import copy
import json
import os
import tempfile
from pathlib import Path
from unittest.mock import patch
import unittest
from datetime import datetime, timezone, timedelta
from packages.kyousuki_sources import discover,load_registry,approved_candidates,approved_source,episode_key,catalog_discovery,catalog_stock_candidates,catalog_source_identity

NOW=datetime(2026,11,18,0,0,tzinfo=timezone.utc)
BASE={"accounts":[{"name":"黑田凖一","priority":1,"mid":"123"},{"name":"backup","priority":2,"mid":"456"}],"searchKeywords":["today"],"approvedSources":[]}
A="BV1yPJG6oEEN"
B="BV1PwjzzVELc"

def result(bvid,author,mid,title="今天喜欢上你了2026 韩国水原篇 #5"):
    return {"bvid":bvid,"title":title,"author":author,"mid":mid,"duration":"50:00","pubdate":int((NOW-timedelta(days=1)).timestamp())}

def grant(bvid,author,mid):
    return {"bvid":bvid,"page":1,"author":author,"mid":mid,"episodeKey":"2026:スウォン:5",
            "officialYoutubeVideoId":"ABCDEFGHIJK","officialEpisodeUrl":"https://abema.tv/video/episode/90-2056_s830_p5",
            "officialPublishedAt":(NOW-timedelta(days=1)).isoformat(),"durationSeconds":3000,"title":"スウォン編5話",
            "rightsEvidence":"synthetic test fixture only","processingAuthorized":True,
            "publicationAuthorized":True,"stockFolderId":"test-only-folder"}

def inspection(bvid, status="clean"):
    return {"bvid":bvid,"episodeKey":"2026:スウォン:5",
            "sampleSeconds":[30,400,1100],"framesArtifactUrl":"https://example.org/three-frames.zip",
            "reviewedBy":"synthetic-fixture","status":status,
            "watermarkDetected":False,"titleOverlayDetected":False}

class SourcePoolTest(unittest.TestCase):
    def test_public_discovery_is_never_approval(self):
        cfg=copy.deepcopy(BASE)
        report=discover(cfg,fetch=lambda kw:[result(A,"黑田凖一","123"),result(B,"backup","456"),result("BV1111111111","blacklisted","789")],now=NOW)
        self.assertEqual(len(report["episodeGroups"]["2026:スウォン:5"]),2)
        self.assertFalse(report["autoAcquisitionAuthorized"])
        self.assertEqual(approved_candidates(report,[],"test-only-folder",NOW,cfg),[])
        with self.assertRaises(ValueError): approved_source(A,1,"test-only-folder",cfg)
    def test_approved_fallback_and_dedupe(self):
        cfg=copy.deepcopy(BASE); cfg["approvedSources"]=[grant(A,"黑田凖一","123"),grant(B,"backup","456")]; cfg["visualInspections"]=[inspection(A),inspection(B)]
        report=discover(cfg,fetch=lambda kw:[],now=NOW)
        rows=approved_candidates(report,[],"test-only-folder",NOW,cfg)
        self.assertEqual([r["bvid"] for r in rows],[A,B])
        failed={"videoId":rows[0]["videoId"],"episodeKey":rows[0]["episodeKey"],"status":"failed","attempts":3}
        self.assertEqual([r["bvid"] for r in approved_candidates(report,[failed],"test-only-folder",NOW,cfg)],[B])
        self.assertEqual(approved_candidates(report,[{**failed,"uploadedClips":1}],"test-only-folder",NOW,cfg),[])
        self.assertEqual(approved_candidates(report,[{"videoId":"ABCDEFGHIJK","status":"completed"}],"test-only-folder",NOW,cfg),[])
        self.assertEqual(approved_candidates(report,[],"wrong-folder",NOW,cfg),[])
    def test_bad_titles_and_identity(self):
        cfg=copy.deepcopy(BASE)
        report=discover(cfg,fetch=lambda kw:[result(A,"黑田凖一","999"),result(B,"backup","456","今日好き2026 水原篇 #5 予告")],now=NOW)
        self.assertEqual(report["candidateCount"],0)
        self.assertIsNone(episode_key("今日好き2026 新しい島編 #1"))
    def test_source_provenance_does_not_require_rights_receipts(self):
        cfg=copy.deepcopy(BASE)
        cfg["approvedSources"]=[{**grant(A,"黑田凖一","123"),
            "publicationAuthorized":False, "processingAuthorized":False, "rightsEvidence":""}]
        self.assertEqual(approved_source(A,1,"test-only-folder",cfg)["bvid"],A)


    def test_index_hints_are_untrusted_and_stale_is_not_success(self):
        cfg=copy.deepcopy(BASE)
        row={"bvid":A,"url":f"https://www.bilibili.com/video/{A}/",
             "title":"今天喜欢上你了2026 韩国水原篇 #5","accountHint":"黑田凖一",
             "fetchedAt":NOW.isoformat(),"query":"黑田凖一 韩国水原篇 site:bilibili.com",
             "processingAuthorized":True,"publicationAuthorized":True,"mid":"123"}
        data={"schemaVersion":1,"provider":"brightdata","purpose":"public_metadata_only",
              "writtenAt":NOW.isoformat(),"rows":[row,{**row,"url":"https://evil.example/"}]}
        with tempfile.TemporaryDirectory() as d:
            path=Path(d)/"index.json"
            path.write_text(json.dumps(data),encoding="utf-8")
            with patch.dict(os.environ, {"KYOUSUKI_INDEX_FILE":str(path)}):
                def fail(_):
                    self.fail("Configured indexed mode must never fall back to direct API")
                report=discover(cfg,fetch=fail,now=NOW)
                self.assertEqual(report["indexHintCount"],1)
                self.assertEqual(report["status"],"ok")
                self.assertEqual(report["episodeGroups"],{})
                self.assertEqual(report["candidateCount"],0)
                self.assertNotIn("mid",report["indexHints"][0])
                self.assertNotIn("processingAuthorized",report["indexHints"][0])
                self.assertEqual(approved_candidates(report,[],"test-only-folder",NOW,cfg),[])
                cfg["approvedSources"]=[grant(A,"黑田凖一","123")]; cfg["visualInspections"]=[inspection(A)]
                self.assertEqual(len(approved_candidates(report,[],"test-only-folder",NOW,cfg)),1)
                data["rows"]=[{**row,"fetchedAt":(NOW-timedelta(days=4)).isoformat()}]
                path.write_text(json.dumps(data),encoding="utf-8")
                report=discover(cfg,fetch=fail,now=NOW)
                self.assertEqual(report["status"],"degraded")
                self.assertEqual(report["indexHintCount"],0)



    def test_catalog_real_schema_and_denial_stays_metadata_only(self):
        from urllib.error import HTTPError
        cfg=copy.deepcopy(BASE)
        row={"bvid":A,"title":"今天喜欢上你了2026 韩国水原篇 #5",
             "duration":3144,"publish_time":int((NOW-timedelta(days=1)).timestamp()),
             "state":0,"is_ugc_pay":0}
        report=catalog_discovery(cfg,NOW,fetch=lambda mid:([row,{**row,"bvid":B,"is_ugc_pay":1}],5) if mid=="123" else ([],5))
        self.assertEqual(report["status"],"ok")
        self.assertEqual(report["candidateCount"],1)
        self.assertEqual(report["latestCatalogCandidate"]["episodeKey"],"2026:スウォン:5")
        self.assertEqual(approved_candidates(report,[],"test-only-folder",NOW,cfg),[])
        cfg["approvedSources"]=[grant(A,"黑田凖一","123")]; cfg["visualInspections"]=[inspection(A)]
        self.assertEqual(len(approved_candidates(report,[],"test-only-folder",NOW,cfg)),1)
        def denied(mid): raise HTTPError("https://uapis.cn",429,"quota",{},None)
        report=catalog_discovery(cfg,NOW,fetch=denied)
        self.assertEqual(report["status"],"degraded")
        self.assertEqual(report["candidateCount"],0)
        self.assertEqual(report["diagnostics"][-1]["httpStatus"],429)


    def test_takao_aliases_and_actual_selection_reasons(self):
        cfg=copy.deepcopy(BASE)
        cfg["accounts"]=[{"name":"黑田凖一","priority":1,"mid":"123"}]
        now=datetime(2026,12,13,4,30,tzinfo=timezone.utc)
        raw=[{"bvid":"BV1xUpd64E3S","title":"今天喜欢上你了2026 台湾省高雄篇 #5：其实，我现在就好想立刻见到你，可我们却没法相见。","duration":3144,"publish_time":int(datetime(2026,10,12,13,19,45,tzinfo=timezone.utc).timestamp()),"state":0,"is_ugc_pay":0},
             {"bvid":"BV11GsK6RE2u","title":"今天喜欢上你了2026 韩国水原篇 #5：最终回的告白。","duration":3144,"publish_time":int(datetime(2026,11,16,14,13,19,tzinfo=timezone.utc).timestamp()),"state":0,"is_ugc_pay":0}]
        report=catalog_discovery(cfg,now,fetch=lambda mid:(raw,5))
        self.assertEqual(episode_key(raw[0]["title"]),"2026:タカオ:5")
        self.assertEqual(episode_key("今日好き2026 タカオ編 #5"),"2026:タカオ:5")
        audit=[]
        rows=catalog_stock_candidates(report,[{"videoId":"bilibili_BV11GsK6RE2u_p1_auto","status":"completed","episodeKey":"2026:スウォン:5"}],cfg,now,diagnostics=audit)
        self.assertEqual([x["episodeKey"] for x in rows],["2026:タカオ:5"])
        self.assertEqual({x["decision"] for x in audit},{"eligible","completed_or_partial_episode"})
        self.assertFalse(report["autoAcquisitionAuthorized"])
        exhausted=[]
        self.assertEqual(catalog_stock_candidates(report,[{"videoId":x["videoId"],"status":"failed","attempts":3} for x in catalog_stock_candidates(report,[],cfg,now)],cfg,now,diagnostics=exhausted),[])
        self.assertEqual({x["decision"] for x in exhausted},{"attempt_limit"})

    def test_catalog_selection_does_not_require_rights_approval(self):
        cfg=copy.deepcopy(BASE)
        row={"bvid":A,"title":"今天喜欢上你了2026 韩国水原篇 #5","duration":3144,
             "publish_time":int((NOW-timedelta(days=1)).timestamp()),"state":0,"is_ugc_pay":0}
        report=catalog_discovery(cfg,NOW,fetch=lambda mid:([row],5) if mid=="123" else ([],5))
        result=catalog_stock_candidates(report,[],cfg,NOW)
        self.assertEqual(result[0]["visualQaStatus"],"unreviewed")
        cfg["approvedSources"]=[grant(A,"黑田凖一","123")]
        cfg["visualInspections"]=[inspection(A)]
        self.assertEqual(len(result),1)
        self.assertEqual(result[0]["mid"],"123")
        self.assertEqual(result[0]["bvid"],A)
        self.assertEqual(result[0]["selectionMode"],"catalog")
        self.assertFalse(report["autoAcquisitionAuthorized"])
        self.assertEqual(catalog_stock_candidates(report,[{"videoId":result[0]["videoId"],"status":"completed"}],cfg,NOW),[])
        self.assertEqual(catalog_stock_candidates({**report,"status":"degraded"},[],cfg,NOW),[])
        self.assertEqual(catalog_source_identity(A,"123",cfg),"123")
        with self.assertRaises(ValueError):
            catalog_source_identity(A,"999",cfg)

if __name__=="__main__": unittest.main()
