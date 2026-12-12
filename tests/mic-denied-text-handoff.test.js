const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {stripTypeScriptTypes}=require('node:module');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const starter=read('web-spa/src/live/GuestLiveStarter.tsx');
const helper=read('web-spa/src/live/guestTextChallenge.ts');
const panel=read('web-spa/src/live/TextChatPanel.tsx');
const retrySource=read('web-spa/src/live/guestMicRetry.ts');
const retryApi={};
Object.assign(retryApi,{setTimeout,clearTimeout,AbortController,Error});
vm.runInNewContext(stripTypeScriptTypes(retrySource,{mode:'strip'}).replace(/^export /gm,'')+'\nthis.rules={canRetryGuestMicrophone,isGuestVoiceVerificationExpired,guestStartDeadline,guestStartRequest,prepareGuestRuntime}',retryApi);
const locales=['zh-TW','en','de','es','fr','id','ja','ko','pt-BR','th','vi'];

// Execute the real begin() body, not a reimplementation, with mocked browser I/O.
function trial(errorName,withFallback=true,afterToken=false,seconds=300,meteredVoice=false,responseMetered=false,options={}){
 const actions=[],events=[],messages=[];
 const fallback=withFallback?{href:'/friend/live?id=zoe&post=short01&quote=daily&chat=text',name:'Zoe'}:undefined;
 const start=starter.indexOf('async function begin(){');
 // Match the function's closing indentation, not the comment of the next effect.
 const end=starter.indexOf('\n }\n',start);
 assert.ok(start>=0&&end>start,'extract the complete begin function, before paid-entry effects and JSX');
 const beginSource=starter.slice(start,end+3);
 const body=stripTypeScriptTypes(beginSource,{mode:'strip'});
 let allowed=false;
 const microphone=errorName==='missing'?undefined:async()=>{
  actions.push(['prepare','mic-start']);
  if(options.mic)await options.mic;
  if(!afterToken&&!allowed&&errorName)throw new DOMException('microphone unavailable',errorName);
  actions.push(['prepare','mic-ready']);
  return {getTracks:()=>[{stop(){actions.push(['micStop'])}}]};
 };
 const ctx={
  DOMException,Error,Event,window:{dispatchEvent(){}},console:{warn(){}},
  navigator:{mediaDevices:microphone?{getUserMedia:microphone}:undefined},
  busy:{current:false},phase:'ready',verificationRequired:options.verificationRequired!==false,challenge:options.challenge??'unused-challenge',micUnavailable:false,role:'friend',friendMemory:false,learningFeedback:false,active:{current:true},
  wordGame:options.wordGame,
  ...retryApi.rules,
  paidStart:options.paid===true,paidSeconds:0,signinRequired:false,memberSignedIn:options.member===true,meteredVoice,meteredAdmin:false,teacherVisual:undefined,teacherAuxiliary:false,textFallback:fallback,
  document:{visibilityState:'visible'},
  requestPaidVoiceGrant:async scope=>{actions.push(['paidGrant','paid',scope]);return {token:'paid-proof',model:'gemini-3.8-live',seconds,meteredVoice:true,...(scope.wordGame?{wordGame:scope.wordGame}:{})}},
  ensureLive:async()=>{actions.push(['prepare','runtime-start']);if(options.runtime)await options.runtime;actions.push(['prepare','runtime-ready'])},invalidateGuestTrialConfig:()=>actions.push(['invalidate']),trackUsageEvent:(name)=>events.push(name),
  offerGuestChallengeToken:token=>actions.push(['offer',token]),
  navigate:(href,options)=>actions.push(['navigate',href,options]),
  setMicPermissionDenied:value=>actions.push(['micDenied',value]),
  setMicUnavailable:value=>{ctx.micUnavailable=value;actions.push(['micUnavailable',value])},
  setChallenge:value=>{ctx.challenge=value;actions.push(['challenge',value])},
  setPhase:value=>{ctx.phase=value;actions.push(['phase',value])},
  setMessage:value=>messages.push(value),setStartStage:value=>actions.push(['stage',value]),
  t:(key)=>key,fetch:async(url,request)=>{actions.push(['fetch',url,JSON.parse(request.body)]);if(url==='/api/auth/guest-ticket')return {ok:true,json:async()=>({ticket:'member-proof'})};if(afterToken)throw new DOMException('token failed','NotAllowedError');return {ok:true,status:200,headers:{get:()=> 'application/json'},json:async()=>({token:'token-one',model:'gemini-3.8-live',seconds,...(responseMetered?{meteredVoice:true}:{}),...(options.responseWordGame?{wordGame:options.responseWordGame}:{})})}},
  GUEST_TOKEN_ENDPOINT:'/guest/token',onGrant:async grant=>actions.push(['grant',grant]),
 };
 vm.runInNewContext(body+'\nthis.begin=begin',ctx);
 return {begin:ctx.begin,actions,events,messages,allowMicrophone(){allowed=true},cancel(){ctx.active.current=false},get phase(){return ctx.phase}};
}

