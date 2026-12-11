const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {stripTypeScriptTypes}=require("node:module");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const fortune=p=>"web-spa/src/fortune/"+p;
function load(file,names,bindings={}){
 const code=stripTypeScriptTypes(read(fortune(file)),{mode:"strip"})
  .replace(/^\s*import\s+[^\n]*;\s*$/gm,"")
  .replace(/^\s*export\s+/gm,"");
 return Function(...Object.keys(bindings),code+"\nreturn {"+names.join(",")+"};")(...Object.values(bindings));
}
const i18n=load("fortuneJourneyI18n.ts",["fortuneCopy","fortuneLocale","fortuneTrait","fortuneInvitation","fortuneChallenge","fortuneTextShareLabels","assertFortuneCopyComplete","fortuneModeLabel"]);
const identity=load("identity.ts",["buildFortuneIdentity","fortuneShareBaseCore"]);
const personal=load("fortuneShareProfile.ts",["fortuneShareLabels","fortuneShareProfile","assertFortuneShareCopyComplete"],{fortuneLocale:i18n.fortuneLocale,fortuneTrait:i18n.fortuneTrait});
const artwork=load("identityArtwork.ts",["identityArtworkUrl"]);
const model=load("fortuneCardModel.ts",["buildFortuneCardModel","FORTUNE_ARCHETYPE_TRAITS"],{
 buildFortuneIdentity:identity.buildFortuneIdentity,identityArtworkUrl:artwork.identityArtworkUrl,
 fortuneCopy:i18n.fortuneCopy,fortuneLocale:i18n.fortuneLocale,fortuneModeLabel:i18n.fortuneModeLabel,fortuneTrait:i18n.fortuneTrait
});
const invite=load("fortuneInvite.ts",["fortuneInviteUrl","parseFortuneInvite","publicFortuneCard","fortuneInviteNextUrl"],{
 buildFortuneIdentity:identity.buildFortuneIdentity,FORTUNE_ARCHETYPE_TRAITS:model.FORTUNE_ARCHETYPE_TRAITS,
 buildFortuneCardModel:model.buildFortuneCardModel,fortuneLocale:i18n.fortuneLocale
});
const examples=[
 ["bazi",{dayMaster:"辛"}, "bazi-辛"],
 ["tarot",{personalityCardNumber:22},"tarot-22"],
 ["vedic",{lagnaSign:"Virgo"},"vedic-virgo"]
];
test("all eleven locales provide complete, meaningful challenge and two sourced traits",()=>{
 assert.equal(i18n.assertFortuneCopyComplete(),true);
 for(const locale of ["zh-TW","en","ja","es","pt-BR","id","fr","de","ko","vi","th"]){
  const labels=i18n.fortuneCopy(locale);
  assert.ok(labels.question&&labels.mine&&labels.copyInvite&&labels.download&&labels.free&&labels.freeNoLogin&&labels.myCharacter&&labels.shareShort);
  for(const [mode,result,id] of examples){
   const card=model.buildFortuneCardModel(mode,result,locale);
   assert.equal(card.id,id);
   assert.equal(card.chips.length,2);
   assert.ok(card.chips.every(x=>x.length>0));
   assert.ok(card.title&&card.tagline&&card.modeLabel&&card.cta);
   assert.ok(card.cta.includes("koolo.app/fortune"));
  }
 }
 assert.notEqual(model.buildFortuneCardModel("bazi",{dayMaster:"辛"},"ja").chips[0],
  model.buildFortuneCardModel("bazi",{dayMaster:"辛"},"en").chips[0]);
 assert.equal(model.buildFortuneCardModel("bazi",{dayMaster:"辛"},"zh-TW").title,"精準鑑賞家");
 assert.equal(model.buildFortuneCardModel("tarot",{personalityCardNumber:22},"en").title,"Free-Spirit Adventurer");
});
test("all eleven languages invite a comparison, not just a bare link",()=>{
 for(const locale of ["zh-TW","en","ja","es","pt-BR","id","fr","de","ko","vi","th"]){
  const title="Test archetype";
  const url=invite.fortuneInviteUrl("bazi","bazi-丙",locale);
  const invitation=i18n.fortuneInvitation(locale,title,url);
  assert.ok(invitation.includes(title),locale);
  assert.ok(invitation.length>100,locale);
  assert.ok(invitation.trim().endsWith(url),locale);
  assert.equal(invitation.split(url).length-1,1,locale);
  assert.ok(invitation.split("\n").length>=4,locale);
  const challenge=i18n.fortuneChallenge(locale);
  assert.ok(challenge.question&&challenge.action,locale);
 }
 const identity=model.buildFortuneCardModel("bazi",{dayMaster:"丙",careerProfile:{officerCount:1,resourceCount:0,outputCount:3}},"zh-TW");
 assert.ok(identity.identity?.tension);
 const personalized=i18n.fortuneInvitation("zh-TW",identity.title,"https://koolo.app/fortune",identity.identity.tension);
 assert.match(personalized,/點子一多/);
 assert.match(personalized,/耀眼領航者/);
 const secret="出生：1985-07-06，姓名私人";
 assert.doesNotMatch(i18n.fortuneInvitation("zh-TW",identity.title,"https://koolo.app/fortune",secret),/1985|私人/);
 const japanese=i18n.fortuneInvitation("ja",identity.title,"https://koolo.app/fortune",identity.identity.tension);
 assert.doesNotMatch(japanese,/點子一多/,"do not leak Chinese body into Japanese invitation");
});
test("identity, missing identity and missing art keep a private-data-free fallback",()=>{
 assert.equal(Object.keys(model.FORTUNE_ARCHETYPE_TRAITS).length,44);
 const result={dayMaster:"辛",birthDate:"1990-03-04",birthTime:"14:30",name:"private"};
 const card=model.buildFortuneCardModel("bazi",result,"zh-TW","出生：1990-03-04");
 assert.equal(card.id,"bazi-辛");assert.ok(card.artSrc);
 assert.equal(card.symbol,"✦","PNG fallback cannot reveal the raw day-master symbol");
 for(const secret of ["1990-03-04","14:30","private"])assert.ok(!JSON.stringify(card).includes(secret));
 const empty=model.buildFortuneCardModel("bazi",{},"en","A quieter and steadier approach.");
 assert.equal(empty.id,null);assert.equal(empty.artSrc,null);
 assert.equal(empty.tagline,"A quieter and steadier approach.");
 assert.notEqual(model.buildFortuneCardModel("bazi",{},"en","Born on 1990-03-04").tagline,"Born on 1990-03-04");
});
test("allowlisted invitations exclude date, history and arbitrary user text",()=>{
 for(const [mode,result,id] of examples){
  const url=invite.fortuneInviteUrl(mode,id,"en");
  assert.match(url,/^https:\/\/koolo\.app\/en\/fortune\?/);
  const params=new URL(url).searchParams;
  assert.deepEqual([...params.keys()].sort(),["a","m","src","theme"]);
  assert.deepEqual(invite.parseFortuneInvite(params),{mode,archetype:id,theme:"identity",src:"card"});
  assert.equal(invite.publicFortuneCard(invite.parseFortuneInvite(params),"en").id,id);
  assert.equal(invite.fortuneInviteNextUrl(invite.parseFortuneInvite(params)),"/fortune/reading?mode="+mode+"&src=card");
 }
 const valid=new URL(invite.fortuneInviteUrl("tarot","tarot-21")).searchParams;
 for(const extra of ["birthDate","token","report","history","utm"]) {
  const altered=new URLSearchParams(valid);altered.set(extra,"secret");
  assert.equal(invite.parseFortuneInvite(altered),null,extra);
 }
 for(const payload of ["m=tarot&a=tarot-99&theme=identity&src=card",
  "m=tarot&a=bazi-%E7%94%B2&theme=identity&src=card",
  "m=tarot&a=tarot-21&a=tarot-22&theme=identity&src=card",
  "m=tarot&a=%3Cscript%3E&theme=identity&src=card","m=vedic&a=vedic-aries&theme=evil&src=card",
  "m=tarot&a=tarot-22&theme=identity&src=card&x="+("a".repeat(350))])
  assert.equal(invite.parseFortuneInvite(payload),null,payload.slice(0,40));
 assert.equal(invite.fortuneInviteUrl("tarot","not-an-id"),"https://koolo.app/fortune");
});
function makeCanvas(){
 const calls=[],ctx={
  createLinearGradient(){return {addColorStop:(_x,v)=>calls.push(["color",v])}},
  createRadialGradient(){return {addColorStop:(_x,v)=>calls.push(["color",v])}},
  fillRect(...args){calls.push(["fillRect",...args])},beginPath(){},roundRect(){},closePath(){},fill(){},stroke(){},moveTo(){},lineTo(){},arc(){},clip(){calls.push(["clip"])},save(){},restore(){},
  measureText(s){const size=Number(/(\d+)px/.exec(this.font||"")?.[1]||16);return {width:Array.from(s).reduce((sum,ch)=>sum+size*(/\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}|\p{Script=Hangul}/u.test(ch)?1:/\p{M}/u.test(ch)?0:/\s/.test(ch)?.32:.56),0)}},
  fillText(text,x,y,maxWidth){calls.push(["text",text,x,y,maxWidth,this.textAlign,this.font])},
  drawImage(_art,...args){calls.push(["image",...args])}
 };
 return {calls,document:{createElement:tag=>{
  assert.equal(tag,"canvas");
  return {width:0,height:0,getContext:()=>ctx,toDataURL:()=>"data:image/png;base64,aGVsbG8="};
 }}};
}
test("shared renderer produces 1080x1350 illustrated collectible with no birth facts or article header",()=>{
 const env=makeCanvas();
 const render=load("fortuneCardCanvas.ts",["renderCollectibleCard"],{document:env.document,fortuneLocale:i18n.fortuneLocale,fortuneCopy:i18n.fortuneCopy,fortuneChallenge:i18n.fortuneChallenge,fortuneShareLabels:personal.fortuneShareLabels,fortuneShareProfile:personal.fortuneShareProfile,fortuneShareBaseCore:identity.fortuneShareBaseCore}).renderCollectibleCard;
 for(const [mode,result] of examples){
  const card=model.buildFortuneCardModel(mode,result,"zh-TW");
  const art={complete:true,naturalWidth:1536,naturalHeight:864};
  env.calls.length=0;
  const canvas=render(card,art,new Date("2026-11-08T11:00:00Z"),"zh-TW");
  assert.equal(canvas.width,1080);assert.equal(canvas.height,1350);
  assert.ok(env.calls.some(x=>x[0]==="image"));
  // The PNG retains a transparent exterior, even after the new rounded frame.
  const background=env.calls.findIndex(x=>x[0]==="fillRect"&&x[1]===0&&x[2]===0&&x[3]===1080&&x[4]===1350);
  const firstClip=env.calls.findIndex(x=>x[0]==="clip");
  assert.ok(firstClip>=0&&background>firstClip,"outer PNG canvas remains transparent");
  const image=env.calls.find(x=>x[0]==="image");
  assert.ok(image[3]>=990&&image[4]>=550,"hero art is enlarged without distortion");
  assert.ok(Math.abs(image[3]/image[4]-1536/864)<0.001);
  assert.ok(image[1]>=40&&image[2]>=84&&image[1]+image[3]<=1040.001&&image[2]+image[4]<=646.001);
  const footer=env.calls.filter(x=>x[0]==="text"&&x[3]===1265);
  assert.equal(footer.length,1);
  assert.equal(footer[0][2],540);
  assert.equal(footer[0][5],"center");
  assert.ok(footer[0][4]<=930,"CTA stays inside the frame");
  assert.ok(footer[0][1].includes("koolo.app/fortune"));
  assert.ok(env.calls.some(x=>x[1]==="Koolo FORTUNE"));
  assert.ok(env.calls.some(x=>x[1]===card.title&&x[3]===752&&x[5]==="center"));
  assert.ok(env.calls.some(x=>x[1]===card.chips.join("  ·  ")&&x[3]===857&&x[5]==="center"));
  assert.ok(env.calls.some(x=>x[1]===i18n.fortuneCopy("zh-TW").free+"  ·  koolo.app/fortune"&&x[3]===1265));
  assert.ok(env.calls.some(x=>x[1]===personal.fortuneShareLabels("zh-TW").talent));
  assert.ok(!env.calls.some(x=>x[1]===personal.fortuneShareLabels("zh-TW").contrast),"do not invent a contrast without a supported secondary rule");
  assert.ok(!env.calls.some(x=>x[0]==="text"&&/2026|命格輪廓/.test(String(x[1]))),"timeless card has no generation date or redundant heading");
  assert.ok(env.calls.some(x=>x[1]===i18n.fortuneCopy("zh-TW").question&&x[3]===1212));
  assert.ok(!env.calls.some(x=>/你遇到事情是先衝|換你測測看/.test(String(x[1]))),"long invitation belongs in the copied post, not the PNG");
  assert.ok(!env.calls.some(x=>/命盤重點|birthDate|1985-07-06/.test(String(x[1]))));
  env.calls.length=0;
  render(card,null,new Date("2026-11-08"),"en");
  assert.ok(!env.calls.some(x=>x[0]==="image"));
 }
});
test("premium layout fits all supported locales and uses five distinct BaZi element palettes",()=>{
 const env=makeCanvas();
 const render=load("fortuneCardCanvas.ts",["renderCollectibleCard"],{document:env.document,fortuneLocale:i18n.fortuneLocale,fortuneCopy:i18n.fortuneCopy,fortuneChallenge:i18n.fortuneChallenge,fortuneShareLabels:personal.fortuneShareLabels,fortuneShareProfile:personal.fortuneShareProfile,fortuneShareBaseCore:identity.fortuneShareBaseCore}).renderCollectibleCard;
 const palettes=new Set();
 for(const dayMaster of ["甲","丙","戊","庚","壬"]){
  env.calls.length=0;
  render(model.buildFortuneCardModel("bazi",{dayMaster},"zh-TW"),null);
  palettes.add(env.calls.find(x=>x[0]==="color")[1]);
 }
 assert.equal(palettes.size,5);
 for(const locale of ["zh-TW","en","ja","es","pt-BR","id","fr","de","ko","vi","th"]){
  for(const [mode,result] of examples){
   env.calls.length=0;
   const card=model.buildFortuneCardModel(mode,result,locale);
   render(card,null,new Date("2026-11-08"),locale);
   const texts=env.calls.filter(x=>x[0]==="text");
   assert.ok(texts.some(x=>x[1]===card.title),locale);
   assert.ok(texts.some(x=>x[1]===i18n.fortuneCopy(locale).question&&x[3]===1212),locale);
   assert.ok(texts.some(x=>x[1]===i18n.fortuneCopy(locale).free+"  ·  koolo.app/fortune"&&x[3]===1265),locale);
   assert.ok(texts.some(x=>x[1]===card.chips.join("  ·  ")&&x[3]===857),locale);
   assert.ok(texts.length<=13,locale+": fallback remains compact");
   assert.ok(texts.some(x=>x[1]===personal.fortuneShareLabels(locale).talent&&x[5]==="center"));
   assert.ok(!texts.some(x=>x[1]===personal.fortuneShareLabels(locale).contrast),locale+": no unsupported secondary contrast");
   for(const [,value,x,y,maxWidth,align] of texts){
    assert.ok(y>=48&&y<=1290,locale+": "+value);
    if(maxWidth){
     assert.ok(align==="center"?x-maxWidth/2>=40&&x+maxWidth/2<=1040:x>=40&&x+maxWidth<=1040,locale+": "+value);
    }
   }
   assert.ok(!texts.some(x=>/2026-11-08|birthDate|1985-07-06/.test(String(x[1]))));
   assert.ok(!texts.some(x=>x[1]===i18n.fortuneCopy(locale).fallback));
  }
 }
});
test("personal share copy follows every existing secondary rule in every locale, without exposing evidence",()=>{
 assert.equal(personal.assertFortuneShareCopyComplete(),true);
 const env=makeCanvas();
 const render=load("fortuneCardCanvas.ts",["renderCollectibleCard"],{document:env.document,fortuneLocale:i18n.fortuneLocale,fortuneCopy:i18n.fortuneCopy,fortuneShareLabels:personal.fortuneShareLabels,fortuneShareProfile:personal.fortuneShareProfile,fortuneShareBaseCore:identity.fortuneShareBaseCore}).renderCollectibleCard;
 const cases=[
  ["bazi",[["outputCount",4],["resourceCount",4],["officerCount",4]].map(([key,n])=>({dayMaster:"丙",careerProfile:{outputCount:1,resourceCount:1,officerCount:1,[key]:n}}))],
  ["tarot",[1,2,3,4,5,6,7,8,9,11,22,33].map(lifePathNumber=>({personalityCardNumber:19,lifePathNumber}))],
  ["vedic",["Aries","Taurus","Gemini","Cancer","Leo","Virgo","Libra","Scorpio","Sagittarius","Capricorn","Aquarius","Pisces"].map(moonSign=>({lagnaSign:"Leo",moonSign}))]
 ];
 const compact=value=>value.replace(/\s/g,"");
 for(const locale of ["zh-TW","en","ja","es","pt-BR","id","fr","de","ko","vi","th"]){
  const labels=personal.fortuneShareLabels(locale);
  for(const [mode,results] of cases){
   const styles=new Set(),contrasts=new Set(),urls=new Set(),titles=new Set();
   for(const result of results){
    const card=model.buildFortuneCardModel(mode,result,locale);
    const profile=personal.fortuneShareProfile(locale,card.id,card.identity.rule);
    assert.ok(profile&&profile.style&&profile.contrast&&profile.trait,locale+" "+card.identity.rule);
    styles.add(profile.style);contrasts.add(profile.contrast);titles.add(card.title);
    urls.add(invite.fortuneInviteUrl(mode,card.id,locale));
    // A supplied report or raw evidence must never enter the image.
    const secret="PRIVATE 1985-07-06 04:10 3.3999999999999995";
    const tainted={...card,tagline:secret,identity:{...card.identity,core:secret,behavior:secret,tension:secret,evidence:[secret]}};
    env.calls.length=0;
    render(tainted,null,new Date("2026-11-08"),locale);
    const texts=env.calls.filter(x=>x[0]==="text");
    const talent=[...new Set([...card.chips,profile.trait])].join("  ·  ");
    assert.ok(texts.some(x=>x[1]===labels.talent&&x[3]===805&&x[5]==="center"));
    assert.ok(texts.some(x=>x[1]===talent&&x[3]===857&&x[5]==="center"&&x[6].startsWith("700 ")));
    const styleLabel=texts.find(x=>x[1]===labels.style);
    const contrastLabel=texts.find(x=>x[1]===labels.contrast);
    assert.ok(styleLabel&&contrastLabel&&styleLabel[2]===84&&contrastLabel[2]===84);
    assert.ok(styleLabel[6].startsWith("500 ")&&contrastLabel[6].startsWith("500 "));
    const styleLines=texts.filter(x=>x[2]===308&&x[3]>=styleLabel[3]&&x[3]<contrastLabel[3]);
    const contrastLines=texts.filter(x=>x[2]===308&&x[3]>=contrastLabel[3]);
    for(const [value,lines,weight,label] of [[profile.style,styleLines,600,styleLabel],[profile.contrast,contrastLines,400,contrastLabel]]){
     assert.equal(compact(lines.map(x=>x[1]).join("")),compact(value),locale+" must render the entire curated phrase");
     assert.ok(lines.length>=1&&lines.length<=2&&lines.every(x=>x[4]===688&&x[5]==="left"&&x[6].startsWith(weight+" ")&&parseInt(x[6].split(" ")[1])>=28));
     assert.equal(lines[0][3],label[3],"each label aligns with its own first line");
     assert.ok(lines[0][3]>=912&&lines.at(-1)[3]<=1144,locale+" text must stay inside content area");
     if(lines.length===2)assert.ok(lines[1][3]-lines[0][3]>=parseInt(lines[0][6].split(" ")[1])*1.35);
    }
    assert.ok(contrastLabel[3]-parseInt(contrastLines[0][6].split(" ")[1])-styleLines.at(-1)[3]>=32,"preserve inter-group whitespace even on two-line text");
    assert.ok(texts.some(x=>x[1]===i18n.fortuneCopy(locale).free+"  ·  koolo.app/fortune"&&x[3]===1265));
    assert.ok(!texts.some(x=>x[1]===i18n.fortuneCopy(locale).fallback),"no disclaimer on exported image");
    assert.ok(!texts.some(x=>/PRIVATE|1985|04:10|3\.3999999999999995|bazi-master-|tarot-personality-|vedic-asc-/.test(String(x[1]))));
    assert.ok(texts.length<=16,locale+" no report-length card");
   }
   assert.equal(styles.size,results.length,locale+" "+mode+" styles");
   assert.equal(contrasts.size,results.length,locale+" "+mode+" contrasts");
   assert.equal(urls.size,1,"secondary chart details never change the public invite URL");
   assert.equal(titles.size,1,"same base archetype, different personal copy");
  }
 }
 const tied=model.buildFortuneCardModel("bazi",{dayMaster:"丙",careerProfile:{outputCount:3,resourceCount:3,officerCount:1}},"zh-TW");
 assert.equal(personal.fortuneShareProfile("zh-TW",tied.id,tied.identity.rule),null);
 assert.equal(personal.fortuneShareProfile("zh-TW","bazi-丙","bazi-master-丁-output"),null);
 assert.equal(personal.fortuneShareProfile("zh-TW","bazi-丙","bazi-master-丙-output PRIVATE"),null);
 assert.equal(identity.fortuneShareBaseCore("bazi-丙","zh-TW"),tied.identity.core);
});
test("text-first sharing is localized and keeps image attachment user-controlled",()=>{
 for(const locale of ["zh-TW","en","ja","es","pt-BR","id","fr","de","ko","vi","th"]){
  const text=i18n.fortuneTextShareLabels(locale);
  assert.ok(text.postPreview&&text.textOnly&&text.copyPost&&text.downloadCard&&text.help,locale);
 }
 const dialog=read(fortune("FortuneShareDialog.tsx"));
 assert.match(dialog,/await navigator\.share\(\{text:invitation\}\)/);
 assert.match(dialog,/onClick=\{\(\)=>void shareTextOnly\(\)\}/);
 assert.match(dialog,/onClick=\{\(\)=>void copy\(invitation\)\}/);
 assert.match(dialog,/onClick=\{download\}/);
 assert.match(dialog,/shareLabels\.copyPost/);
 assert.match(dialog,/shareLabels\.downloadCard/);
 assert.match(dialog,/shareLabels\.help/);
 assert.match(dialog,/if\(!navigator\.share\)/);
 assert.doesNotMatch(dialog,/navigator\.share\(\{files:/);
 assert.ok(dialog.indexOf("copy(invitation)")<dialog.indexOf("shareTextOnly()}"));
 const details=dialog.slice(dialog.indexOf('<details className="fortune-share-post"'),dialog.indexOf("</details>"));
 assert.match(details,/<summary>\{shareLabels\.postPreview\}<\/summary>/);
 assert.match(details,/\{invitationPreview\}/);
 assert.match(details,/href=\{url\}/);
 assert.doesNotMatch(details,/>\{url\}<|\sopen[=\s>]/);
 assert.ok(dialog.indexOf("fortune-share-primary")<dialog.indexOf("fortune-share-post"));
 assert.ok(dialog.indexOf("onClick={download}")<dialog.indexOf("fortune-share-post"));
 assert.match(dialog,/result==="unsupported"\)await copy\(invitation\)/);
});
test("native sharing detects files, URL fallback, cancellation, errors and no Web Share",async()=>{
 const build=nav=>load("fortuneCardCanvas.ts",["nativeCollectibleShare"],{navigator:nav}).nativeCollectibleShare;
 let payload;
 const native=build({share:async value=>{payload=value},canShare:()=>true});
 assert.equal(await native({name:"card.png"},"invitation\nhttps://example.com","https://example.com"),"shared");
 assert.ok(payload.files?.length);assert.match(payload.text,/example.com/);
 const urlOnly=build({share:async value=>{payload=value},canShare:()=>false});
 assert.equal(await urlOnly({},"invitation","https://example.com"),"shared");
 assert.equal(payload.url,"https://example.com");assert.equal(payload.files,undefined);
 assert.equal(await build({})({},"message","https://example.com"),"unsupported");
 assert.equal(await build({share:async()=>{throw Object.assign(Error("cancelled"),{name:"AbortError"})}})({},"x","x"),"cancelled");
 await assert.rejects(build({share:async()=>{throw Error("denied")}})({},"x","x"),/denied/);
});
test("reading flow and manual share preview remain connected without automatic reveal",()=>{
 const reading=read(fortune("ReadingPage.tsx"));
 const dialog=read(fortune("FortuneShareDialog.tsx"));
 const home=read(fortune("HomePage.tsx"));
 assert.match(reading,/fortune-collectible-hero/);
 assert.doesNotMatch(reading,/fortune-collectible-date|formatFortuneShareDate/);
 assert.equal((reading.match(/identityDetails=\{<FortuneIdentityCard reading=\{reading!\} onContinue=\{goDeep\} compact\/>\}/g)||[]).length,2);
 assert.doesNotMatch(reading,/labels\.deep|labels\.rawChart/);
 assert.equal((reading.match(/identityEntry=\{identityEntry\}/g)||[]).length,2);
 const bazi=read(fortune("FortuneBaZiFreeSummary.tsx"));
 const overview=read(fortune("ReadingOverview.tsx"));
 assert.ok(bazi.indexOf("{identityEntry}")<bazi.indexOf('className="fortune-bazi-toc"')&&bazi.indexOf('className="fortune-bazi-toc"')<bazi.indexOf('className="fortune-bazi-free-grid"')&&bazi.indexOf('className="fortune-bazi-free-grid"')<bazi.indexOf('className="fortune-bazi-elements"'));
 assert.ok(overview.indexOf("<LocalChartDetails")<overview.indexOf("{identityEntry}")&&overview.indexOf("{identityEntry}")<overview.indexOf('className="fortune-reading-chapters"'));
 const landing=read(fortune("FortuneInviteLanding.tsx"));
 assert.match(landing,/to=\{fortuneInviteNextUrl\(invite\)\}/);
 assert.match(landing,/\{labels\.free\} · \{model\.modeLabel\}/);
 assert.match(landing,/\{labels\.freeNoLogin\}/);
 assert.match(landing,/\.filter\(mode=>mode!==invite\.mode\)/);
 // The approved hero now uses a localized introductory sentence instead of the old small freeNoLogin badge.
 assert.match(home,/className="fortune-home-lede">\{copy\.intro\}/);
 assert.match(home,/fortuneHomeCopy\(locale\)/);
 const {fortuneHomeCopy}=load("fortuneHomeCopy.ts",["fortuneHomeCopy"]);
 assert.match(fortuneHomeCopy("zh-TW").intro,/免費測算，無須登入/);
 assert.match(fortuneHomeCopy("zh-CN").intro,/免费测算，无须登录/);
 assert.match(fortuneHomeCopy("en").intro,/Free readings, no sign-in/);
 for(const [locale,free] of [["ja","無料・ログイン不要"],["es","Gratis, sin iniciar sesión"],["pt-BR","Grátis, sem login"],["id","Gratis tanpa masuk akun"],["fr","Gratuit, sans connexion"],["de","Kostenlos, ohne Anmeldung"],["ko","무료이며 로그인 없이"],["vi","Miễn phí, không cần đăng nhập"],["th","ฟรี ไม่ต้องเข้าสู่ระบบ"]]){
  const localized=fortuneHomeCopy(locale);
  assert.ok(localized.intro.includes(free),locale);
  assert.ok(Object.values(localized).every(value=>typeof value==="string"&&value.length>0),locale);
 }
 const run=reading.slice(reading.indexOf("function completeReading("),reading.indexOf("function ask("));
 assert.match(run,/const result=calculate\(resolved,selectedMode\)/);
 assert.doesNotMatch(run,/login|auth|geminiKey|fetch\(/i);
 assert.match(reading,/\{showInput&&<section className="hero">/,"generic top hero should not precede results");
 assert.match(reading,/fortune-deep-exploration/);
 assert.match(reading,/scrollIntoView/);
 assert.match(reading,/onHeadline=\{setOneLine\}/);
 assert.match(reading,/setReading\(item\);setShareOpen\(false\)/);
 assert.match(reading,/onClick=\{\(\)=>setShareOpen\(true\)\}/);
 assert.match(reading,/FortuneShareDialog reading=\{reading\}/);
 assert.match(home,/parseFortuneInvite\(searchParams\)/);
 assert.match(home,/FortuneInviteLanding invite=\{invite\}/);
 assert.match(dialog,/navigator\.clipboard\?\.writeText/);
 assert.match(dialog,/onCancel=\{event=>\{event\.preventDefault\(\);onClose\(\)\}\}/);
 assert.match(dialog,/nativeCollectibleShare\(file,invitation,url\)/);
 assert.match(dialog,/URL\.createObjectURL\(file\)/);
 assert.match(dialog,/role="status"/);
 assert.doesNotMatch(dialog,/await fetch\(/);
});

test("home date query validates real calendar dates and only prefills",()=>{
 const {validHomeBirthDate}=load("fortuneHomeCopy.ts",["validHomeBirthDate"]);
 for(const date of ["2000-02-29","1985-07-06","2024-12-31"])assert.equal(validHomeBirthDate(date),true,date);
 for(const date of [null,"","2023-02-29","1900-02-29","2026-04-31","2026-13-01","0000-01-01","2026-1-01","2026-01-00","2026-01-01T00:00:00","2026-01-01\n"])assert.equal(validHomeBirthDate(date),false,String(date));
 const reading=read(fortune("ReadingPage.tsx"));
 assert.match(reading,/birthDate:params.get\("birthDate"\)/);
 assert.match(reading,/const birthDate=validHomeBirthDate\(route.birthDate\)\?route.birthDate:null/);
 assert.match(reading,/normalizeProfile\(birthDate\?\{\.\.\.\(recent\?\.profile\|\|saved\),birthDate\}:recent\?\.profile\|\|saved,nextMode\)/);
 assert.match(reading,/if\(!birthDate&&recent&&!actions.validate\(next,nextMode\)\)/);
 assert.match(reading,/const old=!birthDate&&route.historyId\?/);
});
