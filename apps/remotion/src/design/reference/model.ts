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
export function captionSize(text:string,max:number) {
 const units=Math.max(1,...text.split("\n").map(line=>[...line].reduce((n,c)=>n+(/\s/.test(c)?.35:/[\x00-\x7f]/.test(c)?.6:1),0)));
 return Math.min(max,Math.floor(650/units));
}

export const PURPLE_GRADIENT="linear-gradient(180deg,#7800ef 12%,#d600c8 90%)";
export const headerSize=(text:string)=>Math.min(HEADER.baseSize,captionSize(text,HEADER.baseSize));

// Reference-specific motion. Ordinary and red utterances cut in at full size.
 // Purple event at f268–277: bright white bloom decays over nine frames.
export const bloomAlpha=(frame:number)=>[.96,.88,.74,.61,.47,.32,.19,.09,.03,0][Math.max(0,Math.min(9,Math.floor(frame)))];
export const bloomBlur=(frame:number)=>[12,10,8,6,5,4,3,2,1,0][Math.max(0,Math.min(9,Math.floor(frame)))];
export const captionMotion=(ink:Ink,motion?:Motion):Motion=>motion??(ink==="purple"?"bloom":"hold");
// Hearts measured at f2565. Their centers move upward 61px per 2 frames, with a
// short duplicated-frame cadence. Wrap at 1320px, preserve the stagger and width.
const HEARTS=[
 {x:72,y:85,w:110,phase:0.3},{x:593,y:23,w:110,phase:1.2},
 {x:648,y:348,w:72,phase:2.8},{x:667,y:464,w:96,phase:.7},
 {x:156,y:702,w:70,phase:2.4},{x:535,y:719,w:112,phase:0},
 {x:564,y:773,w:116,phase:1.5},{x:141,y:946,w:96,phase:3.3},
 {x:542,y:1042,w:56,phase:2.0}
] as const;
const wrap=(v:number,period:number)=>((v%period)+period)%period;
export const heartMotion=(frame:number)=>{
 const tick=Math.floor(Math.max(0,frame)/2)*2;
 return HEARTS.map(h=>({x:h.x+12*(Math.sin(tick*.115+h.phase)-Math.sin(h.phase)),y:wrap(h.y+75-tick*30.55,1430)-75,w:h.w}));
};
// Sparkles occupy the whole canvas incl. header and lower pane, and twinkle
// in place. Positions approximate the observed f2825–2845 overlay.
const STARS=[
 [48,44,50,0],[75,946,108,2],[143,1050,53,8],[45,1143,66,5],
 [650,1048,83,4],[695,1190,52,10],[530,1180,95,1],[382,1222,45,7],
 [590,940,38,11],[665,630,33,9],[420,794,27,6]
] as const;
export const sparkleMotion=(frame:number)=>STARS.map(([x,y,w,phase])=>{
 const t=(frame+phase)%24;const v=Math.max(0,1-Math.abs(t-12)/12);
 return {x,y,w,scale:.23+.77*v,opacity:Math.min(1,v*1.5)};
});
