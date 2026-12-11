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
 assert.match(game,/persistHistory:false/);
 assert.match(game,/sessionKind:"friend"/);
 assert.doesNotMatch(game,/conversationFlow:"friend"/);
 assert.match(game,/CrewBoardGames/);
 assert.match(game,/CrewWordGames/);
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

test("Connect Four and Reversi narrate planned AI moves before the stone appears",()=>{
 const board=read("web-spa/src/games/CrewBoardGames.tsx");
 const page=read("web-spa/src/games/CrewPlayGamePage.tsx");
 const styles=read("web-spa/src/games/crewPlay.css");
 assert.match(board,/narrateMove\("\[CONNECT FOUR BEFORE MOVE\]/);
 assert.match(board,/narrateMove\("\[REVERSI BEFORE MOVE\]/);
 assert.match(board,/\{kind:"connect4",position:String\(column\+1\)\},\(\)=>\{setConnect\(next\);animateConnectDrop\(next\)\}\)/);
 assert.match(board,/\{kind:"reversi",position:position\(move\.x,move\.y\)\},\(\)=>applyReversiMove\(reversi,next\)/);
  assert.match(board,/const applyReversiMove=\(previous:CrewReversiState,next:CrewReversiState\)=>\{/);
  assert.match(board,/setReversi\(next\)/);
 assert.match(board,/if\(roundEpochRef\.current!==epoch\)return/);
 assert.match(board,/placeStone\(\);\s*speechGateRef\.current=false/);
 assert.doesNotMatch(board,/\[CONNECT FOUR AFTER MOVE\]|\[REVERSI AFTER MOVE\]/);
 assert.match(board,/speechGateRef\.current=true/);
 assert.match(board,/setSpeechPending\(true\)/);
 assert.match(board,/speechPending\|\|speechGateRef\.current/);
 assert.match(board,/speechGateRef\.current\|\|speechPending/);
 assert.match(board,/onBoardMove\(cue,expected\)/);
 assert.match(board,/roundEpochRef\.current\+=1/);
 assert.match(board,/crew-play-skip-speech/);
 assert.match(page,/BOARD_VOICE_TIMEOUT_MS=25000/);
 assert.match(page,/onTurnComplete:\(spokenTurn\)=>\{/);
 assert.match(page,/turn\.completed=true/);
 assert.match(page,/if\(!turn\?\.sent\|\|!turn\.completed\|\|liveRef\.current\.state!=="listening"\)return/);
 assert.match(page,/if\(turn\.heardSpeaking\)finishBoardVoice\(\)/);
 assert.match(page,/persistHistory:false,sessionKind:"friend"/);
 assert.match(page,/onBoardMove=\{speakAfterBoardMove\}/);
 assert.match(page,/onSkipSpeech=\{skipBoardSpeech\}/);
 assert.match(styles,/\.crew-play-board-actions \.crew-play-skip-speech/);
});

test("Mystery generates a new, validated case from the existing Gemini Key with a safe fallback",()=>{
 const generator=read("web-spa/src/games/generateMystery.ts");
 const page=read("web-spa/src/games/CrewPlayGamePage.tsx");
 const word=read("web-spa/src/games/CrewWordGames.tsx");
 assert.match(generator,/geminiKey\(\)/);
 assert.match(generator,/await ensureCore\(\)/);
 assert.match(generator,/window\.CrewAI\.call\(prompt/);
 assert.match(generator,/strictModels:true/);
 assert.match(generator,/validateGeneratedMystery\(parsed\)/);
 assert.match(generator,/clues\.length<5\|\|data\.clues\.length>8/);
 assert.match(generator,/typeof row\.answer!=="boolean"/);
 assert.match(generator,/seen\.has\(fingerprint\)/);
 assert.match(page,/void generateCrewMystery\(friend\.name\)\.then\(result=>/);
 assert.match(page,/setMysteryStatus\("generated"\)/);
 assert.match(page,/setMysteryStatus\("fallback"\)/);
 assert.match(page,/setMysteryCase\(selectMysteryFallback\(\)\)/);
 assert.match(page,/kind==="mystery"&&mysteryStatus==="generating"/);
 assert.match(page,/const voicePreparing=loadedRound!==round\|\|/);
 assert.match(page,/disabled=\{voicePreparing\}/);
 assert.match(page,/!voicePreparing&&\(hasKey\?/);
 assert.match(page,/<GuestLiveStarter role="friend" allowPaid wordGame=/);
 assert.match(page,/const mystery=mysteryCase/);
 assert.match(word,/mysterySource==="generated"/);
 assert.match(word,/Gemini 原創謎題/);
});

test("20 Questions is Gemini-generated, records voice actions, and preserves the screen attempt budget",()=>{
 const generation=read("web-spa/src/games/generateTwentyItem.ts");
 const adjudicator=read("web-spa/src/games/judgeTwentySpeech.ts");
 const page=read("web-spa/src/games/CrewPlayGamePage.tsx");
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
 assert.match(page,/onTurnComplete:\(spokenTurn\)=>/);
 assert.match(page,/if\(isWord\)twentyGateRef\.current\.complete\(\)/);
 assert.match(page,/generateTwentyItem\(\)\.then\(item=>/);
 assert.match(page,/setQuestionStatus\("fallback"\)/);
 assert.match(page,/questionStatus==="generating"/);
 assert.match(page,/mysteryHandlerRef=\{kind==="mystery"\?mysteryHandlerRef:undefined\}/);
 assert.match(page,/twentyGateRef\.current\.handle\(call\.id,transcript=>/);
 assert.match(page,/validateMysteryAction\(mystery,round,transcript,call\.args\)/);
 assert.match(word,/useImperativeHandle\(mysteryHandlerRef,\(\)=>applyMysteryAction\)/);
 assert.doesNotMatch(word,/judgeMysterySpeech\(|voiceQueueRef|voiceTurns/);
 assert.match(word,/const record=useCallback/);
 assert.match(page,/functionDeclarations:\[kind==="twenty-questions"\?TWENTY_ACTION_TOOL:MYSTERY_ACTION_TOOL\]/);
 assert.match(page,/validateTwentyAction\(question,round,transcript,call\.args\)/);
 assert.match(word,/applyGuess\(action\.text,source==="voice",false\)/);
 assert.match(word,/if\(questionMode\|\|!mountedRef\.current\|\|resultRef\.current\|\|askedRef\.current\.length>=limit\)/);
 assert.match(word,/if\(!record\(/);
 assert.match(word,/askedRef\.current=next;setAsked\(next\)/);
 assert.match(word,/const correct=correctGuess\(item,guess\)/);
 assert.match(word,/count>=limit/);
 assert.match(word,/item\.traits\.includes\(id\)/);
 assert.match(word,/caseFile\.solution/);
});

test("Voice-first 20 Questions shows the friend at top, a single dock, and compact clues",()=>{
 const page=read("web-spa/src/games/CrewPlayGamePage.tsx");
 const word=read("web-spa/src/games/CrewWordGames.tsx");
 const css=read("web-spa/src/games/crewPlay.css");
 assert.match(page,/crew-play-page--twenty/);
 assert.match(page,/!wordGame\?<section className="crew-play-friend-bar">/);
 assert.match(page,/crew-play-voice-presence/);
 assert.match(page,/crew-play-voice-presence-reply/);
 assert.match(page,/crew-play-voice-dock-shell/);
 assert.match(page,/const voiceActions=/);
 assert.equal(page.match(/<LiveControls live=\{live\}/g)?.length,1,"The same Live controls must not render twice");
 assert.match(page,/\{!isWord\?<(?:section|GameVoiceDock) className="crew-play-voice">/);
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

test("Only the two word games require active Live voice; chess remains playable without Gemini",()=>{
 const page=read("web-spa/src/games/CrewPlayGamePage.tsx");
 const hub=read("web-spa/src/games/CrewPlayHubPage.tsx");
 const css=read("web-spa/src/games/crewPlay.css");
 assert.match(page,/const wordGame=gameId==="twenty-questions"\|\|gameId==="mystery"/);
 assert.match(page,/const isWord=kind==="twenty-questions"\|\|kind==="mystery"/);
 assert.match(page,/const wordReady=isWord&&\(live\.state==="listening"\|\|live\.state==="speaking"\)/);
 assert.match(page,/setWordEverReady\(true\)/);
 assert.match(page,/isWord&&wordEverReady&&!voicePreparing/);
 assert.match(page,/inert=\{!wordReady&&!roundEnded\}/);
 assert.match(page,/crew-play-voice-entrance/);
 assert.match(page,/crew-play-voice-recovery/);
 assert.match(page,/GeminiSetupNotice/);
 assert.match(page,/!isWord\?<(?:section|GameVoiceDock) className="crew-play-voice">/);
 assert.match(page,/isWord&&voiceActive\?<section className="crew-play-voice-dock-shell"/);
 assert.match(page,/crew-play-voice-paused/);
 assert.match(page,/kind==="connect4"\|\|kind==="reversi"\?<CrewBoardGames/);
 assert.match(hub,/playHub\.voiceRequired/);
 assert.match(hub,/playHub\.offlineOptional/);
 const home=JSON.parse(read("web-spa/src/i18n/locales/zh-TW/home.json"));
 assert.equal(home.playHub.voiceRequired,"AI 語音 · 共用額度");
 assert.match(home.playHub.offlineOptional,/語音選用/);
 assert.match(css,/\.page\.page-enter:has\(\.crew-play-page--voice-required\)\{animation:none\}/);
});

test("Word game P0 keeps a Live transport across rounds and announces authoritative new facts",()=>{
 const page=read("web-spa/src/games/CrewPlayGamePage.tsx");
 const word=read("web-spa/src/games/CrewWordGames.tsx");
 const myst=read("web-spa/src/games/judgeMysterySpeech.ts");
 assert.match(page,/key=\{gameId\+":"\+friend\.id\}/);
 assert.doesNotMatch(page,/key=\{gameId\+":"\+friend\.id\+":"\+round\}/);
 assert.match(page,/const syncedRoundRef=useRef\(round\)/);
 assert.match(page,/onSessionStart:\(\)=>\{twentyGateRef\.current\.reset\(\);syncedRoundRef\.current=round\}/);
 assert.match(page,/onMeteredContinuation:\(\)=>twentyGateRef\.current\.reset\(\)/);
 assert.match(page,/loadedRound!==round\|\|syncedRoundRef\.current!==round/);
 assert.match(page,/key=\{round\} kind=\{kind as/);
 assert.match(page,/syncedRoundRef\.current=round/);
 assert.match(page,/live\.sendControl\(updated\)/);
 assert.match(page,/CREW PLAY NEXT ROUND/);
 assert.match(page,/loadedRound!==round/);
 assert.match(page,/CREW PLAY NEXT ROUND/);
 assert.match(page,/validateMysteryAction\(mystery,round,transcript,call\.args\)/);
 assert.doesNotMatch(myst,/CrewAI|geminiKey|fetch\(/);
 assert.match(word,/applyTwentyAction/);
 assert.match(page,/All previous secrets and round numbers are retired/);
 assert.match(word,/answer:action\.answer,remaining,ended:remaining===0/);
 assert.match(myst,/caseFile\.clues\.find/);
});
test("Word game P1 styles use Live states and provide reduced-motion alternatives",()=>{
 const page=read("web-spa/src/games/CrewPlayGamePage.tsx");
 const word=read("web-spa/src/games/CrewWordGames.tsx");
 const css=read("web-spa/src/games/crewPlay.css");
 assert.match(page,/crew-play-voice-waves/);
 assert.match(page,/crew-play-generation-state/);
 assert.match(word,/crew-play-count-value/);
 assert.match(word,/crew-play-mystery-flip/);
 assert.match(word,/crew-play-celebration/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
 assert.match(css,/crew-play-mystery-flip-inner/);
 assert.match(css,/crew-play-confetti/);
});

test("All board games use engine-selected move IDs to disambiguate stale speech",()=>{
 const page=read("web-spa/src/games/CrewPlayGamePage.tsx");
 const gomoku=read("web-spa/src/games/FriendGomokuPage.tsx");
 const board=read("web-spa/src/games/CrewBoardGames.tsx");
 assert.match(page,/matchesBoardNarration\(spokenTurn\.output,turn\.expected\)/);
 assert.match(page,/expected:ExpectedBoardSpeech/);
 assert.match(page,/session\.state==="listening"\|\|session\.state==="speaking"/);
 assert.match(gomoku,/matchesBoardNarration\(spokenTurn\.output,\{kind:"gomoku",position:coordinate\(waiting\.move\)\}\)/);
 assert.match(gomoku,/state!=="listening"&&state!=="speaking"/);
 assert.match(gomoku,/pendingCueRef\.current=null; \/\/ Retire cues/);
 assert.match(gomoku,/includes\(liveRef\.current\.state\)\?60:420/);
 assert.match(board,/kind:"connect4",position:String\(column\+1\)/);
 assert.match(board,/kind:"reversi",position:position\(move\.x,move\.y\)/);
});

test("Audio playback rather than transcript completion gates all AI stones",()=>{
 const gomoku=read("web-spa/src/games/FriendGomokuPage.tsx");
 const page=read("web-spa/src/games/CrewPlayGamePage.tsx");
 assert.match(gomoku,/if\(pending\.heardSpeaking\)commitAiMove\(\)/);
 assert.doesNotMatch(gomoku,/setTimeout\(\(\)=>\{\s*const waiting=waitingAiRef\.current/);
 assert.match(page,/if\(turn\.heardSpeaking\)finishBoardVoice\(\)/);
 assert.doesNotMatch(page,/if\(turn\.graceTimer===null\)/);
 assert.match(gomoku,/MAX_VOICE_TURN_MS=25000/);
 assert.match(page,/BOARD_VOICE_TIMEOUT_MS=25000/);
});

test("Word-game generation rotates genres, stores recent 50 puzzle fingerprints and retries near duplicates",()=>{
 const mystery=read("web-spa/src/games/generateMystery.ts");
 const twenty=read("web-spa/src/games/generateTwentyItem.ts");
 const page=read("web-spa/src/games/CrewPlayGamePage.tsx");
 const diversity=read("web-spa/src/games/puzzleDiversity.ts");
 assert.match(mystery,/nextPuzzleTheme\("mystery",attempt\)/);
 assert.match(twenty,/nextPuzzleTheme\("twenty",attempt\)/);
 assert.match(mystery,/for\(let attempt=0;attempt<3;attempt\+\+\)/);
 assert.match(twenty,/for\(let attempt=0;attempt<3;attempt\+\+\)/);
 assert.match(mystery,/isNearDuplicate\("mystery",candidate\)/);
 assert.match(twenty,/isNearDuplicate\("twenty",newAnswer\)/);
 assert.match(mystery,/rememberGeneratedMystery/);
 assert.match(twenty,/rememberGeneratedTwentyItem/);
 assert.match(page,/chooseFallbackPuzzle\("mystery",mysteryCases/);
 assert.match(page,/chooseFallbackPuzzle\("twenty",twentyItems/);
 assert.match(diversity,/MAX_HISTORY=50/);
 assert.match(diversity,/localStorage/);
});

test("Canceled async puzzle generations are excluded from played history",()=>{
 const page=read("web-spa/src/games/CrewPlayGamePage.tsx");
 const mystery=read("web-spa/src/games/generateMystery.ts");
 const twenty=read("web-spa/src/games/generateTwentyItem.ts");
 assert.match(page,/if\(!active\)return;\s*if\(settled\)return;[\s\S]*rememberGeneratedMystery\(result\)/);
 assert.match(page,/if\(!active\)return;\s*rememberGeneratedTwentyItem\(item\)/);
 assert.match(mystery,/pendingDiversity\.set\(result,/);
 assert.match(twenty,/pendingDiversity\.set\(item,/);
});

test("Mystery completes on a verified solution and keeps Play another accessible on disconnect",()=>{
 const judge=read("web-spa/src/games/judgeMysterySpeech.ts");
 const word=read("web-spa/src/games/CrewWordGames.tsx");
 const page=read("web-spa/src/games/CrewPlayGamePage.tsx");
 assert.match(judge,/kind:"solved"/);
 assert.match(read("web-spa/src/games/wordGameTools.mjs"),/ALL essential causal steps/);
 assert.match(judge,/heard!==submitted/);
 assert.match(judge,/row.round!==round/);
 assert.match(word,/if\(action.kind==="solved"\)/);
 assert.match(word,/finish\("won"\)/);
 assert.match(word,/answer:"solved",ended:true,solution:caseFile\.solution\.en/);
 assert.match(word,/onFinished\?\.\(\)/);
 assert.match(word,/!questionMode&&!ended\?questionOptions/);
 assert.match(page,/const finishWordRound=useCallback\(\(\)=>setRoundEnded\(true\),\[\]\)/);
 assert.match(page,/onFinished=\{finishWordRound\}/);
 assert.match(page,/inert=\{!wordReady&&!roundEnded\}/);
 assert.match(page,/twentyGateRef\.current\.reset\(\);pending.current=null;setRoundEnded\(false\);nextRound\(\)/);
});

test("Mystery preparation falls back after a deadline and ignores late generations",()=>{
 const page=read("web-spa/src/games/CrewPlayGamePage.tsx");
 assert.match(page,/MYSTERY_GENERATION_TIMEOUT_MS=20000/);
 assert.match(page,/timer=setTimeout\(useFallback,MYSTERY_GENERATION_TIMEOUT_MS\)/);
 assert.match(page,/if\(!active\|\|settled\)return/);
 assert.match(page,/if\(settled\)return/);
 assert.match(page,/return\(\)=>\{active=false;clearTimer\(\)\}/);
 assert.match(page,/setMysteryStatus\("fallback"\)/);
});


test("game discovery distinguishes required Live voice from optional companion voice",()=>{
 const navigation=read("web-spa/src/pages/crewNavigation.ts");
 const hub=read("web-spa/src/games/CrewPlayHubPage.tsx");
 const setFor=name=>JSON.parse(navigation.match(new RegExp(name+':ReadonlySet<string>=new Set\\((\\[[^\\]]+\\])\\)'))[1]);
 assert.deepEqual(setFor("voiceRequiredGameIds").sort(),["crazy-court","nonsense"]);
 assert.deepEqual(setFor("companionGameIds").sort(),["1a2b","connect4","friend-gomoku","gomoku","memory","number-bomb","reversi","taboo"]);
 assert.match(hub,/if\(mode\)return required===\(mode==="voice"\)/);
 assert.match(hub,/if\(!matchesCategory\(id\)\)return false/);
 assert.match(hub,/recentId&&matchesCategory\(recentId\)/);
 assert.match(hub,/gameRequiresVoice\(game.id\)/);
 assert.doesNotMatch(hub,/id:"(?:twenty-questions|mystery)"/);
 const app=read("web-spa/src/App.tsx");
 for(const id of ["twenty-questions","mystery"])assert.ok(app.includes(`<Route path="/games/${id}" element={<Navigate to="/games" replace/>}/>`));
});


test("game catalog deep links select the proper section while the original all-games index remains reachable",async()=>{
 const {stripTypeScriptTypes}=require("node:module");
 const code=stripTypeScriptTypes(read("web-spa/src/pages/crewNavigation.ts"),{mode:"strip"});
 const nav=await import("data:text/javascript;base64,"+Buffer.from(code).toString("base64"));
 const {gameCatalogMode,gameRequiresVoice,sectionForRoute,voiceRequiredGameIds,companionGameIds}=nav;
 assert.equal(gameCatalogMode(""),null);
 assert.equal(gameCatalogMode("?mode=unknown"),null);
 assert.equal(gameCatalogMode("?mode=voice"),"voice");
 assert.equal(gameCatalogMode("?mode=friend"),"friend");
 assert.equal(sectionForRoute("/games"),"adventure");
 assert.equal(sectionForRoute("/games","?mode=voice"),"adventure");
 assert.equal(sectionForRoute("/games","?mode=friend"),"adventure");
 for(const id of voiceRequiredGameIds){
  assert.equal(gameRequiresVoice(id),true,id);
  assert.equal(sectionForRoute("/games/"+id),"adventure",id);
  assert.equal(sectionForRoute("/games/"+id,"?mode=friend"),"adventure",id);
  assert.equal(companionGameIds.has(id),false,id);
 }
 for(const id of companionGameIds){
  assert.equal(gameRequiresVoice(id),false,id);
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
  for(const id of ["number-bomb","memory","nonsense","crazy-court"]){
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
 const page=read("web-spa/src/games/CrewPlayGamePage.tsx");
 const word=read("web-spa/src/games/CrewWordGames.tsx");
 assert.match(page,/onLearnerTranscript:\(text:string\)=>twentyGateRef\.current\.observe\(text\)/);
 assert.match(page,/twentyGateRef\.current\.handle\(call\.id/);
 assert.match(page,/current\.sendText\(text,true\)/);
 assert.match(page,/if\(isWord\)twentyGateRef\.current\.complete\(\)/);
 assert.match(page,/kind==="mystery"&&call.name===MYSTERY_ACTION_NAME/);
 assert.match(page,/syncedRoundRef\.current!==round/);
 assert.match(page,/const facts=crewPlayFacts\(kind,round,question,mystery\)/);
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

test("word games show the shared voice-time requirement and localized entry copy in every enabled locale",()=>{
 const locales=JSON.parse(read("config/ui-locales.json")).locales;
 const page=read("web-spa/src/games/CrewPlayGamePage.tsx");
 for(const {code} of locales){
  const home=JSON.parse(read("web-spa/src/i18n/locales/"+code+"/home.json")).playHub;
  for(const key of ["voiceRequired","wordGameAccess","wordGameByok","wordGameStart"])assert.ok(home[key]?.trim(),code+" "+key);
  assert.match(home.wordGameStart,/\{\{name\}\}/);
  const friends=JSON.parse(read("web-spa/src/i18n/locales/"+code+"/friends.json"));
  assert.doesNotMatch(friends.gameEntryDescription,/Gemini/i);
 }
 assert.match(page,/home:playHub.wordGameAccess/);
 assert.match(page,/home:playHub.wordGameByok/);
 assert.match(page,/home:playHub.wordGameStart/);
 assert.match(page,/formatCallClock\(live.guestSecondsLeft\)/);
 assert.match(page,/formatCallClock\(live.paidRemainingSeconds\)/);
});
