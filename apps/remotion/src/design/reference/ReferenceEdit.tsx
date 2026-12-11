import React from "react";
import {AbsoluteFill,Audio,OffthreadVideo,Sequence,staticFile,useCurrentFrame} from "remotion";
import {z} from "zod";
import {FONT,useFontsReady} from "../shared";
import {GEOMETRY,INKS,HEADER,PURPLE_GRADIENT,headerSize,captionSize,active,cropGeometry,validateTrack,validRect,safeAsset} from "./model";
import type {Rect,Ink} from "./model";
const rect=z.object({x:z.number(),y:z.number(),w:z.number(),h:z.number()});
const track={startFrame:z.number().int().nonnegative(),endFrame:z.number().int().positive()};
const inks=["normal","cyan","blue","red","gold","yellow","purple","muted","pink","anxious"] as const;
export const referenceEditSchema=z.object({
 videoFileName:z.string(),sourceAspect:z.number().positive(),durationInFrames:z.number().int().positive(),
 profile:z.literal("dense").default("dense"),title:z.array(z.array(z.object({text:z.string().min(1),color:z.enum(["yellow","white","red"])})).min(1)).length(2),
 gameCrop:rect,faceCrop:rect,gameCrops:z.array(z.object({...track,rect})).default([]),faceCrops:z.array(z.object({...track,rect})).default([]),
 captions:z.array(z.object({...track,text:z.string(),ink:z.enum(inks),motion:z.enum(["hold","pop","shake"]).optional(),size:z.number().min(18).max(110).optional(),y:z.number().min(0).max(1280).optional()})),
 effects:z.array(z.object({...track,kind:z.enum(["gloom","hearts","sparkles","comment"]),text:z.string().optional()})).default([]),
 audio:z.array(z.object({...track,file:z.string(),volume:z.number().min(0).max(1)})).default([]),sourceVolume:z.number().min(0).max(1).default(1)
});
type Props=z.infer<typeof referenceEditSchema>;
const rounded="'M PLUS Rounded 1c', "+FONT.sans;
const fonts={rounded,display:FONT.dela,hand:FONT.hand};
const box=(r:Rect):React.CSSProperties=>({position:"absolute",left:r.x,top:r.y,width:r.w,height:r.h,overflow:"hidden"});
const CropView:React.FC<{src:string;aspect:number;rect:Rect;dest:Rect;muted:boolean;volume:number}>=({src,aspect,rect,dest,muted,volume})=>{
 const g=cropGeometry(aspect,rect,dest);
 return <div style={box(dest)}><OffthreadVideo src={src} muted={muted} volume={volume} style={{position:"absolute",left:g.left,top:g.top,width:g.w,height:g.h,maxWidth:"none",objectFit:"fill"}}/></div>;
};
const CaptionInk:React.FC<{text:string;ink:Ink;size:number}>=({text,ink,size})=>{
 const c=INKS[ink];const ratio=size/c.size;
 const common:React.CSSProperties={fontSize:size,fontWeight:c.font==="rounded"?900:400,fontFamily:fonts[c.font],whiteSpace:"pre",lineHeight:1.12,textAlign:"center",letterSpacing:-1};
 return <div style={common}>
  {text.split("\n").map((line,i)=><div key={i} style={{position:"relative",display:"block"}}>
   <div aria-hidden style={{position:"absolute",inset:0,color:c.outer,WebkitTextStroke:(c.outerWidth*ratio)+"px "+c.outer,textShadow:c.shadow}}>{line}</div>
   <div aria-hidden style={{position:"absolute",inset:0,color:c.inner,WebkitTextStroke:(c.innerWidth*ratio)+"px "+c.inner}}>{line}</div>
   <div style={{position:"relative",color:ink==="purple"?"transparent":c.fill,...(ink==="purple"?{backgroundImage:PURPLE_GRADIENT,WebkitBackgroundClip:"text",backgroundClip:"text"}:{})}}>{line}</div>
  </div>)}
 </div>;
};
const Header:React.FC<{p:Props}>=({p})=>{
 return <div style={{...box(GEOMETRY.dense.title),background:"#000"}}>
 {p.title.map((row,i)=>{
 const text=row.map(v=>v.text).join("");
 const size=headerSize(text);
 return <div key={i} style={{position:"absolute",top:HEADER.top+i*HEADER.rowHeight,left:i===0?18:0,width:720,height:HEADER.rowHeight,display:"flex",justifyContent:"center",alignItems:"center",whiteSpace:"pre",fontFamily:FONT.dela,fontWeight:400,fontSize:size,lineHeight:1.04,letterSpacing:-1.5}}>
 <div>{row.map((v,j)=><span key={j} style={{color:HEADER.colors[v.color]}}>{v.text}</span>)}</div>
 </div>;
 })}
 </div>;
};
export const ReferenceEdit:React.FC<Props>=(p)=>{
 const f=useCurrentFrame();const g=GEOMETRY[p.profile];
 useFontsReady(["900 60px 'M PLUS Rounded 1c'","400 76px 'Dela Gothic One'","400 50px 'Yusei Magic'"],p.title.flat().map(t=>t.text).join("")+p.captions.map(t=>t.text).join("")+p.effects.map(e=>e.text??"").join(""));
 validateTrack(p.captions,p.durationInFrames,"caption");validateTrack(p.gameCrops,p.durationInFrames,"game crop");validateTrack(p.faceCrops,p.durationInFrames,"face crop");
 for(const c of [p.gameCrop,p.faceCrop,...p.gameCrops.map(c=>c.rect),...p.faceCrops.map(c=>c.rect)])if(!validRect(c))throw Error("Invalid crop");
 for(const e of [...p.effects,...p.audio])if(e.endFrame<=e.startFrame||e.endFrame>p.durationInFrames)throw Error("Invalid effect/audio event");
 const src=staticFile(safeAsset(p.videoFileName));const cap=active(p.captions,f);const eff=p.effects.filter(e=>f>=e.startFrame&&f<e.endFrame);
 const local=cap?f-cap.startFrame:0;
 const scale=cap?.motion==="pop"?[.88,1.10,1.06,1.02,1][Math.min(local,4)]:1;
 const shake=cap?.motion==="shake"?(local<12?Math.sin(local*2.2)*4:0):0;
 const maxSize=cap?(cap.size??INKS[cap.ink].size):0;
 const size=cap?captionSize(cap.text,maxSize):0;
 return <AbsoluteFill style={{background:g.background,overflow:"hidden"}}><div style={{position:"absolute",width:720,height:1280,transform:"scale(1.5)",transformOrigin:"top left",overflow:"hidden"}}>
 <CropView src={src} aspect={p.sourceAspect} rect={active(p.gameCrops,f)?.rect??p.gameCrop} dest={g.game} muted={false} volume={p.sourceVolume}/>
 <CropView src={src} aspect={p.sourceAspect} rect={active(p.faceCrops,f)?.rect??p.faceCrop} dest={g.face} muted volume={0}/>
 <Header p={p}/>
 {eff.map((e,i)=>{const n=f-e.startFrame;
  if(e.kind==="gloom")return <div key={i} style={{...box(g.game),background:"repeating-linear-gradient(90deg,rgba(8,5,33,.65) 0px,rgba(8,5,33,.65) 2px,transparent 3px,rgba(20,12,45,.35) 7px)",pointerEvents:"none"}}/>;
  if(e.kind==="comment")return <div key={i} style={{position:"absolute",left:16,right:16,top:g.game.y+5,background:"#fff",border:"2px solid #222",fontFamily:rounded,fontWeight:900,fontSize:28,padding:6,color:"#151515",display:"flex",alignItems:"center",gap:8}}><span style={{color:"#6482b0"}}>●</span>{e.text??""}</div>;
  return <div key={i} style={{position:"absolute",inset:0,pointerEvents:"none"}}>{[0,1,2,3,4,5].map((j)=><span key={j} style={{position:"absolute",left:[28,580,45,627,340,470][j],top:[850,970,1120,725,1035,1240][j]-n*(e.kind==="hearts"?2.5:.6),fontSize:34+(j%3)*13,color:e.kind==="hearts"?"#ed397e":"#fff1ad",WebkitTextStroke:"2px #fff",textShadow:"0 0 9px #ffecaf",transform:"scale("+(0.8+0.2*Math.sin(n*.25+j))+")"}}>{e.kind==="hearts"?"♥":"✦"}</span>)}</div>;
 })}
 {cap&&<div style={{position:"absolute",left:20,width:680,top:cap.y??g.captionY,transform:"translateY(-50%) translateX("+shake+"px) scale("+scale+")",transformOrigin:"center",zIndex:10}}><CaptionInk text={cap.text} ink={cap.ink} size={size}/></div>}
 {p.audio.map((a,i)=><Sequence key={i} from={a.startFrame} durationInFrames={a.endFrame-a.startFrame} layout="none"><Audio src={staticFile(safeAsset(a.file))} volume={a.volume}/></Sequence>)}
 </div></AbsoluteFill>;
};
