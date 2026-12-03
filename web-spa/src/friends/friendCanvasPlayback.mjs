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
