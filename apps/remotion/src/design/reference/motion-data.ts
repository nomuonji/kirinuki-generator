// Motion observations of the decoded, 720x1280, 30fps reference.
// Values describe overlay geometry, not embedded media or proprietary assets.
export type BloomProfile="purpleA"|"purpleB"|"yellow";
export const BLOOM_SAMPLES={
 purpleA:[.943,.953,.969,.980,.988,.992,.992,.992,.992,.937,.843,.722,.599,.471,.348,.227,.098,0],
 purpleB:[.969,.972,.973,.976,.98,.988,.988,.992,.976,.898,.776,.659,.533,.412,.291,.169,.082,0],
 yellow:[.989,.99,.989,.989,.989,.99,.989,.988,.988,.973,.87,.762,.652,.537,.409,.298,.172,.035,.011,.004,0]
} as const;
// Gaussian fit on the upper line during f259..267 (restricted static background).
// The fit is an apparent spatial blur, not knowledge of the original plugin setting.
export const BLOOM_SIGMA=[34,30,26,23,20,18,14,12,12,10,10,4,2,2,1,1,1,0] as const;
export const bloomAlpha=(frame:number,profile:BloomProfile="purpleA")=>{
 const values=BLOOM_SAMPLES[profile];return values[Math.max(0,Math.min(values.length-1,Math.floor(frame)))];
};
export const bloomBlur=(frame:number)=>BLOOM_SIGMA[Math.max(0,Math.min(BLOOM_SIGMA.length-1,Math.floor(frame)))];
export const BLOOM_GAIN=[1.249,1.216,1.186,1.169,1.141,1.128,1.087,1.072,1.075] as const;
export const bloomState=(frame:number,profile:BloomProfile="purpleA")=>{
 const n=Math.max(0,Math.floor(frame));
 return {white:bloomAlpha(n,profile),sigma:bloomBlur(n),gain:n<9?BLOOM_GAIN[n]:1,prelude:n<9,inkOpacity:n<9?0:1};
};
// Actual held sample changes, f2564..2593 (one shot, no invented modulo wrap).
export const HEART_TICKS=[0,2,4,7,9,12,14,17,19,22,24,27,29] as const;
type HeartPoint=readonly [number,number] | null;
type HeartTrack={id:string;w:number;points:readonly HeartPoint[]};
// Full visible component centers are direct observations, rounded to 0.1px.
// At clipped/occluded endpoints centers are inferred by neighboring displacement.
// New lower-edge entries are separate tracks, not a recycled top-edge particle.
export const HEART_TRACKS:readonly HeartTrack[]=[
 {id:"a",w:110,points:[[72.1,84.9],[76.8,23.7],null,null,null,null,null,null,null,null,null,null,null]},
 {id:"b",w:110,points:[[592.9,22.7],[598.2,-38.6],null,null,null,null,null,null,null,null,null,null,null]},
 {id:"c",w:72,points:[[647.9,348.1],[642.5,286.7],[638.9,225.4],[638.9,164.1],[639.7,102.8],[646,41.5],[650,-19.8],null,null,null,null,null,null]},
 {id:"d",w:96,points:[[667.3,464.4],[667.1,403.1],[663.5,341.6],[658,280.3],[652.5,220.5],[647,157.8],[644,96.5],[644.6,35.2],[647.5,-26.1],null,null,null,null]},
 {id:"e",w:71,points:[[155.8,701.9],[150.2,640.1],[144.1,578.8],[138.9,517.4],[135.3,455.8],[135.2,394.7],[138.4,333.4],[143.5,272.1],[151,212.5],[157,149.5],[163,88.2],[158.5,26.9],null]},
 {id:"f",w:110,points:[[535.4,718.7],[540.4,657.2],[546.7,596.2],[552.4,534.6],[556.3,473.3],[557.4,412],[555,350.6],[550.2,289.2],[543.9,228.1],[539,166.8],[542.5,105.5],[538.5,44.2],[535.8,-17.1]]},
 {id:"g",w:115,points:[[564.8,772.5],[569.3,711.4],[570.6,650.7],[567.5,590.1],[559.7,529.2],[550,467.6],[541.6,406.1],[536.2,344.7],[535.2,283.6],[537.5,223.7],[548,161],[568.8,99.7],[565.4,38.4]]},
 {id:"h",w:96,points:[[141.3,946.1],[140.5,884.8],[142.8,823.6],[147.9,762.1],[154.2,700.8],[159.6,639.3],[163.4,578.1],[164.1,516.8],[161.8,455.5],[156.7,394.1],[150.3,332.7],[144.7,271.2],[141.8,213.4]]},
 {id:"i",w:57,points:[[541.8,1042.4],[535.9,981.3],[529.9,920.1],[525.6,858.6],[523.8,797.4],[525.5,736],[530,674.7],[536,613.2],[542,552],[546.2,490.7],[547.6,429.3],[546.3,367.9],[542.1,306.6]]},
 {id:"j",w:112,points:[null,null,null,[605,1300],[610.2,1238.8],[615.2,1177.5],[617.3,1116.1],[616.1,1054.8],[612.3,993.6],[606.6,931.9],[600.4,870.8],[595.7,809.7],[593.4,748.2]]},
 {id:"k",w:110,points:[null,null,null,null,[97,1307],[92.5,1249.9],[88.7,1188.6],[82.8,1127.1],[76.8,1065.9],[72,1004.4],[69.4,943.2],[70.2,881.9],[73.8,820.3]]},
 {id:"l",w:95,points:[null,null,null,null,null,null,null,null,[645,1040],[640.6,978.3],[635.8,916.4],[630.3,855.4],null]},
 {id:"m",w:72,points:[null,null,null,null,null,null,null,null,null,[662,1268],[659.4,1206.7],[654.2,1145.5],[647.8,1083.9]]},
 {id:"n",w:94,points:[null,null,null,null,null,null,null,null,null,null,[661,1317],[664.3,1261.6],[666.9,1200.3]]}
];
export const heartMotion=(frame:number)=>{
 const n=Math.floor(frame);if(n<0||n>=30)return [];
 let tick=HEART_TICKS.findIndex(t=>t>n);tick=tick<0?HEART_TICKS.length-1:tick-1;
 return HEART_TRACKS.flatMap(h=>{const p=h.points[tick];return p?[{id:h.id,x:p[0],y:p[1],w:h.w}]:[];});
};
// Fixed anchors plus per-frame diameter fits from the four-point star color mask.
// Header tracks are high confidence; lower tracks are affected by moving source pixels.
// Zero denotes no reliable visible star. Fits are 4px quantized, no periodic sine.
export const STAR_TRACKS=[
 [50,73,[80,80,80,88,88,84,84,84,68,68,40,40,40,12,12,0,0,0,0,0,0,0,0,0]],
 [184,70,[0,0,0,0,0,0,0,0,8,8,32,32,32,68,68,72,72,72,72,72,68,68,68,40]],
 [414,230,[0,0,0,0,0,0,0,0,0,0,8,8,8,44,44,76,80,76,92,92,92,92,92,72]],
 [620,670,[60,60,60,36,40,16,16,8,0,0,0,0,0,0,0,20,16,20,60,60,84,92,80,96]],
 [692,850,[8,12,16,36,36,44,52,44,56,60,60,60,60,48,44,32,28,32,12,8,0,0,0,0]],
 [136,945,[80,72,76,108,108,120,120,120,116,108,96,92,92,68,68,8,8,8,0,0,0,0,0,0]],
 [80,1045,[92,108,108,68,68,44,44,44,0,0,0,0,0,0,0,0,0,0,16,12,44,44,44,100]],
 [137,1130,[60,68,68,72,72,56,56,68,60,60,40,40,40,16,16,0,0,0,0,0,0,0,0,0]],
 [353,1151,[88,88,88,76,68,52,52,40,0,12,0,0,0,0,0,0,0,0,0,0,12,12,12,64]],
 [405,1143,[0,0,0,36,44,68,68,68,116,116,136,136,136,136,136,124,124,124,92,92,52,52,52,20]],
 [620,1000,[120,116,116,112,112,88,92,88,44,48,0,0,0,0,0,0,0,0,0,0,0,0,0,68]],
 [630,955,[64,64,64,20,20,0,0,0,0,0,0,0,0,36,36,72,72,72,116,116,144,144,144,148]],
 [615,1120,[12,12,12,0,0,0,0,0,0,0,28,32,32,60,60,80,84,80,100,92,112,104,104,96]],
 [666,1179,[20,20,20,24,28,56,56,56,44,40,64,64,64,48,48,36,36,36,8,8,0,0,0,0]],
 [690,1180,[12,12,12,44,44,72,72,72,92,92,112,112,112,116,116,92,92,92,60,60,36,36,36,8]],
 [266,1220,[0,0,0,0,0,16,16,16,108,88,116,100,108,128,128,128,128,128,128,128,68,68,68,20]]
] as const;
export const sparkleMotion=(frame:number)=>{
 const n=Math.floor(frame);if(n<0||n>=24)return [];
 return STAR_TRACKS.flatMap(([x,y,widths],id)=>widths[n]>0?[{id,x,y,w:widths[n],scale:1,opacity:1}]:[]);
};

