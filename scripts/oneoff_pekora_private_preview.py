"""One-off private preview of an existing review clip, never a stock item."""
from pathlib import Path
import hashlib,json,subprocess,os
from googleapiclient.http import MediaFileUpload
from packages.shared.gdrive import get_drive_service,download_file_bytes
from packages.pekora_edit_pack import prepare

def main():
    drive=get_drive_service()
    folders=drive.files().list(q="trashed=false and mimeType='application/vnd.google-apps.folder' and name='Kirinuki Watermark Review BV1PwjzzVELc 20261118'",fields="files(id,shared,permissions(type,role)),nextPageToken",pageSize=10).execute()
    f=folders["files"]
    if folders.get("nextPageToken") or len(f)!=1 or f[0].get("shared") is not False or any(p["role"]!="owner" or p["type"]!="user" for p in f[0].get("permissions",[])):
        raise RuntimeError("Exact private review destination unavailable")
    folder=f[0]["id"]
    files=drive.files().list(q=f"trashed=false and '{folder}' in parents and (name='vertical-check.mp4' or name='report.json')",fields="files(id,name,size,shared),nextPageToken",pageSize=10).execute()
    if files.get("nextPageToken") or len(files["files"])!=2: raise RuntimeError("Review inputs ambiguous")
    found={x["name"]:x for x in files["files"]}
    report=json.loads(download_file_bytes(drive,found["report.json"]["id"]))
    if report["source"]!="BV1PwjzzVELc" or report["previewStart"]!=300 or found["vertical-check.mp4"].get("shared") is not False: raise RuntimeError("Input identity mismatch")
    source=Path("private-input.mp4");source.write_bytes(download_file_bytes(drive,found["vertical-check.mp4"]["id"]))
    media=Path("apps/remotion/public/pack-private-sample/source.mp4");media.parent.mkdir(parents=True,exist_ok=True)
    # Remove only black letterbox observed at y=0..435 and 842..1279. Retain the complete 720x406 image, including source credits and native subtitles.
    subprocess.run(["ffmpeg","-v","error","-i",str(source),"-vf","crop=720:406:0:436,fps=30","-t","27.5","-c:v","libx264","-crf","17","-c:a","aac","-y",str(media)],check=True)
    # Manually read the existing Japanese on-screen captions; preview timings approximated from the review frames, not a new ASR result.
    raw=[(1.4,3.0,"好きなタイプとかあります？"),(5.6,7.2,"運動できる人"),(9.1,11.5,"一途な人"),(13.3,15.7,"一緒にいて楽しい人と"),(15.9,17.4,"溺愛してくれる人"),(19.9,22.5,"お姫様扱いしてくれる人が好きです"),(22.7,24.3,"王子様みたいな")]
    rows=[{"startFrame":round(a*30),"endFrame":round(b*30),"text":t} for a,b,t in raw]
    decisions=[{"index":0,"quote":raw[0][2],"ink":"purple","bloom":True},{"index":2,"quote":raw[2][2],"ink":"pink","bloom":False},{"index":4,"quote":raw[4][2],"ink":"gold","bloom":True},{"index":6,"quote":raw[6][2],"ink":"yellow","bloom":True}]
    # This test exercises authored accent decisions through the exact production planner validation and renderer, not the live model API.
    props=prepare(dict(videoFileName="pack-private-sample/source.mp4",durationInFrames=825,topRichText="女子の好きなタイプは？",bottomRichText="**王子様**みたいな人",subtitleTimeline=rows,reactionTimeline=[]),media,decisions)
    path=Path("apps/remotion/pack-private-sample.json");path.write_text(json.dumps(props,ensure_ascii=False))
    out=Path("private-preview.mp4").resolve()
    subprocess.run(["npx","--no-install","remotion","render","src/index.tsx","ReferenceEdit",str(out),"--props=pack-private-sample.json","--codec=h264","--scale=0.5","--concurrency=1","--log=verbose"],cwd="apps/remotion",check=True)
    meta=json.loads(subprocess.check_output(["ffprobe","-v","error","-show_streams","-show_format","-of","json",str(out)],text=True))
    streams=meta["streams"]
    v=next(s for s in streams if s["codec_type"]=="video");assert (int(v["width"]),int(v["height"]))==(540,960) and sum(s["codec_type"]=="audio" for s in streams)==1
    assert abs(float(meta["format"]["duration"])-27.5)<0.15
    subprocess.run(["ffmpeg","-v","error","-i",str(out),"-f","null","-"],check=True)
    name="pekora-pack-v1-kyousuki-private-test-20261211.mp4"
    existing=drive.files().list(q=f"trashed=false and '{folder}' in parents and name='{name}'",fields="files(id),nextPageToken",pageSize=10).execute()
    if existing["files"] or existing.get("nextPageToken"):raise RuntimeError("Preview name already exists; no overwrite")
    result=drive.files().create(body={"name":name,"parents":[folder],"description":"Private test only. Existing review excerpt with manually read on-screen captions and authored accents. No publication authorized or attempted."},media_body=MediaFileUpload(str(out),mimetype="video/mp4",resumable=True),fields="id,shared,parents,size").execute()
    # The folder is private, never change sharing. Confirm output.
    if result.get("shared") is not False or result.get("parents")!=[folder]:raise RuntimeError("Private preview metadata mismatch")
    print(json.dumps({"privatePreview":True,"fileName":name,"duration":meta["format"]["duration"],"width":v["width"],"height":v["height"],"size":result.get("size"),"packAudit":props["editPackAudit"],"publicationAttempted":False},ensure_ascii=False))
if __name__=="__main__":main()