test('mic failure keeps voice recovery visible and reuses the same verification when permissions change',async()=>{
 for(const [name,event] of [['NotAllowedError','guest_trial_mic_denied'],['NotFoundError','guest_trial_setup_failed'],['SecurityError','guest_trial_setup_failed'],['NotReadableError','guest_trial_setup_failed'],['AbortError','guest_trial_setup_failed'],['TrackStartError','guest_trial_setup_failed'],['missing','guest_trial_setup_failed']]){
  const h=trial(name);await h.begin();
  assert.equal(h.phase,'error',name);
  assert.equal(h.actions.filter(x=>x[0]==='fetch'||x[0]==='paidGrant').length,0,name);
  assert.equal(h.events.filter(x=>x===event).length,1,name);
  assert.equal(h.actions.filter(x=>x[0]==='offer'||x[0]==='navigate').length,0,name);
  assert.ok(h.actions.some(x=>x[0]==='micUnavailable'&&x[1]),name);
  if(name!=='missing'){
   h.allowMicrophone();await h.begin();
   assert.equal(h.actions.filter(x=>x[0]==='grant').length,1,name);
   assert.equal(h.actions.filter(x=>x[0]==='offer'||x[0]==='navigate').length,0,name);
  }
 }
});

test('without fallback mic error remains; unrelated network/token failures do not redirect',async()=>{
 for(const name of ['NotAllowedError','NotFoundError','missing']){
  const h=trial(name,false);await h.begin();
  assert.equal(h.phase,'error');
  if(name!=='NotAllowedError')assert.ok(h.messages.includes('guestTrial.micNotFound'),name);
 }
 for(const [name,tokenRequested] of [['AbortError',false],['NotAllowedError',true]]){
  const h=trial(name,true,tokenRequested);await h.begin();
  assert.equal(h.actions.filter(x=>x[0]==='offer'||x[0]==='navigate').length,0,name);
  assert.ok(h.events.includes(tokenRequested?'guest_trial_token_failed':'guest_trial_setup_failed'));
 }
});

function challengeHarness(){
 const hooks=[],effects=[],events=[],scripts=new Map(),timers=new Map();
 let cursor=0,tick=0,now=10000;
 const same=(a,b)=>a?.length===b?.length&&a.every((x,i)=>Object.is(x,b[i]));
 function useState(value){const i=cursor++;if(!hooks[i])hooks[i]={value:typeof value==='function'?value():value};return[hooks[i].value,next=>{hooks[i].value=typeof next==='function'?next(hooks[i].value):next}]}
 function useRef(value){const i=cursor++;return (hooks[i]??={value:{current:value}}).value}
 function useCallback(fn,deps){const i=cursor++;if(!hooks[i]||!same(hooks[i].deps,deps))hooks[i]={value:fn,deps};return hooks[i].value}
 function useEffect(fn,deps){const i=cursor++,h=hooks[i]??={};if(!same(h.deps,deps)){h.deps=deps;h.next=fn}hooks[i]=h}
 function flush(){for(const h of hooks)if(h.next){h.cleanup?.();h.cleanup=h.next();h.next=null}}
 const document={getElementById:id=>scripts.get(id)||null,createElement:()=>({listeners:new Map(),addEventListener(name,fn){this.listeners.set(name,fn)},removeEventListener(name,fn){if(this.listeners.get(name)===fn)this.listeners.delete(name)},remove(){scripts.delete(this.id)}}),head:{appendChild(script){scripts.set(script.id,script);events.push('load-script')}}};
 const ctx={useState,useRef,useCallback,useEffect,window:{turnstile:undefined},document,Date:{now:()=>now},
  setTimeout(fn){const id=++tick;timers.set(id,fn);return id},clearTimeout(id){timers.delete(id)}};
 const source=stripTypeScriptTypes(helper,{mode:'strip'}).replace(/^import .*;\s*$/gm,'').replace(/^export /gm,'');
 vm.runInNewContext(source+'\nthis.api={useGuestTextChallenge,offerGuestChallengeToken,hasGuestChallengeHandoff,takeMicFallbackNotice,takeUsedGuestHandoff,clearGuestChallengeHandoff}',ctx);
 function render(){cursor=0;const result=ctx.api.useGuestTextChallenge(true,'ready','sitekey');if(result.requested)result.host.current={};flush();return result}
 return {ctx,render,events,timers,scripts,advance(ms){now+=ms}};
}

