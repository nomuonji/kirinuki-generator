"""Run the actual selection, independent QA and primary editor from an existing file.
No source-provider requests, posting credentials, Drive uploads or stock registration.
The caller supplies media and an aligned transcript that they can use.
Run in a clean checkout; outputs are review-only.
"""
from __future__ import annotations
import argparse, hashlib, json, os, subprocess, sys
from pathlib import Path

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--video",type=Path,required=True)
    p.add_argument("--transcript",type=Path,required=True)
    p.add_argument("--sha256",required=True)
    p.add_argument("--title",required=True)
    p.add_argument("--concept",required=True)
    p.add_argument("--out",type=Path,default=Path("file-preview"))
    args=p.parse_args()
    from packages.source_cache import digest
    from bilibili_source import video_duration
    from packages.quality_gate import validated_receipt,verify_rendered_media
    from run_all import run_remotion_render
    if digest(args.video)!=args.sha256:raise RuntimeError("Source digest mismatch")
    duration=video_duration(args.video)
    rows=json.loads(args.transcript.read_text(encoding="utf-8"))
    if not isinstance(rows,list) or not rows or any(not 0<=float(r["start"])<float(r["end"])<=duration+.1 or not str(r["text"]).strip() for r in rows):
        raise RuntimeError("Invalid aligned transcript")
    # Validate the same transcript with downstream editorial code before paying for LLM work.
    from apps.cli.generate_reactions import _load_transcript
    if len(_load_transcript(args.transcript)) != len(rows):
        raise RuntimeError("Downstream transcript parser lost rows")
    out=args.out.resolve();out.mkdir(parents=True,exist_ok=False)
    def progress(stage, **details):
        (out/"progress.json").write_text(json.dumps({"stage":stage,"sourceSha256":args.sha256,**details},ensure_ascii=False,indent=2),encoding="utf-8")
        print("FILE_PREVIEW_STAGE",stage,flush=True)
    progress("input_verified", sourceDuration=duration, transcriptRows=len(rows))
    public=Path("apps/remotion/public")
    clip_dir=public/"out_clips"
    props_dir=public/"props"
    # Avoid deleting or overwriting existing work. Clean runner expected.
    for path in (clip_dir,props_dir,public/"re_encoded_clips"):
        if path.exists() and any(path.iterdir()):raise RuntimeError("Existing render work: use a clean checkout")
    os.environ["KIRINUKI_EDIT_PACK"]="pekora-dense-v1"
    os.environ["SOURCE_VIDEO_ID"]="file-preview-"+args.sha256[:16]
    os.environ["SOURCE_VIDEO_TITLE"]=args.title
    os.environ.pop("KYOUSUKI_FALLBACK_MASCOT",None)
    def call(module,argv):
        subprocess.run([sys.executable,"-m",module,*map(str,argv)],check=True,timeout=900)
    call("apps.cli.generate_clips",["--video",args.video.resolve(),"--transcript",args.transcript.resolve(),"--out",clip_dir,"--subs","--concept",args.concept,"--max-clips","1"])
    if not validated_receipt(clip_dir):raise RuntimeError("Missing independent editorial approval")
    candidates=json.loads((clip_dir/"clip_candidates.json").read_text(encoding="utf-8"))
    if len(candidates)!=1:raise RuntimeError("Expected a single independently reviewed candidate")
    progress("selection_and_cut_verified", candidate=candidates[0])
    call("apps.cli.generate_reactions",["--transcript",args.transcript.resolve(),"--clip-candidates",clip_dir/"clip_candidates.json","--output-dir",clip_dir,"--max-reactions","3","--editorial-comments"])
    progress("editorial_comments_completed")
    call("apps.cli.render_clips",["--input-dir",clip_dir])
    props=list(props_dir.glob("clip_*.json"))
    if len(props)!=1:raise RuntimeError("Expected one actual editor prop file")
    spec=json.loads(props[0].read_text(encoding="utf-8"))
    if spec.get("editPack")!="pekora-dense-v1":raise RuntimeError("Wrong editor")
    progress("semantic_editor_prepared",editPackAudit=spec["editPackAudit"])
    result=[]
    def rendered(prop,mp4):
        media=verify_rendered_media(mp4)
        result.append({"file":mp4.name,"sha256":digest(mp4),"media":media})
    run_remotion_render(props_dir,out,Path("apps/remotion"),on_clip_rendered=rendered)
    if len(result)!=1:raise RuntimeError("No verified render")
    report={"sourceSha256":args.sha256,"sourceDuration":duration,"candidate":candidates[0],"editPackAudit":spec["editPackAudit"],"result":result,"status":"private_preview_not_stock_or_published"}
    (out/"report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding="utf-8")
    (out/"props.json").write_text(json.dumps(spec,ensure_ascii=False,indent=2),encoding="utf-8")
    progress("render_verified", result=result)
    print("FILE_PREVIEW_PASS",json.dumps(report,ensure_ascii=False),flush=True)

if __name__=="__main__":main()
