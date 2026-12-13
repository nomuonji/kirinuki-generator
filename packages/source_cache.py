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

FOLDER_NAME="Kirinuki private source checkpoints"
FOLDER_MARKER="kirinukiSourceCheckpointV1"
FOLDER_MIME="application/vnd.google-apps.folder"

def private_folder(service,folder,stock_folder):
    if not folder or folder==stock_folder:return False
    meta=service.files().get(fileId=folder,fields="id,mimeType,ownedByMe,shared,trashed,driveId").execute()
    if (meta.get("id")!=folder or meta.get("mimeType")!=FOLDER_MIME or
        meta.get("ownedByMe") is not True or meta.get("shared") is not False or
        meta.get("trashed") or meta.get("driveId")):return False
    page=None
    owners=0
    while True:
        data=service.permissions().list(fileId=folder,fields="nextPageToken,permissions(type,role,deleted)",pageToken=page).execute()
        for entry in data.get("permissions",[]):
            if entry.get("deleted"):continue
            if entry.get("role")!="owner" or entry.get("type")!="user":return False
            owners+=1
        page=data.get("nextPageToken")
        if not page:break
    return owners==1

def resolve_cache_folder(service,stock_folder):
    """Use the production OAuth identity; do not share, change permissions or use a public cache."""
    try:
        explicit=os.environ.get("KIRINUKI_PRIVATE_SOURCE_CACHE_FOLDER_ID","").strip()
        if explicit:
            folder=cache_folder(stock_folder)
            return folder if private_folder(service,folder,stock_folder) else None
        if os.environ.get("KIRINUKI_AUTO_PRIVATE_SOURCE_CACHE")!="1":return None
        query="'root' in parents and trashed = false and mimeType = '"+FOLDER_MIME+"' and appProperties has { key='purpose' and value='"+FOLDER_MARKER+"' }"
        rows=[];page=None
        while True:
            result=service.files().list(q=query,spaces="drive",fields="nextPageToken,files(id)",pageToken=page).execute()
            rows.extend(result.get("files",[]))
            page=result.get("nextPageToken")
            if not page:break
        if len(rows)>1:
            print("SOURCE_CACHE_DISABLED ambiguous_folders",flush=True)
            return None
        if rows:folder=rows[0]["id"]
        else:
            folder=service.files().create(body={"name":FOLDER_NAME,"mimeType":FOLDER_MIME,
                 "parents":["root"],"appProperties":{"purpose":FOLDER_MARKER}},fields="id").execute()["id"]
        return folder if private_folder(service,folder,stock_folder) else None
    except Exception as exc:
        print("SOURCE_CACHE_DISABLED",type(exc).__name__,flush=True)
        return None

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