test('single-use 240-second in-memory token bypasses Turnstile once; next send returns to original on-demand path',async()=>{
 const h=challengeHarness(),api=h.ctx.api;
 let hook=h.render();
 api.offerGuestChallengeToken('fresh-handoff');
 assert.equal(api.hasGuestChallengeHandoff(),true);
 assert.equal(api.takeMicFallbackNotice(),true);assert.equal(api.takeMicFallbackNotice(),false);
 assert.equal(await hook.waitForChallenge(),'fresh-handoff');
 assert.equal(api.takeUsedGuestHandoff(),true);
 assert.equal(api.takeUsedGuestHandoff(),false);
 assert.equal(h.events.length,0);assert.equal(h.scripts.size,0);
 assert.equal(api.hasGuestChallengeHandoff(),false);
 const second=hook.waitForChallenge();hook=h.render();
 assert.deepEqual(h.events,['load-script']);
 api.clearGuestChallengeHandoff();
 h.ctx.window.turnstile={render:(_host,opt)=>{h.callback=opt.callback;return 'id-1'},execute(){},remove(){}};
 h.scripts.get('crew-guest-turnstile').listeners.get('load')();
 h.callback('second-token');assert.equal(await second,'second-token');
 assert.equal(api.takeUsedGuestHandoff(),false);
});

test('expired or revoked token is never reused; handoff never writes to browser storage',()=>{
 const h=challengeHarness(),api=h.ctx.api;
 api.offerGuestChallengeToken('will-expire');h.advance(240001);
 assert.equal(api.hasGuestChallengeHandoff(),false);
 h.render();void h.render().waitForChallenge();h.render();assert.deepEqual(h.events,['load-script']);
 api.offerGuestChallengeToken('to-revoke');api.clearGuestChallengeHandoff();
 assert.equal(api.hasGuestChallengeHandoff(),false);
 assert.doesNotMatch(helper,/\blocalStorage\b|\bsessionStorage\b|\bconsole\./);
 assert.doesNotMatch(starter,/sessionStorage\.setItem|localStorage\.setItem/);
});

test('a rejected transferred token automatically requests a fresh challenge once, using unchanged Worker start contract',async()=>{
 const source=panel.slice(panel.indexOf('async function startGuestText():Promise<string>{'),panel.indexOf('\n async function sendMessage(text:string)'));
 const code=stripTypeScriptTypes(source,{mode:'strip'});
 const requests=[],phases=[];let calls=0;
 const ctx={
  t:key=>key,hasGuestChallengeHandoff:()=>calls===0,waitForChallenge:async()=>{calls++;return calls===1?'handoff':'new-human-token'},
  takeUsedGuestHandoff:()=>calls===1,setGuestStatus:()=>{},setGuestPhase:p=>phases.push(p),
  textAuthTicket:async()=>undefined,setDailyLimit:()=>{},
  fetch:async(_url,options)=>{const body=JSON.parse(options.body);requests.push(body);return {ok:body.challengeToken==='new-human-token',status:body.challengeToken==='new-human-token'?200:403,json:async()=>body.challengeToken==='new-human-token'?{sessionToken:'s',expiresAt:Date.now()+60000,remaining:10}:{code:'VERIFY_FAILED'}}},
  GUEST_TEXT_ENDPOINT:'/api/guest/text',sessionStorage:{setItem(){}} ,mounted:{current:true},setGuestToken:()=>{},setRemaining:()=>{},backendFailureCount:{current:0},phaseRef:{current:'ready'},
  classifyGuestTextFailure:err=>({reverify:err.message==='VERIFY_FAILED',kind:err.message==='VERIFY_FAILED'?'verification':'backend'}),
  guestTextWorkerError:code=>Error(code),markGuestTextStartError:err=>err,
 };
 vm.runInNewContext(code+'\nthis.run=startGuestText',ctx);
 assert.equal(await ctx.run(),'s');assert.equal(calls,2);
 assert.deepEqual(requests.map(x=>x.challengeToken),['handoff','new-human-token']);
 assert.ok(requests.every(x=>x.action==='start'));
 assert.ok(phases.includes('ready'));
 assert.match(panel,/const challengeToken=await waitForChallenge\(\)/);
 assert.match(panel,/body:JSON\.stringify\(\{action:"start",challengeToken,\.\.\.\(authTicket\?\{authTicket\}:\{\}\)\}\)/);
 assert.ok(requests.every(x=>!Object.hasOwn(x,"authTicket")));
 assert.match(panel,/acquire:startGuestText/);
 assert.match(panel,/handedOff&&failure\.reverify&&mounted\.current/);
});

