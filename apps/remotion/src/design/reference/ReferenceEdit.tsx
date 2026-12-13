import React from "react";
import {AbsoluteFill,Audio,OffthreadVideo,Sequence,staticFile,useCurrentFrame} from "remotion";
import {z} from "zod";
import {FONT,useFontsReady} from "../shared";
import {GEOMETRY,INKS,HEADER,PURPLE_GRADIENT,headerSize,captionSize,captionMotion,COMMENT_BOX,active,cropGeometry,humanCropGeometry,captionDuck,validateTrack,validRect,safeAsset} from "./model";
import type {Rect,Ink} from "./model";
import {bloomState,heartMotion,sparkleMotion,GLOOM_BASE,GLOOM_LINES,GLOOM_LINE_ENVELOPE} from "./motion-data";
import type {BloomProfile} from "./motion-data";
const rect=z.object({x:z.number(),y:z.number(),w:z.number(),h:z.number()});
const track={startFrame:z.number().int().nonnegative(),endFrame:z.number().int().positive()};
const inks=["normal","cyan","blue","red","gold","yellow","purple","muted","pink","anxious"] as const;
const captionSchema=z.object({...track,text:z.string(),ink:z.enum(inks),motion:z.enum(["hold","bloom"]).optional(),bloomProfile:z.enum(["purpleA","purpleB","yellow"]).optional(),size:z.number().min(18).max(110).optional(),y:z.number().min(0).max(1280).optional()});
export const referenceEditSchema=z.object({
 videoFileName:z.string(),sourceAspect:z.number().positive(),durationInFrames:z.number().int().positive(),
 profile:z.literal("dense").default("dense"),layoutMode:z.enum(["reference","human"]).optional(),smoothHumanCrop:z.boolean().optional(),translationNotice:z.boolean().optional(),title:z.array(z.array(z.object({text:z.string().min(1),color:z.enum(["yellow","white","red"])})).min(1)).length(2),
 gameCrop:rect,faceCrop:rect,gameCrops:z.array(z.object({...track,rect})).default([]),faceCrops:z.array(z.object({...track,rect})).default([]),
 captions:z.array(captionSchema),overlayCaptions:z.array(captionSchema).optional(),
 effects:z.array(z.object({...track,kind:z.enum(["gloom","hearts","sparkles","comment"]),text:z.string().optional()})).default([]),
 audio:z.array(z.object({...track,file:z.string(),volume:z.number().min(0).max(1),duckWithCaptions:z.boolean().optional()})).default([]),sourceVolume:z.number().min(0).max(1).default(1)
});
type Props=z.infer<typeof referenceEditSchema>;
const rounded="'M PLUS Rounded 1c', "+FONT.sans;
const fonts={rounded,display:FONT.dela,hand:FONT.hand};
const box=(r:Rect):React.CSSProperties=>({position:"absolute",left:r.x,top:r.y,width:r.w,height:r.h,overflow:"hidden"});
const CropView:React.FC<{src:string;aspect:number;rect:Rect;dest:Rect;muted:boolean;volume:number;contain?:boolean}>=({src,aspect,rect,dest,muted,volume,contain})=>{
 if(contain)return <div style={{...box(dest),background:"#000"}}><OffthreadVideo src={src} muted={muted} volume={volume} style={{width:"100%",height:"100%",objectFit:"contain"}}/></div>;
 const g=cropGeometry(aspect,rect,dest);
 return <div style={box(dest)}><OffthreadVideo src={src} muted={muted} volume={volume} style={{position:"absolute",left:g.left,top:g.top,width:g.w,height:g.h,maxWidth:"none",objectFit:"fill"}}/></div>;
};
const HumanCropView:React.FC<{src:string;aspect:number;dest:Rect;track?:{startFrame:number;endFrame:number;rect:Rect}}>=({src,aspect,dest,track})=>{
 const frame=useCurrentFrame();
 const g=humanCropGeometry(aspect,dest,track,frame);
 return <div style={{...box(dest),background:"#000"}}><OffthreadVideo src={src} muted volume={0} style={{position:"absolute",left:g.left,top:g.top,width:g.w,height:g.h,maxWidth:"none",objectFit:"fill"}}/></div>;
};
const CaptionInk:React.FC<{text:string;ink:Ink;size:number;bloom?:ReturnType<typeof bloomState>;layer:number}>=({text,ink,size,bloom,layer})=>{
 const c=INKS[ink];const ratio=size/c.size;
 const common:React.CSSProperties={fontSize:size,fontWeight:c.font==="rounded"?900:400,fontFamily:fonts[c.font],whiteSpace:"pre",lineHeight:1.12,textAlign:"center",letterSpacing:-1};
 const lines=text.split("\n");
 const filterId="reference-bloom-"+layer;
 return <div style={{...common,position:"relative"}}>
  <div style={{opacity:bloom?.inkOpacity??1}}>
  {lines.map((line,i)=><div key={i} style={{position:"relative",display:"block"}}>
   <div aria-hidden style={{position:"absolute",inset:0,color:c.outer,WebkitTextStroke:(c.outerWidth*ratio)+"px "+c.outer,textShadow:c.shadow}}>{line}</div>
   <div aria-hidden style={{position:"absolute",inset:0,color:c.inner,WebkitTextStroke:(c.innerWidth*ratio)+"px "+c.inner}}>{line}</div>
   <div style={{position:"relative",color:ink==="purple"?"transparent":c.fill,...(ink==="purple"?{backgroundImage:PURPLE_GRADIENT,WebkitBackgroundClip:"text",backgroundClip:"text"}:{})}}>{line}</div>
  </div>)}
  </div>
  {bloom&&bloom.white>0&&<React.Fragment>
    <svg width="0" height="0" style={{position:"absolute"}}><defs><filter id={filterId} x="-60%" y="-120%" width="220%" height="340%" colorInterpolationFilters="sRGB"><feGaussianBlur stdDeviation={bloom.sigma}/><feComponentTransfer><feFuncA type="linear" slope={bloom.gain}/></feComponentTransfer></filter></defs></svg>
    {/* Compositing the halo and solid core as one group avoids squaring the measured white alpha. */}
    <div aria-hidden style={{position:"absolute",inset:0,opacity:bloom.prelude?1:bloom.white,color:"#fff"}}>
      <div style={{position:"absolute",inset:0,WebkitTextStroke:(26*ratio)+"px #fff",filter:"url(#"+filterId+")"}}>{lines.map((line,i)=><div key={i}>{line}</div>)}</div>
      {!bloom.prelude&&<div style={{position:"absolute",inset:0,WebkitTextStroke:(8*ratio)+"px #fff"}}>{lines.map((line,i)=><div key={i}>{line}</div>)}</div>}
    </div>
   </React.Fragment>}
 </div>;
};
const Header:React.FC<{p:Props}>=({p})=>{
 return <div style={{...box(GEOMETRY.dense.title)}}>
 {p.title.map((row,i)=>{
 const text=row.map(v=>v.text).join("");
 const size=headerSize(text);
 return <div key={i} style={{position:"absolute",top:HEADER.top+i*HEADER.rowHeight,left:p.layoutMode==="human"?0:i===0?18:0,width:720,height:HEADER.rowHeight,display:"flex",justifyContent:"center",alignItems:"center",whiteSpace:"pre",fontFamily:FONT.dela,fontWeight:400,fontSize:size,lineHeight:1.04,letterSpacing:-1.5}}>
 <div>{row.map((v,j)=><span key={j} style={{color:HEADER.colors[v.color]}}>{v.text}</span>)}</div>
 </div>;
 })}
 </div>;
};
const Gloom:React.FC=()=>(
 <svg viewBox="0 0 720 818" style={{position:"absolute",left:0,top:0,width:720,height:818,pointerEvents:"none"}}>
 <defs>
  <linearGradient id="reference-gloom-base" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="818">{GLOOM_BASE.map(([y,alpha])=><stop key={y} offset={y/818} stopColor="#00002e" stopOpacity={alpha}/>)}</linearGradient>
  <linearGradient id="reference-gloom-lines" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="818">{GLOOM_LINE_ENVELOPE.map(([y,alpha])=><stop key={y} offset={y/818} stopColor="#000010" stopOpacity={alpha}/>)}</linearGradient>
 </defs>
 <rect width="720" height="818" fill="url(#reference-gloom-base)"/>
 {GLOOM_LINES.map(([x,w,end,alpha])=><rect key={x} x={x} y="0" width={w} height={end} fill="url(#reference-gloom-lines)" opacity={alpha}/>)}
 </svg>
);
export const ReferenceEdit:React.FC<Props>=(p)=>{
 const f=useCurrentFrame();const g=GEOMETRY[p.profile];
 useFontsReady(["900 60px 'M PLUS Rounded 1c'","400 76px 'Dela Gothic One'","400 50px 'Yusei Magic'"],p.title.flat().map(t=>t.text).join("")+[...p.captions,...(p.overlayCaptions??[])].map(t=>t.text).join("")+p.effects.map(e=>e.text??"").join(""));
 validateTrack(p.captions,p.durationInFrames,"caption");validateTrack(p.overlayCaptions??[],p.durationInFrames,"overlay caption");validateTrack(p.gameCrops,p.durationInFrames,"game crop");validateTrack(p.faceCrops,p.durationInFrames,"face crop");
 for(const c of [p.gameCrop,p.faceCrop,...p.gameCrops.map(c=>c.rect),...p.faceCrops.map(c=>c.rect)])if(!validRect(c))throw Error("Invalid crop");
 for(const e of [...p.effects,...p.audio])if(e.endFrame<=e.startFrame||e.endFrame>p.durationInFrames)throw Error("Invalid effect/audio event");
 const src=staticFile(safeAsset(p.videoFileName));const cap=active(p.captions,f);const eff=p.effects.filter(e=>f>=e.startFrame&&f<e.endFrame);
 const overlay=active(p.overlayCaptions??[],f);
 const drawCaption=(c:NonNullable<typeof cap>,zIndex:number)=>{
 const profile:BloomProfile=c.bloomProfile??(c.ink==="yellow"||c.ink==="gold"?"yellow":"purpleA");
 const bloom=captionMotion(c.ink,c.motion)==="bloom"?bloomState(f-c.startFrame,profile):undefined;
 const size=captionSize(c.text,c.size??INKS[c.ink].size,p.layoutMode==="human"?560:650);
 return <div key={zIndex} style={{position:"absolute",left:p.layoutMode==="human"?65:20,width:p.layoutMode==="human"?590:680,top:c.y??g.captionY,transform:"translateY(-50%)",transformOrigin:"center",zIndex}}><CaptionInk text={c.text} ink={c.ink} size={size} bloom={bloom} layer={zIndex}/></div>;
 };
 return <AbsoluteFill style={{background:g.background,overflow:"hidden"}}><div style={{position:"absolute",width:720,height:1280,transform:"scale(1.5)",transformOrigin:"top left",overflow:"hidden"}}>
 <CropView src={src} aspect={p.sourceAspect} rect={active(p.gameCrops,f)?.rect??p.gameCrop} dest={g.game} muted={false} volume={p.sourceVolume} contain={p.layoutMode==="human"}/>
 {p.layoutMode==="human"&&p.smoothHumanCrop?<HumanCropView src={src} aspect={p.sourceAspect} dest={g.face} track={active(p.faceCrops,f)}/>:<CropView src={src} aspect={p.sourceAspect} rect={active(p.faceCrops,f)?.rect??p.faceCrop} dest={g.face} muted volume={0} contain={p.layoutMode==="human"&&!active(p.faceCrops,f)}/>}
 {eff.some(e=>e.kind==="gloom")&&<Gloom/>}
 <Header p={p}/>
 {p.translationNotice&&<div style={{position:"absolute",top:g.game.y+10,right:24,padding:"5px 12px",background:"#151515",color:"#fff",fontFamily:rounded,fontSize:22,zIndex:6}}>参考翻訳字幕</div>}
 {eff.map((e,i)=>{const n=f-e.startFrame;
  if(e.kind==="gloom")return null;
  if(e.kind==="comment")return <div key={i} style={{...box(COMMENT_BOX),boxSizing:"border-box",background:"#fff",border:"4px solid #000",boxShadow:"5px 6px 0 #000",display:"flex",alignItems:"center",gap:15,padding:"8px 11px",zIndex:5}}>
    <svg viewBox="0 0 80 80" width="80" height="80" style={{flexShrink:0}}><circle cx="40" cy="40" r="38" fill="#5c83ca" stroke="#181818" strokeWidth="2"/><circle cx="40" cy="32" r="16" fill="#fff"/><path d="M11 63 Q14 47 40 48 Q66 47 69 63 A38 38 0 0 1 11 63Z" fill="#fff"/></svg>
    <div style={{flex:1,fontFamily:rounded,fontWeight:900,fontSize:Math.min(45,captionSize(e.text??"",45)*.76),lineHeight:1.06,whiteSpace:"pre-wrap",color:"#000",WebkitTextStroke:"2px #fff",paintOrder:"stroke fill",filter:"drop-shadow(2px 0 0 #000) drop-shadow(-2px 0 0 #000) drop-shadow(0 2px 0 #000) drop-shadow(0 -2px 0 #000)"}}>{p.layoutMode==="human"?<> <span style={{display:"block",fontSize:16}}>編集コメント</span>{e.text??""}</>:e.text??""}</div>
  </div>;
  if(e.kind==="hearts")return <svg key={i} viewBox="0 0 720 1280" style={{position:"absolute",inset:0,width:720,height:1280,pointerEvents:"none",overflow:"hidden"}}>{heartMotion(n).map((h)=><g key={h.id} transform={"translate("+(h.x-h.w/2)+" "+(h.y-h.w*.44)+") scale("+(h.w/100)+")"}><path d="M50 91 C40 81 5 58 2 34 C-2 7 30 -2 50 22 C70 -2 102 7 98 34 C95 58 60 81 50 91Z" fill="#f63d87" stroke="#fff" strokeWidth="3" strokeLinejoin="round"/></g>)}</svg>;
  return <svg key={i} viewBox="0 0 720 1280" style={{position:"absolute",inset:0,width:720,height:1280,pointerEvents:"none"}}>{sparkleMotion(n).map((s)=><g key={s.id} transform={"translate("+s.x+" "+s.y+") scale("+(s.w*s.scale/100)+")"} opacity={s.opacity}><path d="M0 -50 Q6 -8 42 0 Q6 8 0 50 Q-6 8 -42 0 Q-6 -8 0 -50Z" fill="#fffbd9" stroke="#f8f2d1" strokeWidth="1" style={{filter:"drop-shadow(0 4px 5px #514f43)"}}/></g>)}</svg>;
 })}
 {cap&&drawCaption(cap,10)}
 {overlay&&drawCaption(overlay,11)}
 {p.audio.map((a,i)=><Sequence key={i} from={a.startFrame} durationInFrames={a.endFrame-a.startFrame} layout="none"><Audio src={staticFile(safeAsset(a.file))} volume={a.duckWithCaptions?(local)=>captionDuck(local+a.startFrame,[...p.captions,...(p.overlayCaptions??[])],a.volume):a.volume}/></Sequence>)}
 </div></AbsoluteFill>;
};
