type TileStats={r:number;g:number;b:number;edge:number};

const GRID_COLUMNS=8,GRID_ROWS=6,MIN_OCCLUDED_CELLS=7;
function collectTiles(data:Uint8ClampedArray,width:number,height:number):TileStats[]{
 const luma=new Float32Array(width*height);
 for(let i=0,p=0;i<data.length;i+=4,p++)luma[p]=.299*data[i]+.587*data[i+1]+.114*data[i+2];
 const tiles:TileStats[]=[];
 for(let row=0;row<GRID_ROWS;row++)for(let col=0;col<GRID_COLUMNS;col++){
  const x0=Math.floor(col*width/GRID_COLUMNS),x1=Math.floor((col+1)*width/GRID_COLUMNS),y0=Math.floor(row*height/GRID_ROWS),y1=Math.floor((row+1)*height/GRID_ROWS);
  let r=0,g=0,b=0,edge=0,count=0,edges=0;
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
   const p=y*width+x,i=p*4;r+=data[i];g+=data[i+1];b+=data[i+2];count++;
   if(x>x0){edge+=Math.abs(luma[p]-luma[p-1]);edges++}
   if(y>y0){edge+=Math.abs(luma[p]-luma[p-width]);edges++}
  }
  const size=Math.max(1,count);tiles.push({r:r/size,g:g/size,b:b/size,edge:edge/Math.max(1,edges)});
 }
 return tiles;
}
function largestTileCluster(mask:boolean[]):number{
 const seen=new Uint8Array(mask.length);let largest=0;
 for(let start=0;start<mask.length;start++){
  if(!mask[start]||seen[start])continue;
  const queue=[start];seen[start]=1;let size=0;
  for(let i=0;i<queue.length;i++){
   const cell=queue[i];size++;
   const row=Math.floor(cell/GRID_COLUMNS),col=cell%GRID_COLUMNS;
   for(const next of [col>0?cell-1:-1,col<GRID_COLUMNS-1?cell+1:-1,row>0?cell-GRID_COLUMNS:-1,row<GRID_ROWS-1?cell+GRID_COLUMNS:-1]){
    if(next>=0&&mask[next]&&!seen[next]){seen[next]=1;queue.push(next)}
   }
  }
  largest=Math.max(largest,size);
 }
 return largest;
}
export function createCameraOcclusionDetector(){
 let baseline:TileStats[]|null=null;
 return{
  sample(data:Uint8ClampedArray,width:number,height:number){
   const current=collectTiles(data,width,height);
   if(!baseline){baseline=current;return false}
   const mask=current.map((tile,index)=>{
    const prior=baseline![index],colorShift=Math.max(Math.abs(tile.r-prior.r),Math.abs(tile.g-prior.g),Math.abs(tile.b-prior.b))>=8;
    const softened=tile.edge<=6||(prior.edge>=10&&tile.edge<=prior.edge*.62);
    return colorShift&&softened;
   });
   const blocked=largestTileCluster(mask)>=MIN_OCCLUDED_CELLS;
   if(!blocked)baseline=current.map((tile,index)=>{
    const prior=baseline![index],weight=.08;
    return{r:prior.r+(tile.r-prior.r)*weight,g:prior.g+(tile.g-prior.g)*weight,b:prior.b+(tile.b-prior.b)*weight,edge:prior.edge+(tile.edge-prior.edge)*weight};
   });
   return blocked;
  },
  reset(){baseline=null}
 };
}
export function createOcclusionGestureTracker(){
 let candidateAt:number|null=null,clearAt:number|null=null,startedAt:number|null=null;
 return{
  update(occluded:boolean,now:number){
   if(occluded){
    clearAt=null;
    if(startedAt===null){candidateAt??=now;if(now-candidateAt>=220){startedAt=candidateAt;return{type:"start" as const}}}
    return null;
   }
   candidateAt=null;
   if(startedAt===null){clearAt=null;return null}
   clearAt??=now;
   if(now-clearAt<180)return null;
   const durationMs=clearAt-startedAt;startedAt=null;clearAt=null;
   return{type:"end" as const,durationMs};
  },
  get isActive(){return startedAt!==null}
 };
}
// Compare local contrast after removing a global exposure shift.
function differentPage(a:TileStats[],b:TileStats[]){
 const delta=a.map((tile,i)=>tile.g-b[i].g);
 const shift=[...delta].sort((x,y)=>x-y)[Math.floor(delta.length/2)];
 return a.filter((tile,i)=>Math.abs(delta[i]-shift)>=10||Math.abs(tile.edge-b[i].edge)>=5).length>=4;
}
export function createCameraSceneStabilizer(stableMs=3000){
 let baseline:TileStats[]|null=null,candidate:TileStats[]|null=null,since=0;
 let skipNext=false,lastClear:TileStats[]|null=null;
 return{
  sample(data:Uint8ClampedArray,width:number,height:number,now:number){
   const current=collectTiles(data,width,height);
   // Ignore letterbox boundaries and frames with almost no readable detail.
   const detail=current.filter((tile,i)=>i%8>0&&i%8<7&&i>=8&&i<40&&tile.edge>=3);
   if(detail.length<3){candidate=null;return false}
   lastClear=current;
   if(baseline&&!differentPage(current,baseline)){candidate=null;skipNext=false;return false}
   if(!candidate||differentPage(current,candidate)){candidate=current;since=now;return false}
   if(now-since<stableMs)return false;
   baseline=current;candidate=null;
   if(skipNext){skipNext=false;return false}
   return true;
  },
  get changing(){return candidate!==null},
  pause(){candidate=null},
  acknowledge(){candidate=null;baseline=lastClear;skipNext=!baseline},
  reset(){lastClear=null;baseline=null;candidate=null;skipNext=false}
 };
}
export function cameraGestureForDuration(durationMs:number):"speak"|"ambiguous"|null{
 if(durationMs<650)return null;
 if(durationMs<=1550)return"speak";
 if(durationMs<2650)return"ambiguous";
 return null;
}
