import assert from "node:assert/strict";
import {GEOMETRY,HEADER,captionSize,bloomAlpha,bloomBlur,captionMotion,heartMotion,sparkleMotion,active,cropGeometry,safeAsset,validateTrack,validRect} from "../src/design/reference/model.ts";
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

assert.equal(captionMotion("normal"),"hold");assert.equal(captionMotion("red"),"hold");assert.equal(captionMotion("purple"),"bloom");assert.equal(captionMotion("purple","hold"),"hold");assert.ok(bloomAlpha(0)>.9);assert.equal(bloomAlpha(9),0);assert.equal(bloomBlur(9),0);assert.ok(bloomAlpha(4)>bloomAlpha(6));assert.deepEqual(heartMotion(2),heartMotion(3));assert.ok(Math.abs(heartMotion(2)[4].y-heartMotion(0)[4].y+61.1)<.001);assert.ok(heartMotion(8).every(h=>h.y>=-75&&h.y<1355));assert.notDeepEqual(sparkleMotion(0),sparkleMotion(8));
