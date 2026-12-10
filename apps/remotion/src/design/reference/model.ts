// Coordinates are measured on 720x1280 references, scaled to the 1080x1920 output.
export type Rect = {x:number;y:number;w:number;h:number};
export type Profile = "airy" | "dense";
export const GEOMETRY = {
  airy: {background:"#fff",title:{x:0,y:0,w:720,h:284},game:{x:0,y:284,w:720,h:405},face:{x:79,y:847,w:562,h:405},captionY:729},
  dense:{background:"#000",title:{x:0,y:0,w:720,h:243},game:{x:0,y:243,w:720,h:575},face:{x:0,y:818,w:720,h:462},captionY:818},
} satisfies Record<Profile,{background:string;title:Rect;game:Rect;face:Rect;captionY:number}>;

export const INKS = {
  normal: {fill:"#fff",inner:"#0873d6",outer:"#fff",shadow:"none",font:"rounded",size:60,innerWidth:10,outerWidth:14},
  cyan: {fill:"#39d9de",inner:"#fff",outer:"#236b76",shadow:"none",font:"rounded",size:44,innerWidth:5,outerWidth:8},
  blue: {fill:"#a9bfff",inner:"#fff",outer:"#30365d",shadow:"none",font:"rounded",size:40,innerWidth:5,outerWidth:8},
  red: {fill:"#ff0808",inner:"#050505",outer:"#fff",shadow:"none",font:"display",size:78,innerWidth:12,outerWidth:16},
  gold: {fill:"#ffc000",inner:"#1b1100",outer:"#fff",shadow:"none",font:"display",size:78,innerWidth:10,outerWidth:13},
  yellow: {fill:"#ffff4e",inner:"#665900",outer:"#fff",shadow:"none",font:"rounded",size:48,innerWidth:7,outerWidth:10},
  purple:{fill:"#ac05e5",inner:"#fff",outer:"#e1bc20",shadow:"0 0 18px #ef43ff",font:"rounded",size:88,innerWidth:9,outerWidth:17},
  muted:{fill:"#202020",inner:"#fff",outer:"#1a1a1a",shadow:"none",font:"hand",size:54,innerWidth:5,outerWidth:8},
  pink:{fill:"#f7a5ce",inner:"#fff",outer:"#522e4a",shadow:"none",font:"rounded",size:50,innerWidth:5,outerWidth:8},
  anxious:{fill:"#a1b4df",inner:"#17162b",outer:"#fff",shadow:"none",font:"hand",size:51,innerWidth:7,outerWidth:10},
} as const;
export type Ink = keyof typeof INKS;
export type Motion = "hold" | "pop" | "shake";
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