// Gloom f1378 -> f1379: alpha of 38 nonuniform stripes derived from before/after
// R/G transmission along the static upper panel. End heights are fitted to the
// first sustained return to the unstriped baseline (10px sampling).
export const GLOOM_BASE=[[0,.76],[250,.56],[300,.532],[350,.486],[400,.441],[450,.39],[500,.337],[550,.298],[600,.246],[650,.193],[700,.149],[750,.104],[818,0]] as const;
export const GLOOM_LINE_ENVELOPE=[[0,1],[250,1],[300,.945],[350,.862],[400,.788],[450,.706],[500,.62],[550,.609],[600,.43],[650,.33],[700,.154],[818,0]] as const;
export const GLOOM_LINES=[
 [4,3,430,.875],[17,9,420,.779],[41,4,630,.927],[52,9,570,.825],[74,3,610,.95],[91,5,480,.924],[112,7,670,.838],[123,12,390,.832],[139,9,690,.755],[157,3,720,.893],[175,9,460,.821],[199,6,600,.805],[214,9,640,.793],[233,9,680,.851],[258,4,700,.891],[269,6,620,.854],[282,11,660,.778],[307,4,600,.853],[322,9,500,.79],[346,3,530,.95],[364,9,480,.809],[386,6,660,.875],[408,6,760,.944],[420,11,590,.899],[438,11,690,.85],[462,3,520,.927],[480,11,420,.851],[508,4,620,.92],[521,3,570,.894],[533,11,630,.818],[553,6,530,.859],[576,6,520,.901],[598,3,660,.936],[614,11,680,.775],[633,11,580,.781],[653,3,540,.95],[671,11,680,.786],[698,11,460,.78]
] as const;
