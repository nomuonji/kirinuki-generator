// Coordinates are measured on 720x1280 references, scaled to the 1080x1920 output.
export type Rect = {x:number;y:number;w:number;h:number};
export type Profile = "dense";
export const GEOMETRY = {
  dense:{background:"#000",title:{x:0,y:0,w:720,h:243},game:{x:0,y:243,w:720,h:575},face:{x:0,y:818,w:720,h:462},captionY:818},
} satisfies Record<Profile,{background:string;title:Rect;game:Rect;face:Rect;captionY:number}>;

export const INKS = {
  normal: {fill:"#fff",inner:"#0558df",outer:"#fff",shadow:"none",font:"rounded",size:60,innerWidth:10,outerWidth:14},
  cyan: {fill:"#39d9de",inner:"#fff",outer:"#236b76",shadow:"none",font:"rounded",size:44,innerWidth:5,outerWidth:8},
  blue: {fill:"#a9bfff",inner:"#fff",outer:"#30365d",shadow:"none",font:"rounded",size:40,innerWidth:5,outerWidth:8},
  red: {fill:"#ff0808",inner:"#050505",outer:"#fff",shadow:"none",font:"display",size:78,innerWidth:12,outerWidth:16},
  gold: {fill:"#ffc000",inner:"#1b1100",outer:"#fff",shadow:"none",font:"display",size:78,innerWidth:10,outerWidth:13},
  yellow: {fill:"#ffff4e",inner:"#665900",outer:"#fff",shadow:"none",font:"rounded",size:48,innerWidth:7,outerWidth:10},
  purple:{fill:"#a400db",inner:"#fff",outer:"#cfaa27",shadow:"0 0 12px #f348ff,0 0 24px #d82aea",font:"rounded",size:96,innerWidth:10,outerWidth:19},
  muted:{fill:"#202020",inner:"#fff",outer:"#1a1a1a",shadow:"none",font:"hand",size:54,innerWidth:5,outerWidth:8},
  pink:{fill:"#f7a5ce",inner:"#fff",outer:"#522e4a",shadow:"none",font:"rounded",size:50,innerWidth:5,outerWidth:8},
  anxious:{fill:"#a1b4df",inner:"#17162b",outer:"#fff",shadow:"none",font:"hand",size:51,innerWidth:7,outerWidth:10},
} as const;
export type Ink = keyof typeof INKS;
export type Motion = "hold" | "bloom";
export type Caption = {startFrame:number;endFrame:number;text:string;ink:Ink;motion?:Motion;size?:number;y?:number};
export type Crop = {startFrame:number;endFrame:number;rect:Rect};
export type Effect = {startFrame:number;endFrame:number;kind:"gloom"|"hearts"|"sparkles"|"comment";text?:string};
export const active = <T extends {startFrame:number;endFrame:number}>(items:T[],frame:number) => items.find(v=>frame>=v.startFrame&&frame<v.endFrame);
export const validRect = (r:Rect) => [r.x,r.y,r.w,r.h].every(Number.isFinite)&&r.x>=0&&r.y>=0&&r.w>0&&r.h>0&&r.x+r.w<=1.000001&&r.y+r.h<=1.000001;
// Fit the nominated crop to its destination without distorting the source aspect.
export function cropGeometry(aspect:number, rect:Rect, dest:Rect) {
  if(!Number.isFinite(aspect)||aspect<=0||!validRect(rect)) throw Error("Invalid source crop");
  const s=Math.max(dest.w/(aspect*rect.w),dest.h/rect.h);
  const w=aspect*s,h=s;
  return {w,h,left:dest.w/2-(rect.x+rect.w/2)*w,top:dest.h/2-(rect.y+rect.h/2)*h};
}
export function validateTrack(items:{startFrame:number;endFrame:number}[],duration:number,name:string) {
  let end=0;
  for(const v of items){if(!Number.isInteger(v.startFrame)||!Number.isInteger(v.endFrame)||v.startFrame<end||v.endFrame<=v.startFrame||v.endFrame>duration)throw Error("Invalid/overlapping "+name+" track");end=v.endFrame;}
}
export const safeAsset=(path:string)=>{if(!/^[\p{L}\p{N}_. /-]+$/u.test(path)||path.startsWith("/")||path.split("/").some(x=>x===".."||x==="."||!x))throw Error("Use a local public asset path");return path;};

// Independently centered fixed header rows, 720x1280 reference coordinates.
export const HEADER = {top:26,rowHeight:90,maxWidth:640,baseSize:78,colors:{yellow:"#fde100",white:"#ffffff",red:"#ff0000"}} as const;
export function captionSize(text:string,max:number,width=650) {
 const units=Math.max(1,...text.split("\n").map(line=>[...line].reduce((n,c)=>n+(/\s/.test(c)?.35:/[\x00-\x7f]/.test(c)?.6:1),0)));
 return Math.min(max,Math.floor(width/units));
}

export const PURPLE_GRADIENT="linear-gradient(180deg,#7800ef 12%,#d600c8 90%)";
export const headerSize=(text:string)=>Math.min(HEADER.baseSize,captionSize(text,HEADER.baseSize));

// Motion constants are kept in the measured data module.
export const captionMotion=(ink:Ink,motion?:Motion):Motion=>motion??(ink==="purple"?"bloom":"hold");
export const COMMENT_BOX={x:42,y:198,w:638,h:117} as const;

// Only animate within one corroborated crop interval. Never interpolate across uncertain
// detection, a hard cut or a different group. Contain geometry preserves the whole picture.
export function humanCropGeometry(aspect:number,dest:Rect,track:Crop|undefined,frame:number) {
 const h=Math.min(dest.h,dest.w/aspect),w=h*aspect;
 const full={w,h,left:(dest.w-w)/2,top:(dest.h-h)/2};
 if(!track||track.endFrame-track.startFrame<30)return full;
 const target=cropGeometry(aspect,track.rect,dest);
 const ease=(x:number)=>{const t=Math.max(0,Math.min(1,x));return t*t*t*(t*(t*6-15)+10);};
 const edge=Math.min(12,Math.floor((track.endFrame-track.startFrame-1)/3));
 const a=ease((frame-track.startFrame)/edge)*ease((track.endFrame-1-frame)/edge);
 return {w:full.w+(target.w-full.w)*a,h:full.h+(target.h-full.h)*a,left:full.left+(target.left-full.left)*a,top:full.top+(target.top-full.top)*a};
}
// Caption times are an approximate speech proxy. Fade into/out of ducking rather than
// abruptly pumping; this changes only added audio, not the original track.
export function captionDuck(frame:number,rows:{startFrame:number;endFrame:number}[],base:number) {
 let activity=0;
 for(const r of rows){
  const a=frame>=r.startFrame&&frame<r.endFrame?1:frame<r.startFrame?Math.max(0,1-(r.startFrame-frame)/6):Math.max(0,1-(frame-r.endFrame+1)/9);
  activity=Math.max(activity,a);
 }
 return base*(1-.72*activity);
}
