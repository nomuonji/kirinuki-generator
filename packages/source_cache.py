"""Optional private checkpoint storage; never use public CI caches for raw media.
Only an explicitly configured, separate operator-controlled folder is used.
A receipt ties the bytes to the exact source and stage. No publication authority
is conferred by a cache hit. Unknown/invalid receipts are never restored.
"""
from __future__ import annotations
import hashlib
import json
import os
import re
from pathlib import Path

def digest(path):
    h=hashlib.sha256()
    with Path(path).open("rb") as f:
        for b in iter(lambda:f.read(1024*1024),b""):h.update(b)
    return h.hexdigest()

def cache_folder(stock_folder):
    folder=os.environ.get("KIRINUKI_PRIVATE_SOURCE_CACHE_FOLDER_ID","").strip()
    return folder if folder and folder!=stock_folder and re.fullmatch(r"[A-Za-z0-9_-]+",folder) else None

def save(service,folder,source,stage,path,receipt=None):
    from packages.shared.gdrive import upload_file
    if not folder or not re.fullmatch(r"[A-Za-z0-9_-]+",source) or stage not in ("video","transcript","provenance"):return None
    path=Path(path)
    sha=digest(path);size=path.stat().st_size
    if size<=0:return None
    if receipt and receipt.get("folder")==folder and receipt.get("source")==source and receipt.get("stage")==stage and receipt.get("sha256")==sha and receipt.get("bytes")==size:return receipt
    suffix={"video":".mp4","transcript":".json","provenance":".json"}[stage]
    name=f"checkpoint_{source}_{stage}_{sha[:16]}{suffix}"
    # No raw media in posting stock or public Actions artifacts.
    fid=upload_file(service,path,name,folder)
    if not fid:raise RuntimeError("No checkpoint receipt")
    return dict(folder=folder,source=source,stage=stage,fileId=fid,name=name,sha256=sha,bytes=size)

def restore(service,folder,source,stage,path,receipt):
    if not folder or not isinstance(receipt,dict) or (receipt.get("folder"),receipt.get("source"),receipt.get("stage"))!=(folder,source,stage):return False
    sha=receipt.get("sha256","");size=receipt.get("bytes");fid=receipt.get("fileId")
    if not re.fullmatch(r"[a-f0-9]{64}",str(sha)) or type(size) is not int or size<=0 or not isinstance(fid,str) or not fid:return False
    suffix={"video":".mp4","transcript":".json","provenance":".json"}[stage]
    name=f"checkpoint_{source}_{stage}_{sha[:16]}{suffix}"
    if receipt.get("name")!=name:return False
    from packages.shared.gdrive import download_file_to_path, download_file_bytes
    path=Path(path);tmp=path.with_name(path.name+".checkpoint-part")
    try:
        meta=service.files().get(fileId=fid,fields="id,name,parents,trashed,size").execute()
        if meta.get("trashed") or folder not in meta.get("parents",[]) or meta.get("name")!=name or int(meta.get("size",0))!=size:return False
        if stage=="video":
            download_file_to_path(service,fid,tmp)
        else:
            if size>16*1024*1024:return False
            tmp.write_bytes(download_file_bytes(service,fid))
            json.loads(tmp.read_text(encoding="utf-8"))
        if tmp.stat().st_size!=size or digest(tmp)!=sha:return False
        if stage=="video":
            from bilibili_source import video_duration
            video_duration(tmp)
        tmp.replace(path)
        return True
    except Exception as exc:
        print("SOURCE_CACHE_RESTORE_MISS",stage,type(exc).__name__,flush=True)
        return False
    finally:
        tmp.unlink(missing_ok=True)
