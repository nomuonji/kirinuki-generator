"""Explicit local preview only. Never writes production props or enables publication."""
import argparse, hashlib, json, math, subprocess, urllib.request
from pathlib import Path
from urllib.parse import urljoin
from html.parser import HTMLParser

ROOT=Path(__file__).resolve().parents[1]
CATALOG=ROOT/"configs/human_bgm_review.json"
class Links(HTMLParser):
    def __init__(self):
        super().__init__();self.links=[]
    def handle_starttag(self,tag,attrs):
        if tag=="a":
            self.links.extend(v for k,v in attrs if k=="href" and v)
def fetch(url,limit):
    if not url.startswith("https://amachamusic.chagasi.com/"):raise ValueError("unapproved source")
    with urllib.request.urlopen(urllib.request.Request(url,headers={"User-Agent":"Mozilla/5.0"}),timeout=30) as r:
        if not r.geturl().startswith("https://amachamusic.chagasi.com/"):raise ValueError("unapproved redirect")
        data=r.read(limit+1)
    if len(data)>limit:raise ValueError("oversized asset")
    return data
def make_preview(props,track,relpath,review):
    if props.get("editPack")!="pekora-dense-v1" or props.get("audio"):raise ValueError("requires source-only reference edit")
    if not all(review.get(k) is True for k in ("sourceUseAuthorized","sourceMusicChecked","noConflictingMusic","termsChecked")) or not str(review.get("evidence","")).strip():raise ValueError("explicit source/music review required")
    if not props.get("captions"):raise ValueError("timed captions required for ducking")
    frames=int(props["durationInFrames"])
    end=min(frames,int(track["expectedSeconds"]*30)-30)
    if end<1:raise ValueError("invalid duration")
    return {**props,"audio":[{"startFrame":0,"endFrame":end,"file":relpath,"volume":.10,"duckWithCaptions":True}],"audioPreviewOnly":True,"editPackAudit":{**props.get("editPackAudit",{}),"audioPolicy":"review-only-licensed-BGM","addedMusic":{**track,"review":review,"startFrame":0,"endFrame":end}}}
def main():
    p=argparse.ArgumentParser()
    p.add_argument("props",type=Path);p.add_argument("track");p.add_argument("--review",type=Path,required=True)
    a=p.parse_args()
    review=json.loads(a.review.read_text(encoding="utf-8"))
    props=json.loads(a.props.read_text(encoding="utf-8"))
    tracks={t["id"]:t for t in json.loads(CATALOG.read_text(encoding="utf-8"))["tracks"]}
    t=tracks[a.track];rel="review-audio/"+t["id"]+".mp3"
    out=make_preview(props,t,rel,review)
    links=Links();links.feed(fetch(t["source"],500000).decode("utf-8",errors="replace"))
    if t["download"] not in [urljoin(t["source"],u) for u in links.links]:raise ValueError("official link changed")
    data=fetch(t["download"],12000000)
    if hashlib.sha256(data).hexdigest()!=t["sha256"]:raise ValueError("music hash mismatch")
    dest=ROOT/"apps/remotion/public"/rel
    dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(data)
    meta=json.loads(subprocess.check_output(["ffprobe","-v","error","-show_streams","-show_format","-of","json",str(dest)],timeout=30))
    if not any(s.get("codec_name")=="mp3" for s in meta["streams"]) or abs(float(meta["format"]["duration"])-t["expectedSeconds"])>3:raise ValueError("music media mismatch")
    # Always output outside production props glob. No raw audio distribution.
    preview=ROOT/"apps/remotion/review-audio-props.json"
    preview.write_text(json.dumps(out,ensure_ascii=False,indent=2),encoding="utf-8")
    print(preview)
if __name__=="__main__":main()