test('one-shot accessible message and all 11 localized strings remain within build limits',()=>{
 assert.match(panel,/useState\(takeMicFallbackNotice\)/);
 assert.match(panel,/micFallbackNotice&&<small role="status">\{t\("guestText\.micFallbackNotice",\{name:speaker\}\)\}<\/small>/);
 assert.ok(Buffer.byteLength(panel)<26000);
 assert.ok(Buffer.byteLength(starter)<26000);
 for(const loc of locales){
  const common=JSON.parse(read(`web-spa/src/i18n/locales/${loc}/common.json`)).guestTrial;
  const voice=JSON.parse(read(`web-spa/src/i18n/locales/${loc}/voice.json`)).guestText;
  for(const key of ['micTextTitle','micTextDesc','micTextFallback','micNotFound','retryMic','micSitePermission'])assert.ok(typeof common[key]==='string'&&common[key].trim(),loc+':'+key);
  assert.ok(typeof voice.micFallbackNotice==='string'&&voice.micFallbackNotice.trim());
  assert.match(common.micTextFallback,/\{\{name\}\}/);assert.match(voice.micFallbackNotice,/\{\{name\}\}/);
 }
});

test('guest startup begins microphone request before runtime and before token POST',async()=>{
 const h=trial(null);await h.begin();
 assert.deepEqual(h.actions.filter(x=>x[0]==='stage').map(x=>x[1]),['microphone','runtime','token','session']);
 assert.ok(starter.indexOf('guestStartDeadline(navigator.mediaDevices.getUserMedia({audio:true})')<starter.indexOf('await guestStartDeadline(ensureLive()'));
});
test('startup deadlines reject stuck requests and clean up a microphone resolving late',async()=>{
 let resolveMic,stops=0;
 const pending=new Promise(resolve=>{resolveMic=resolve});
 const wait=retryApi.rules.guestStartDeadline(pending,5,'microphone',stream=>stream.getTracks().forEach(track=>track.stop()));
 await assert.rejects(wait,{name:'MicrophoneTimeoutError'});
 resolveMic({getTracks:()=>[{stop(){stops++}}]});
 await Promise.resolve();
 assert.equal(stops,1);
 let aborted=false;
 await assert.rejects(retryApi.rules.guestStartDeadline(new Promise(()=>{}),5,'token',undefined,()=>{aborted=true}),{name:'GuestStartTimeoutError'});
 assert.equal(aborted,true);
});

test('recovered voice grant accepts remaining seconds and refreshes quota without weakening validation',async()=>{
 for(const seconds of [1,288,300]){
  const h=trial(null,true,false,seconds);await h.begin();
  assert.equal(h.actions.filter(x=>x[0]==='grant').length,1);
  assert.equal(h.actions.find(x=>x[0]==='grant')[1].seconds,seconds);
  assert.equal(h.actions.filter(x=>x[0]==='invalidate').length,1);
 }
 for(const seconds of [0,-1,301,12.5,'300']){
  const h=trial(null,true,false,seconds);await h.begin();
  assert.equal(h.actions.filter(x=>x[0]==='grant').length,0);
  assert.equal(h.phase,'error');
 }
});

