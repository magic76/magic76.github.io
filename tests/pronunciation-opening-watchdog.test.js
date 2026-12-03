const test=require("node:test");
const assert=require("node:assert/strict");
const {Session}=require("../crew-live.js");

// Deterministic, no real sockets, microphones, speech or external API calls.
function fakeClock(){
 let now=0,seq=0;const timers=new Map();
 const setTimeout=(fn,delay)=>{const id=++seq;timers.set(id,{at:now+Math.max(0,delay),fn});return id;};
 const clearTimeout=id=>timers.delete(id);
 const advance=ms=>{
  const until=now+ms;
  for(;;){
   const entries=[...timers.entries()].filter(([,t])=>t.at<=until).sort((a,b)=>a[1].at-b[1].at||a[0]-b[0]);
   if(!entries.length)break;
   const [id,t]=entries[0];timers.delete(id);now=t.at;t.fn();
  }
  now=until;
 };
 return {now:()=>now,setTimeout,clearTimeout,advance,pending:()=>timers.size};
}
function harness({requiresQuote=true}={}){
 const clock=fakeClock(),sent=[],progress=[],spoken=[],turns=[];
 const socket={readyState:1,send:v=>sent.push(JSON.parse(v))};
 const session=new Session({
  fastReadingOpening:true,protectOpening:true,openingRequiresQuote:requiresQuote,
  requireOpeningAudio:true,openingPrompt:"Teacher, please invite me to read.",
  onOpeningProgress:v=>progress.push({at:clock.now(),v}),
  onSpeaking:v=>spoken.push(v),onTurnComplete:v=>turns.push(v),
  deps:{now:clock.now,setTimeout:clock.setTimeout,clearTimeout:clock.clearTimeout}
 });
 const attempt={id:1,socket,toolNames:requiresQuote?["show_reading_passage"]:[],nextPassagePending:false,openingProtected:false};
 session.running=true;session.ready=true;session.activeAttempt=attempt;
 session.attemptSeq=1;session.ws=socket;
 session._protectOpening(attempt);
 session._sendOpening(attempt);
 return {session,attempt,clock,sent,progress,spoken,turns};
}
function quoteArrived(h){
 h.session.openingQuoteAccepted=true;
 h.session._fastOpeningArticleReady(h.attempt);
}
test("reading quote at 2s shows preparing state; silent speech retries once by 12s, without restarting the deadline",()=>{
 const h=harness();
 h.clock.advance(2000);quoteArrived(h);
 assert.equal(h.progress.at(-1).v,"voice-preparing");
 h.clock.advance(8000);
 assert.equal(h.progress.at(-1).v,"slow");
 h.clock.advance(2000);
 assert.equal(h.sent.length,2);
 assert.match(h.sent.at(-1).clientContent.turns[0].parts[0].text,/already visible/);
 h.clock.advance(13000);
 assert.equal(h.attempt.openingProtected,false);
 assert.equal(h.progress.at(-1).v,"audio-timeout");
 assert.equal(h.sent.length,2);
});
test("no passage at 15s visibly reports a retry; absolute 25s cutoff always releases",()=>{
 const h=harness();
 h.clock.advance(15000);
 assert.equal(h.progress.at(-1).v,"article-slow");
 assert.equal(h.sent.length,2);
 h.clock.advance(10000);
 assert.equal(h.progress.at(-1).v,"article-timeout");
 assert.equal(h.attempt.openingProtected,false);
 assert.equal(h.attempt.fastOpeningUnblocked,true);
 assert.equal(h.session._awaitsOpeningArticle(),false);
 assert.equal(h.clock.pending(),0);
 assert.equal(h.turns.length,0);
});
test("real first audio cancels retries and never reports a false opening timeout",()=>{
 const h=harness();
 h.clock.advance(1000);quoteArrived(h);
 h.clock.advance(3000);
 h.session._markValidOutput(h.attempt,true);
 assert.equal(h.progress.at(-1).v,"spoken");
 h.clock.advance(21000);
 assert.equal(h.sent.length,1);
 assert.equal(h.attempt.openingProtected,false);
 assert.equal(h.progress.some(x=>x.v==="article-timeout"||x.v==="audio-timeout"),false);
});
test("manual retries and a late quote cannot extend the 25s bound",()=>{
 const h=harness();
 h.clock.advance(8000);
 assert.equal(h.progress.at(-1).v,"slow");
 assert.equal(h.session.retryFastReadingOpening(),true);
 assert.equal(h.session.retryFastReadingOpening(),false);
 h.clock.advance(7000);
 assert.equal(h.sent.length,3); // original, manual and one automatic retry
 quoteArrived(h);
 h.clock.advance(10000);
 assert.equal(h.attempt.openingProtected,false);
 assert.equal(h.clock.now(),25000);
 assert.equal(h.clock.pending(),0);
});
test("skip opening enables immediate reading without inventing audio evidence or a score",()=>{
 const h=harness();
 h.clock.advance(8000);quoteArrived(h);
 assert.equal(h.session.skipFastReadingOpening(),true);
 assert.equal(h.attempt.openingProtected,false);
 assert.equal(h.session.openingDecision,"skipped");
 h.clock.advance(50000);
 assert.equal(h.sent.length,1);
 assert.equal(h.turns.length,0);
 assert.equal(h.session.getTranscript().length,0);
});
test("supplied text skips the quote stage and still limits teacher audio opening to 25s",()=>{
 const h=harness({requiresQuote:false});
 assert.equal(h.progress.at(-1).v,"voice-preparing");
 h.clock.advance(10000);
 assert.equal(h.sent.length,2);
 h.clock.advance(15000);
 assert.equal(h.progress.at(-1).v,"audio-timeout");
});
