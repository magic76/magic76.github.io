const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");

const root=path.resolve(__dirname,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");
const sandbox={};sandbox.window=sandbox;vm.runInNewContext(read("web-spa/public/games/crew-play-engine.js"),sandbox);
const api=sandbox.CrewPlayEngine;

test("Connect Four uses gravity, alternates turns and detects a vertical win",()=>{
 let s=api.connect4New();
 assert.equal(s.cells.length,42);
 assert.equal(api.connect4Drop(s,-1,"player"),null);
 assert.equal(api.connect4Drop(s,0,"computer"),null);
 for(let n=0;n<3;n++){
  s=api.connect4Drop(s,0,"player");
  s=api.connect4Drop(s,6,"computer");
 }
 s=api.connect4Drop(s,0,"player");
 assert.equal(s.winner,"player");
 assert.equal(s.winningLine.length,4);
 assert.equal(s.cells[35],"player");
 assert.equal(api.connect4Drop(s,1,"computer"),null);
});

test("Connect Four AI chooses immediate victory before center bias and blocks a threat",()=>{
 const start=api.connect4New();
 const winning={...start,cells:start.cells.slice(),turn:"computer"};
 for(let y=5;y>=3;y--)winning.cells[y*7+1]="computer";
 assert.equal(api.connect4AI(winning),1);
 const blocking={...start,cells:start.cells.slice(),turn:"computer"};
 for(let y=5;y>=3;y--)blocking.cells[y*7+4]="player";
 assert.equal(api.connect4AI(blocking),4);
});

test("Reversi opens with four legal moves and flips only captured discs",()=>{
 let s=api.reversiNew();
 assert.equal(s.cells.length,64);
 assert.equal(api.reversiCount(s.cells).black,2);
 assert.equal(api.reversiCount(s.cells).white,2);
 assert.equal(api.reversiMoves(s,"black").length,4);
 assert.equal(api.reversiPlace(s,0,0,"black"),null);
 const m=api.reversiMoves(s,"black")[0];
 s=api.reversiPlace(s,m.x,m.y,"black");
 assert.equal(s.flipped.length,1);
 assert.equal(api.reversiCount(s.cells).black,4);
 assert.equal(api.reversiCount(s.cells).white,1);
 assert.equal(s.turn,"white");
 const ai=api.reversiAI(s);
 assert.ok(ai);
 assert.ok(api.reversiMoves(s,"white").some(x=>x.x===ai.x&&x.y===ai.y));
});

test("Crew Play is navigable, keeps old Gomoku and does not require voice to play",()=>{
 const app=read("web-spa/src/App.tsx"),home=read("web-spa/src/pages/HomePage.tsx");
 const game=read("web-spa/src/games/CrewPlayGamePage.tsx");
 assert.match(app,/path="\/games" /);
 assert.match(app,/path="\/games\/:gameId" /);
 assert.match(app,/path="\/games\/friend-gomoku" /);
 assert.match(home,/to="\/games"/);
 assert.match(read("web-spa/src/pages/homeShortcuts.ts"),/id:"games"[^\n]*to:"\/games"/);
 assert.match(read("web-spa/src/pages/MobileHomePage.tsx"),/import \{HOME_SHORTCUTS as APPS,type HomeShortcut\} from "\.\/homeShortcuts"/);
 assert.match(read("web-spa/src/pages/MobileHomePage.tsx"),/APPS.map\(app=><Link to=\{app.to\} key=\{app.id\}/);
 assert.match(read("web-spa/src/components/CrewFeatureMenuPanel.tsx"),/id:"games",to:"\/games"/);
 assert.match(read("web-spa/src/pages/ChatSectionPage.tsx"),/to:"\/games\?mode=friend"/);
 const adventure=read("web-spa/src/pages/AdventurePage.tsx");
 const gameHub=read("web-spa/src/games/CrewPlayHubPage.tsx");
 assert.match(adventure,/CrewPlayHubPage as default/);
 assert.match(gameHub,/to="\/games\/nonsense"/);
 assert.match(gameHub,/to="\/games\/crazy-court"/);
 assert.match(read("web-spa/src/pages/ExploreSectionPage.tsx"),/kind!=="story"&&kind!=="games"/,"Explore must not render a standalone games card");
 assert.doesNotMatch(game,/useLiveSession|GameVoiceDock|CrewWordGames/);
 assert.match(game,/CrewBoardGames/);
});

test("Guessing and mystery games provide locally verified yes-no clues",()=>{
 const puzzles=read("web-spa/src/games/playPuzzles.ts");
 const word=read("web-spa/src/games/CrewWordGames.tsx");
 assert.match(puzzles,/twentyItems:TwentyItem\[\]/);
 assert.match(puzzles,/mysteryCases:MysteryCase\[\]/);
 assert.match(word,/item\.traits\.includes\(id\)/);
 assert.match(word,/correctGuess\(item,guess\)/);
 assert.match(word,/caseFile\.solution/);
});

test("Connect Four and Reversi apply local computer moves without speech",()=>{
 const board=read("web-spa/src/games/CrewBoardGames.tsx");
 assert.match(board,/setConnect\(next\);animateConnectDrop\(next\)/);
 assert.match(board,/const finishConnectDrop=useCallback\(\(id:number\)=>\{/);
 assert.match(board,/const animateConnectDrop=useCallback\(\(next:CrewConnect4State\)=>\{/);
 assert.match(board,/\},\[finishConnectDrop\]\);/);
 assert.match(board,/\},\[connect,kind,api,connectDrop,animateConnectDrop\]\);/);
 assert.match(board,/applyReversiMove\(reversi,next\)/);
 assert.match(board,/if\(roundEpochRef\.current!==epoch\)return/);
 assert.match(board,/roundEpochRef\.current\+=1/);
 assert.match(board,/playerMoveLockRef\.current/);
 assert.doesNotMatch(board,/speechGateRef|speechPending|onBoardMove|narrateMove/);
});

test("Mystery generates a new, validated case from the existing Gemini Key with a safe fallback",()=>{
 const generator=read("web-spa/src/games/generateMystery.ts");
 const word=read("web-spa/src/games/CrewWordGames.tsx");
 assert.match(generator,/geminiKey\(\)/);
 assert.match(generator,/await ensureCore\(\)/);
 assert.match(generator,/window\.CrewAI\.call\(prompt/);
 assert.match(generator,/strictModels:true/);
 assert.match(generator,/validateGeneratedMystery\(parsed\)/);
 assert.match(generator,/clues\.length<5\|\|data\.clues\.length>8/);
 assert.match(generator,/typeof row\.answer!=="boolean"/);
 assert.match(generator,/seen\.has\(fingerprint\)/);
 assert.match(word,/mysterySource==="generated"/);
 assert.match(word,/Gemini 原創謎題/);
});

test("20 Questions is Gemini-generated, records voice actions, and preserves the screen attempt budget",()=>{
 const generation=read("web-spa/src/games/generateTwentyItem.ts");
 const adjudicator=read("web-spa/src/games/judgeTwentySpeech.ts");
 const word=read("web-spa/src/games/CrewWordGames.tsx");
 const puzzle=read("web-spa/src/games/playPuzzles.ts");
 assert.match(generation,/generateTwentyItem/);
 assert.match(generation,/await ensureCore\(\)/);
 assert.match(generation,/window\.CrewAI\.call\(prompt/);
 assert.match(generation,/validateTwentyItem\(candidate\)/);
 assert.match(generation,/rememberGeneratedTwentyItem/);
 assert.match(puzzle,/facts\?:\{question:Bilingual;answer:boolean\}\[\]/);
 assert.match(read("web-spa/src/games/wordGameTools.mjs"),/record_twenty_action/);
 assert.match(adjudicator,/heard\.includes\(submitted\)/);
 assert.doesNotMatch(adjudicator,/CrewAI\.call|ensureCore|geminiKey/);
 assert.match(word,/useImperativeHandle\(mysteryHandlerRef,\(\)=>applyMysteryAction\)/);
 assert.doesNotMatch(word,/judgeMysterySpeech\(|voiceQueueRef|voiceTurns/);
 assert.match(word,/const record=useCallback/);
 assert.match(word,/applyGuess\(action\.text,source==="voice",false\)/);
 assert.match(word,/if\(questionMode\|\|!mountedRef\.current\|\|resultRef\.current\|\|askedRef\.current\.length>=limit\)/);
 assert.match(word,/if\(!record\(/);
 assert.match(word,/askedRef\.current=next;setAsked\(next\)/);
 assert.match(word,/const correct=correctGuess\(item,guess\)/);
 assert.match(word,/count>=limit/);
 assert.match(word,/item\.traits\.includes\(id\)/);
 assert.match(word,/caseFile\.solution/);
});

test("Retired 20 Questions cannot mount Live controls; retained clue and layout contracts stay intact",()=>{
 const page=read("web-spa/src/games/CrewPlayGamePage.tsx");
 const app=read("web-spa/src/App.tsx");
 const word=read("web-spa/src/games/CrewWordGames.tsx");
 const css=read("web-spa/src/games/crewPlay.css");
 assert.equal((page.match(/<LiveControls live=\{live\}/g)||[]).length,0,"Retired word games must not mount Live controls");
 assert.doesNotMatch(page,/useLiveSession|GameVoiceDock|CrewWordGames/);
 assert.ok(app.includes('<Route path="/games/twenty-questions" element={<Navigate to="/games" replace/>}/>'));
 assert.match(word,/crew-play-question-disclosure/);
 assert.match(word,/crew-play-history-older/);
 assert.match(word,/asked\.slice\(-3\)/);
 assert.match(word,/asked\.slice\(0,-3\)/);
 assert.match(css,/bottom:calc\(var\(--nav-h,68px\) \+ env\(safe-area-inset-bottom\) \+ 8px\)/);
 assert.match(css,/\.crew-play-voice-dock-shell\{position:fixed;z-index:42/);
 assert.match(css,/\.crew-play-session--word\{padding-bottom:160px\}/);
 assert.match(css,/\.crew-play-question-disclosure>summary/);
 assert.match(css,/\.crew-play-voice-presence-reply/);
});

test("The remaining four local games never need a Gemini key or voice session",()=>{
 for(const name of ["CrewPlayGamePage","FriendGomokuPage","NumberGamePage","MiniGameFrame"]){
  assert.doesNotMatch(read("web-spa/src/games/"+name+".tsx"),/useLiveSession|GameVoiceDock|GameVoicePicker|geminiKey|GuestDiscussionStarter/);
 }
});

test("Word game P0 keeps a Live transport across rounds and announces authoritative new facts",()=>{
 const word=read("web-spa/src/games/CrewWordGames.tsx");
 const myst=read("web-spa/src/games/judgeMysterySpeech.ts");
 assert.doesNotMatch(myst,/CrewAI|geminiKey|fetch\(/);
 assert.match(word,/applyTwentyAction/);
 assert.match(word,/answer:action\.answer,remaining,ended:remaining===0/);
 assert.match(myst,/caseFile\.clues\.find/);
});
test("Word game P1 styles use Live states and provide reduced-motion alternatives",()=>{
 const word=read("web-spa/src/games/CrewWordGames.tsx");
 const css=read("web-spa/src/games/crewPlay.css");
 assert.match(word,/crew-play-count-value/);
 assert.match(word,/crew-play-mystery-flip/);
 assert.match(word,/crew-play-celebration/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(css,/crew-play-mystery-flip-inner/);
 assert.match(css,/crew-play-confetti/);
});

test("Local board games reject old rounds and duplicate player moves",()=>{
 const board=read("web-spa/src/games/CrewBoardGames.tsx");
 assert.match(board,/roundEpochRef\.current!==epoch/);
 assert.match(board,/playerMoveLockRef\.current/);
 const gomoku=read("web-spa/src/games/FriendGomokuPage.tsx");
 assert.match(gomoku,/epochRef/);
 assert.match(gomoku,/clearTimeout/);
});

test("Board games no longer wait for audio playback",()=>{
 for(const name of ["CrewBoardGames","FriendGomokuPage","CrewPlayGamePage"]){
  assert.doesNotMatch(read("web-spa/src/games/"+name+".tsx"),/useLiveSession|speechPending|onTurnComplete|GameVoiceDock|BOARD_VOICE_TIMEOUT/);
 }
});

test("Word-game generation rotates genres, stores recent 50 puzzle fingerprints and retries near duplicates",()=>{
 const mystery=read("web-spa/src/games/generateMystery.ts");
 const twenty=read("web-spa/src/games/generateTwentyItem.ts");
 const diversity=read("web-spa/src/games/puzzleDiversity.ts");
 assert.match(mystery,/nextPuzzleTheme\("mystery",attempt\)/);
 assert.match(twenty,/nextPuzzleTheme\("twenty",attempt\)/);
 assert.match(mystery,/for\(let attempt=0;attempt<3;attempt\+\+\)/);
 assert.match(twenty,/for\(let attempt=0;attempt<3;attempt\+\+\)/);
 assert.match(mystery,/isNearDuplicate\("mystery",candidate\)/);
 assert.match(twenty,/isNearDuplicate\("twenty",newAnswer\)/);
 assert.match(mystery,/rememberGeneratedMystery/);
 assert.match(twenty,/rememberGeneratedTwentyItem/);
 assert.match(diversity,/MAX_HISTORY=50/);
 assert.match(diversity,/localStorage/);
});

test("Canceled async puzzle generations are excluded from played history",()=>{
 const mystery=read("web-spa/src/games/generateMystery.ts");
 const twenty=read("web-spa/src/games/generateTwentyItem.ts");
 assert.match(mystery,/pendingDiversity\.set\(result,/);
 assert.match(twenty,/pendingDiversity\.set\(item,/);
});

test("Mystery completes on a verified solution and keeps Play another accessible on disconnect",()=>{
 const judge=read("web-spa/src/games/judgeMysterySpeech.ts");
 const word=read("web-spa/src/games/CrewWordGames.tsx");
 assert.match(judge,/kind:"solved"/);
 assert.match(read("web-spa/src/games/wordGameTools.mjs"),/ALL essential causal steps/);
 assert.match(judge,/heard!==submitted/);
 assert.match(judge,/row.round!==round/);
 assert.match(word,/if\(action.kind==="solved"\)/);
 assert.match(word,/finish\("won"\)/);
 assert.match(word,/answer:"solved",ended:true,solution:caseFile\.solution\.en/);
 assert.match(word,/onFinished\?\.\(\)/);
 assert.match(word,/!questionMode&&!ended\?questionOptions/);
});

test("Retired mystery and guessing games cannot mount through their old routes",()=>{
 const app=read("web-spa/src/App.tsx");
 for(const id of ["mystery","twenty-questions"])assert.match(app,new RegExp('path="/games/'+id+'"'));
 assert.doesNotMatch(read("web-spa/src/games/CrewPlayGamePage.tsx"),/CrewWordGames|generateMystery|generateTwentyItem/);
});

test("game discovery distinguishes required Live voice from optional companion voice",()=>{
 const navigation=read("web-spa/src/pages/crewNavigation.ts");
 const hub=read("web-spa/src/games/CrewPlayHubPage.tsx");
 const setFor=name=>JSON.parse(navigation.match(new RegExp(name+':ReadonlySet<string>=new Set\\((\\[[^\\]]+\\])\\)'))[1]);
 assert.deepEqual(setFor("aiRequiredGameIds").sort(),["crazy-court","nonsense"]);
 assert.deepEqual(setFor("companionGameIds").sort(),["1a2b","connect4","friend-gomoku","gomoku","reversi"]);
 assert.match(hub,/if\(mode\)return required===\(mode==="voice"\)/);
 assert.match(hub,/hidden=\{!matchesCategory\(game.id\)\}/);
 assert.match(hub,/recentId&&matchesCategory\(recentId\)/);
 assert.match(hub,/gameRequiresAI\(id\)/);
 assert.doesNotMatch(hub,/id:"(?:twenty-questions|mystery|number-bomb|memory|taboo)"/);
 const app=read("web-spa/src/App.tsx");
 for(const id of ["twenty-questions","mystery","number-bomb","memory","taboo"])assert.ok(app.includes(`<Route path="/games/${id}" element={<Navigate to="/games" replace/>}/>`));
});


test("game catalog deep links select the proper section while the original all-games index remains reachable",async()=>{
 const {stripTypeScriptTypes}=require("node:module");
 const code=stripTypeScriptTypes(read("web-spa/src/pages/crewNavigation.ts"),{mode:"strip"});
 const nav=await import("data:text/javascript;base64,"+Buffer.from(code).toString("base64"));
 const {gameCatalogMode,gameRequiresAI,sectionForRoute,aiRequiredGameIds,companionGameIds}=nav;
 assert.equal(gameCatalogMode(""),null);
 assert.equal(gameCatalogMode("?mode=unknown"),null);
 assert.equal(gameCatalogMode("?mode=voice"),"voice");
 assert.equal(gameCatalogMode("?mode=friend"),"friend");
 assert.equal(sectionForRoute("/games"),"adventure");
 assert.equal(sectionForRoute("/games","?mode=voice"),"adventure");
 assert.equal(sectionForRoute("/games","?mode=friend"),"adventure");
 for(const id of aiRequiredGameIds){
  assert.equal(gameRequiresAI(id),true,id);
  assert.equal(sectionForRoute("/games/"+id),"adventure",id);
  assert.equal(sectionForRoute("/games/"+id,"?mode=friend"),"adventure",id);
  assert.equal(companionGameIds.has(id),false,id);
 }
 for(const id of companionGameIds){
  assert.equal(gameRequiresAI(id),false,id);
  assert.equal(sectionForRoute("/games/"+id),"adventure",id);
  assert.equal(sectionForRoute("/games/"+id,"?mode=voice"),"adventure",id);
 }
});

test("game discovery and every game card have localized copy in all UI locales",()=>{
 const locales=JSON.parse(read("config/ui-locales.json")).locales;
 const hub=read("web-spa/src/games/CrewPlayHubPage.tsx");
 assert.doesNotMatch(hub,/\bzh\?|extraLabels/);
 const english=JSON.parse(read("web-spa/src/i18n/locales/en/home.json")).playHub;
 for(const {code} of locales){
  const catalog=JSON.parse(read("web-spa/src/i18n/locales/"+code+"/home.json")).playHub;
  for(const key of Object.keys(english.discovery))assert.ok(catalog.discovery[key]?.trim(),code+"/"+key);
  assert.match(catalog.discovery.count,/\{\{count\}\}/);
  for(const id of ["nonsense","crazy-court"]){
   assert.ok(catalog.games[id].title.trim(),code+"/"+id);
   assert.ok(catalog.games[id].desc.trim(),code+"/"+id);
   if(code!=="en")assert.notEqual(catalog.games[id].desc,english.games[id].desc,code+"/"+id);
  }
 }
});


test("20 Questions single Live action validates real input, known facts, guesses and rounds",async()=>{
 // TypeScript 7's native CLI does not expose transpileModule; use Node 22 as in shorts-social.test.js.
 const {stripTypeScriptTypes}=require("node:module");
 const moduleUrl=source=>"data:text/javascript;charset=utf-8,"+encodeURIComponent(stripTypeScriptTypes(source,{mode:"strip"}));
 const puzzlesUrl=moduleUrl(read("web-spa/src/games/playPuzzles.ts"));
 const {twentyItems}=await import(puzzlesUrl);
 const judge=read("web-spa/src/games/judgeTwentySpeech.ts").replace('from "./playPuzzles"','from '+JSON.stringify(puzzlesUrl));
 const {validateTwentyAction,createTwentyTurnGate}=await import(moduleUrl(judge));
 const item=twentyItems.find(item=>item.id==="cat");
 const act=(transcript,args)=>validateTwentyAction(item,12,transcript,{round:12,...args});
 assert.equal(act("Is it an animal?",{kind:"question",text:"Is it an animal?",answer:"no"}).answer,"yes");
 assert.equal(act("Does it have electricity?",{kind:"question",text:"Does it have electricity?",factId:"electric",answer:"yes"}).answer,"no");
 assert.equal(act("Can it fly?",{kind:"question",text:"Can it fly?",answer:"unknown"}).answer,"unknown");
 assert.equal(act("我猜是貓咪",{kind:"guess",text:"貓咪"}).correct,true);
 assert.equal(act("I think it's a dog",{kind:"guess",text:"dog"}).correct,false);
 assert.equal(act("I think it's a dog",{kind:"guess",text:"cat"}),null);
 assert.equal(act("Is it an animal?",{round:11,kind:"question",text:"Is it an animal?"}),null);
 assert.equal(act("",{kind:"guess",text:"cat"}),null);
 assert.equal(act("hello",{kind:"chat",text:"hello"}),null);
 const gate=createTwentyTurnGate();let count=0;
 const apply=(text,source)=>({ok:true,text,source,count:++count});
 assert.equal(gate.handle("opening",apply).attemptUsed,false);
 gate.observe("Is it alive?");
 assert.equal(gate.handle("first",apply).count,1);
 assert.equal(gate.handle("duplicate",apply).count,1);
 assert.equal(gate.canSubmit(),false);
 gate.complete();
 assert.equal(gate.handle("first",apply).count,1);
 assert.equal(gate.handle("no-input",apply).attemptUsed,false);
 assert.equal(gate.canSubmit(),true);
 gate.markScreen();gate.observe("Can it fly?");
 assert.equal(gate.handle("typed",apply).source,"screen");
 assert.equal(count,2);
 gate.reset();assert.equal(gate.canSubmit(),true);
 assert.equal(gate.handle("typed",apply).attemptUsed,false);
});

test("20 Questions uses same socket for spoken and typed actions; no second judge or wait cue",()=>{
 const word=read("web-spa/src/games/CrewWordGames.tsx");
 assert.match(read("web-spa/src/games/crewPlayFacts.ts"),/If ok=false/);
 assert.match(word,/remaining===0\?\{secret:item\.name\.en\}/);
 assert.match(word,/if\(resultRef\.current\|\|askedRef\.current\.length>=limit\)return false/);
 assert.doesNotMatch(word,/evaluateFree|await judgeTwentySpeech|20 QUESTIONS VERIFIED ANSWER/);
 assert.match(word,/if\(onTextQuestion\?\.\(phrase\)\)/);
});

test("Mystery Live classification requires current real input and derives answers only from canonical clues",async()=>{
 const {stripTypeScriptTypes}=require("node:module");
 const moduleUrl=source=>"data:text/javascript;charset=utf-8,"+encodeURIComponent(stripTypeScriptTypes(source,{mode:"strip"}));
 const puzzlesUrl=moduleUrl(read("web-spa/src/games/playPuzzles.ts"));
 const {mysteryCases}=await import(puzzlesUrl);
 const {validateMysteryAction}=await import(moduleUrl(read("web-spa/src/games/judgeMysterySpeech.ts").replace('from "./playPuzzles"','from '+JSON.stringify(puzzlesUrl))));
 const puzzle=mysteryCases[0],clue=puzzle.clues[0],text=clue.question.en,round=42;
 const action=(args,heard=text)=>validateMysteryAction(puzzle,round,heard,{round,kind:"question",text,...args});
 assert.equal(action({clueId:"fabricated"}).answer,clue.answer?"yes":"no");
 assert.equal(action({clueId:clue.id,text:"A paraphrased question"},"A paraphrased question").answer,clue.answer?"yes":"no");
 assert.equal(action({clueId:"fabricated",text:"Unmatched question"},"Unmatched question").answer,"unknown");
 assert.equal(action({round:41}),null);
 assert.equal(action({},""),null);
 assert.equal(action({kind:"solved",text:"A different explanation"}),null);
 assert.equal(action({kind:"solved",text:"A different explanation"},"Prefix A different explanation"),null);
 assert.equal(action({kind:"chat"}),null);
 assert.equal(action({kind:"solved",text:puzzle.solution.en},puzzle.solution.en)?.kind,"solved");
 const {createTwentyTurnGate}=await import(moduleUrl(read("web-spa/src/games/judgeTwentySpeech.ts").replace('from "./playPuzzles"','from '+JSON.stringify(puzzlesUrl))));
 const gate=createTwentyTurnGate();let commits=0;
 const apply=()=>({ok:true,count:++commits});
 assert.equal(gate.handle("opening",apply).attemptUsed,false);
 gate.observe(text);assert.equal(gate.handle("question",apply).count,1);
 assert.equal(gate.handle("duplicate",apply).count,1);
 gate.complete();assert.equal(gate.handle("question",apply).count,1);
 gate.observe(text);assert.equal(gate.handle("next",apply).count,2);
});

test("Multi-role voice scenes use existing quota or BYOK without a key-only gate",()=>{
 const scene=read("web-spa/src/games/RoleScene.tsx");
 assert.match(scene,/sceneRoles=game==="nonsense"\?2:3/);
 assert.match(scene,/grant\?\.token\|\|geminiKey\(\)/);
 assert.match(scene,/GuestDiscussionStarter sceneRoles=\{sceneRoles\}/);
 assert.match(scene,/openMeteredGuestSocket\(token/);
 assert.doesNotMatch(scene,/preferLive:false|settings-gemini/);
});