test('voice verification bounds stalled scripts, exposes a retry without refetching config and catches widget exceptions',()=>{
 assert.match(starter,/timeout=window\.setTimeout\(\(\)=>\{if\(!turnstile\(\)\)script\?\.remove\(\);fail\("guest_verification_timeout"\)\},40_000\)/);
 assert.match(starter,/try\{widget\.current=api\.render/);
 assert.match(starter,/\}\)\}catch\{fail\("guest_verification_render_error"\)\}/);
 assert.ok(starter.indexOf('script.addEventListener("load",render)')<starter.indexOf('document.head.appendChild(script)'));
 assert.match(starter,/cancelled=true;clearWait\(\)/);
 assert.match(starter,/if\(phase==="ready"\)\{setChallenge\(""\);setVerificationFailed\(false\);setVerificationAttempt\(count=>count\+1\);return\}/);
 assert.match(starter,/\[siteKey,phase,verificationAttempt,paidStart\]/);
 const disabled=starter.match(/disabled=\{(!paidStart&&verificationRequired&&!challenge)\} onClick=\{\(\)=>\{autoStart\?\.\(\);void begin\(\)\}\}/);
 assert.ok(disabled,'explicit start must require verification unless server-authorized paid access is active');
 const isDisabled=new Function('paidStart','verificationRequired','challenge','return '+disabled[1]);
 assert.equal(isDisabled(false,true,''),true,'unverified free start stays disabled');
 assert.equal(isDisabled(false,true,'verified'),false);
 assert.equal(isDisabled(true,true,''),false,'authorized paid start needs no free verification token');
 assert.equal(isDisabled(false,false,''),false,'operator-disabled verification permits explicit free start');
});

// A seconds-mode entry must never consume a legacy direct grant during a staggered deployment.
test('metered voice startup accepts a seconds grant and rejects a legacy response',async()=>{
 const valid=trial(null,true,false,80,true,true);await valid.begin();
 assert.equal(valid.actions.filter(x=>x[0]==='grant').length,1);
 assert.equal(valid.actions.find(x=>x[0]==='grant')[1].seconds,80);
 assert.equal(valid.actions.filter(x=>x[0]==='invalidate').length,1);
 const legacy=trial(null,true,false,80,true,false);await legacy.begin();
 assert.equal(legacy.actions.filter(x=>x[0]==='grant').length,0);
 assert.equal(legacy.phase,'error');
});


function deferredStartup(){
 let resolve,reject;
 const promise=new Promise((yes,no)=>{resolve=yes;reject=no});
 return {promise,resolve,reject};
}
const startupTick=()=>new Promise(resolve=>setImmediate(resolve));
const startupRequests=h=>h.actions.filter(x=>x[0]==='fetch'||x[0]==='paidGrant');

test('guest, member and paid startups overlap preparation but issue no credential until both finish',async()=>{
 for(const mode of ['guest','member','paid'])for(const first of ['mic','runtime']){
  const mic=deferredStartup(),runtime=deferredStartup();
  const h=trial(null,true,false,80,true,true,{mic:mic.promise,runtime:runtime.promise,member:mode==='member',paid:mode==='paid'});
  const started=h.begin();await startupTick();
  assert.deepEqual(h.actions.filter(x=>x[0]==='prepare').map(x=>x[1]),['mic-start','runtime-start'],mode);
  assert.equal(startupRequests(h).length,0,mode);
  (first==='mic'?mic:runtime).resolve();await startupTick();
  assert.equal(startupRequests(h).length,0,mode+': '+first+' alone must not authorize a call');
  (first==='mic'?runtime:mic).resolve();await started;
  const requests=startupRequests(h);
  assert.deepEqual(requests.map(x=>x[1]),mode==='paid'?['paid']:mode==='member'?['/api/auth/guest-ticket','/guest/token']:['/guest/token']);
  if(mode!=='paid')assert.equal(requests.at(-1)[2].challengeToken,'unused-challenge');
  if(mode==='member')assert.equal(requests.at(-1)[2].authTicket,'member-proof');
  assert.equal(h.actions.filter(x=>x[0]==='grant').length,1,mode);
  assert.equal(h.actions.filter(x=>x[0]==='micStop').length,1,mode);
 }
});

