import assert from "node:assert/strict";
import {bloomAlpha,bloomBlur,bloomState,heartMotion,sparkleMotion,HEART_TICKS,HEART_TRACKS,STAR_TRACKS,GLOOM_BASE,GLOOM_LINES,GLOOM_LINE_ENVELOPE} from "../src/design/reference/motion-data.ts";
import {GEOMETRY,HEADER,captionSize,captionMotion,COMMENT_BOX,active,cropGeometry,humanCropGeometry,captionDuck,safeAsset,validateTrack,validRect} from "../src/design/reference/model.ts";
const full={x:0,y:0,w:1,h:1};
assert.deepEqual(cropGeometry(16/9,full,{x:0,y:243,w:720,h:405}),{w:720,h:405,left:0,top:0});
for(const profile of ["dense"] as const){
 const dest=GEOMETRY[profile].face;
 const rect={x:.65,y:.5,w:.35,h:.5};
 const g=cropGeometry(16/9,rect,dest);
 assert.ok(Math.abs(g.w/g.h-16/9)<1e-8);
 assert.ok(rect.w*g.w>=dest.w-1e-8&&rect.h*g.h>=dest.h-1e-8);
 assert.ok(Math.abs(g.left+(rect.x+rect.w/2)*g.w-dest.w/2)<1e-8);
 assert.ok(Math.abs(g.top+(rect.y+rect.h/2)*g.h-dest.h/2)<1e-8);
}
const track=[{startFrame:0,endFrame:10},{startFrame:11,endFrame:20}];
assert.equal(active(track,9),track[0]);assert.equal(active(track,10),undefined);assert.equal(active(track,11),track[1]);
validateTrack(track,20,"test");
assert.throws(()=>validateTrack([{startFrame:0,endFrame:10},{startFrame:9,endFrame:11}],20,"test"));
assert.throws(()=>validateTrack([{startFrame:0,endFrame:21}],20,"test"));
assert.equal(validRect({x:.9,y:0,w:.2,h:1}),false);
assert.throws(()=>cropGeometry(0,full,GEOMETRY.dense.game),/Invalid source crop/);
for(const path of ["../private.mp4","/etc/secret","https://example.com/video.mp4","media//file.mp4"])assert.throws(()=>safeAsset(path));
assert.equal(safeAsset("media/素材.mp4"),"media/素材.mp4");
console.log("Reference geometry and timeline regression tests passed");

assert.deepEqual(Object.keys(GEOMETRY),["dense"]);assert.equal(GEOMETRY.dense.game.y,243);assert.equal(GEOMETRY.dense.face.y,818);assert.equal(HEADER.rowHeight,90);assert.equal(captionSize("お願いぺこらも\n気をつけるから",60),60);assert.ok(captionSize("あ".repeat(20),60)<40);

assert.equal(captionMotion("normal"),"hold");assert.equal(captionMotion("red"),"hold");assert.equal(captionMotion("purple"),"bloom");
assert.equal(bloomState(8).inkOpacity,0);assert.equal(bloomState(9).inkOpacity,1);assert.equal(bloomAlpha(9),.937);assert.equal(bloomAlpha(14),.348);assert.equal(bloomAlpha(17),0);assert.equal(bloomAlpha(17,"yellow"),.035);assert.equal(bloomBlur(0),34);
assert.deepEqual(HEART_TICKS,[0,2,4,7,9,12,14,17,19,22,24,27,29]);assert.ok(HEART_TRACKS.every(h=>h.points.length===HEART_TICKS.length));
assert.deepEqual(heartMotion(4),heartMotion(6));assert.notDeepEqual(heartMotion(6),heartMotion(7));assert.equal(heartMotion(2).find(h=>h.id==="e")?.y,640.1);assert.equal(heartMotion(19).find(h=>h.id==="k")?.y,1065.9);assert.equal(heartMotion(30).length,0);
assert.ok(STAR_TRACKS.every(s=>s[2].length===24));assert.equal(sparkleMotion(0).find(s=>s.id===0)?.w,80);assert.equal(sparkleMotion(13).find(s=>s.id===2)?.w,44);assert.equal(sparkleMotion(24).length,0);assert.equal(COMMENT_BOX.y,198);

assert.equal(GLOOM_LINES.length,38);assert.equal(GLOOM_BASE[1][1],.56);assert.equal(GLOOM_BASE.at(-1)?.[1],0);assert.ok(GLOOM_LINES.every(([x,w,end,a])=>x>=0&&x+w<=720&&end<=818&&a>0&&a<=1));assert.equal(GLOOM_LINE_ENVELOPE[3][1],.862);assert.notEqual(GLOOM_LINES[0][2],GLOOM_LINES[2][2]);

const dest=GEOMETRY.dense.face;
const stable={startFrame:12,endFrame:72,rect:{x:.28,y:.2,w:.43,h:.49}};
const base=humanCropGeometry(16/9,dest,undefined,12);
assert.deepEqual(humanCropGeometry(16/9,dest,stable,12),base);
assert.deepEqual(humanCropGeometry(16/9,dest,stable,71),base);
assert.deepEqual(humanCropGeometry(16/9,dest,{...stable,endFrame:28},20),base);
const peak=humanCropGeometry(16/9,dest,stable,35);
assert.ok(peak.w>base.w);
for(let f=13;f<24;f++) {
 const a=humanCropGeometry(16/9,dest,stable,f-1),b=humanCropGeometry(16/9,dest,stable,f);
 assert.ok(b.w>=a.w&&Math.abs(b.w/b.h-16/9)<1e-8);
 assert.ok(b.w-a.w<(peak.w-base.w)*.2);
}
const speech=[{startFrame:20,endFrame:40}];
assert.equal(captionDuck(0,speech,.1),.1);
assert.ok(Math.abs(captionDuck(25,speech,.1)-.028)<1e-8);
assert.ok(captionDuck(17,speech,.1)>.028&&captionDuck(17,speech,.1)<.1);
assert.equal(captionDuck(49,speech,.1),.1);
console.log("Stable crop easing and speech-proxy audio duck regression passed");
