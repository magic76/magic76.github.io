// A valid command plays synchronously through its first frame. Canceling
// discards the queue and leaves the most recently applied scene in place.
export function createCanvasPlayback(show) {
 let timer;
 function cancel() {
  clearTimeout(timer);
  timer=undefined;
 }
 function play(frames) {
  cancel();
  let index=0;
  function advance() {
   const frame=frames[index++];
   show(frame);
   if(index<frames.length)timer=setTimeout(advance,frame.duration);
  }
  advance();
 }
 return {play,cancel};
}

// Bound image feedback to the current learner request, not the lifetime of the call.
// A job is immutable and becomes invalid on a newer command, cancellation or reset.
export function canvasReviewKey(scene) {
 return JSON.stringify([scene.background,scene.camera??null,scene.nodes.map(({motion,...node})=>node)]);
}

export function createCanvasReview() {
 let pending=null,rounds=0,lastSent="";
 return {
  queue(before,after,settleAt) {
   const key=canvasReviewKey(after);
   if(!after.nodes.length||rounds>=2||key===lastSent){pending=null;return;}
   if(key===canvasReviewKey(before)){
    if(pending?.key!==key)pending=null;
    return;
   }
   pending={key,settleAt,round:rounds+1};
  },
  completeTurn(){return pending;},
  isCurrent(job){return pending===job;},
  finish(job,sent){
   if(pending!==job)return false;
   pending=null;
   rounds+=1;
   if(sent)lastSent=job.key;
   else rounds=2;
   return true;
  },
  cancel(){pending=null;rounds=0;lastSent="";}
 };
}