test('microphone denial, runtime failure and cancellation never issue a credential',async()=>{
 for(const mode of ['guest','member','paid'])for(const failure of ['mic','runtime','cancel']){
  const mic=deferredStartup(),runtime=deferredStartup();
  const h=trial(null,true,false,80,true,true,{mic:mic.promise,runtime:runtime.promise,member:mode==='member',paid:mode==='paid'});
  const started=h.begin();await startupTick();
  if(failure==='mic'){
   runtime.resolve();await startupTick();
   mic.reject(new DOMException('denied','NotAllowedError'));
  }else if(failure==='runtime'){
   runtime.reject(new Error('runtime failed'));await startupTick();
   mic.resolve();
  }else{
   h.cancel();mic.resolve();runtime.resolve();
  }
  await started;
  assert.equal(startupRequests(h).length,0,mode+': '+failure);
  assert.equal(h.actions.filter(x=>x[0]==='grant').length,0);
  assert.equal(h.actions.filter(x=>x[0]==='micStop').length,failure==='mic'?0:1);
  if(failure==='mic')assert.ok(h.events.includes('guest_trial_mic_denied'));
  if(failure==='runtime')assert.ok(h.events.includes('guest_trial_setup_failed'));
 }
});


test('word-game startup retains verification, metered scope and paid authorization',async()=>{
 for(const wordGame of ['twenty-questions','mystery']){
  const otherGame=wordGame==='mystery'?'twenty-questions':'mystery';
  for(const member of [false,true]){
   const missing=trial(null,true,false,80,true,true,{wordGame,member,challenge:''});
   await missing.begin();
   assert.equal(startupRequests(missing).length,0,'unverified game must not request a credential');
   assert.equal(missing.actions.filter(x=>x[0]==='grant').length,0);
   const allowed=trial(null,true,false,80,true,true,{wordGame,member,responseWordGame:wordGame});
   await allowed.begin();
   const requests=startupRequests(allowed);
   assert.deepEqual(requests.map(x=>x[1]),member?['/api/auth/guest-ticket','/guest/token']:['/guest/token']);
   assert.equal(requests.at(-1)[2].challengeToken,'unused-challenge');
   assert.equal(requests.at(-1)[2].meteredVoice,true);
   assert.equal(requests.at(-1)[2].role,'friend');
   assert.equal(requests.at(-1)[2].wordGame,wordGame);
   if(member)assert.equal(requests.at(-1)[2].authTicket,'member-proof');
   assert.equal(allowed.actions.find(x=>x[0]==='grant')[1].wordGame,wordGame);
   for(const [responseMetered,responseWordGame] of [[true,undefined],[true,otherGame],[false,wordGame]]){
    const rejected=trial(null,true,false,80,true,responseMetered,{wordGame,member,responseWordGame});
    await rejected.begin();
    assert.equal(rejected.phase,'error');
    assert.equal(rejected.actions.filter(x=>x[0]==='grant').length,0,'wrong or legacy scope must never start a game');
    assert.ok(rejected.events.includes('guest_trial_token_failed'));
   }
  }
  const paid=trial(null,true,false,80,true,true,{wordGame,paid:true,challenge:''});
  await paid.begin();
  const requests=startupRequests(paid);
  assert.deepEqual(requests.map(x=>x[1]),['paid']);
  assert.equal(requests[0][2].role,'friend');
  assert.equal(requests[0][2].wordGame,wordGame);
  assert.equal(requests[0][2].auxiliary,false);
  assert.equal(requests[0][2].friendMemory,false);
  assert.equal(requests[0][2].learningFeedback,false);
  assert.equal(paid.actions.find(x=>x[0]==='grant')[1].wordGame,wordGame);
 }
});

test("free voice without verification still requires microphone/runtime and member proof where applicable",async()=>{
 for(const member of [false,true]){
  const h=trial(null,true,false,80,true,true,{member,challenge:"",verificationRequired:false});await h.begin();
  const requests=h.actions.filter(x=>x[0]==="fetch");
  assert.equal(requests.length,member?2:1);
  assert.equal(Object.hasOwn(requests.at(-1)[2],"challengeToken"),false);
  assert.equal(Object.hasOwn(requests.at(-1)[2],"authTicket"),member);
  assert.equal(h.actions.filter(x=>x[0]==="grant").length,1);
  assert.ok(h.actions.findIndex(x=>x[0]==="micStop")<h.actions.findIndex(x=>x[0]==="fetch"));
 }
 const denied=trial("NotAllowedError",true,false,80,true,true,{challenge:"",verificationRequired:false});await denied.begin();
 assert.equal(denied.actions.filter(x=>x[0]==="fetch").length,0);
 denied.allowMicrophone();await denied.begin();assert.equal(denied.actions.filter(x=>x[0]==="grant").length,1);
});
