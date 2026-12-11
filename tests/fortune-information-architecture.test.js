const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");

test("Fortune home prioritizes BaZi, retains all methods and adapts to local profile without free history",()=>{
 const src=read("web-spa/src/fortune/HomePage.tsx");
 const hero=src.indexOf('className="hero fortune-journey-hero"'),examples=src.indexOf('className="fortune-example-grid"'),create=src.indexOf('id="fortune-new-reading"'),faq=src.indexOf('className="fortune-home-section fortune-home-faq"');
 assert.ok(hero>=0&&hero<examples&&examples<create&&create<faq);
 assert.match(src,/<Link className="fortune-home-primary" to=\{returnChart\}>/);
 assert.match(src,/returnChart=recent\?"\/fortune\/reading\?mode="\+recent\.mode\+"&from=profile&chart="/);
 assert.match(src,/<a className="fortune-home-secondary" href="#fortune-new-reading" onClick=\{scrollToHomeSection\}>/);
 assert.match(src,/if\(validHomeBirthDate\(birthDate\)\)nav\("\/fortune\/reading\?mode=bazi&birthDate="\+encodeURIComponent\(birthDate\)\)/);
 assert.match(src,/<form className="fortune-home-mini" onSubmit=\{start\}>/);
 assert.match(src,/type="date" required value=\{birthDate\}/);
 for(const mode of ["bazi","tarot","vedic"])assert.ok(src.includes('to="/fortune/reading?mode='+mode+'"'));
 assert.equal((src.match(/<FortuneDailyCard chartHash=\{chartHash\}\/>/g)||[]).length,1);
 assert.doesNotMatch(src,/samplePillars|fortune-sample|annualGuides|fortune-home-year|DailyProfileManager|\/fortune\/migrate|readFortuneHistoryPreviews|fortune-history-row|fortune-journey-history|fortune-journey-primary|landing\.continue|\/fortune\/live\?from=daily|landing\.exploreOther/);
 assert.ok(src.indexOf('<ProductDiscoverability product="fortune"/>')>faq);
 assert.match(src,/href="\/fortune\/bazi\/"/);assert.match(src,/href="\/fortune\/numerology\/"/);
 assert.match(src,/to="\/fortune\/purchases"/);
});
test("approved mobile hierarchy is scoped, readable and accessible",()=>{
 const css=read("web-spa/src/fortune/unifiedHome.css");
 assert.match(css,/body\.fortune-home-theme\{background:#FAF6EF;color:#26223C/);
 assert.match(css,/max-width:430px/);
 assert.match(css,/\.fortune-journey-hero h1\{font-size:34px/);
 assert.match(css,/\.fortune-journey-home h2\{font-size:22px/);
 assert.match(css,/\.fortune-example-card\{[^}]*background:#2E2A52/);
 assert.match(css,/\.fortune-example-grid\{[^}]*repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(css,/\.fortune-journey-create \.fortune-home-grid\{display:grid;grid-template-columns:minmax\(0,1fr\)/);
 assert.match(css,/prefers-reduced-motion:reduce/);
 assert.ok([...css.matchAll(/font-size:(\d+)px/g)].every(match=>Number(match[1])>=12));
});

test("Fortune home keeps the exact shared SSG header and the approved inner layout",()=>{
 const chrome=read("web-spa/src/components/AppChrome.tsx");
 const css=read("web-spa/src/fortune/unifiedHome.css");
 const layout=read("web-spa/src/fortune/FortuneLayout.tsx");
 assert.match(chrome,/const fortuneHome=product==="fortune"&&\/\^\\\/fortune\\\/\*\$\/\.test\(location\.pathname\)/);
 const header=chrome.slice(chrome.indexOf('{fortuneHome?<header'),chrome.indexOf(':<header className="app-header">',chrome.indexOf('{fortuneHome?<header')));
 assert.ok(header.startsWith('{fortuneHome?<header className="app-header"><div className="fortune-home-header">'));
 assert.match(header,/<Link className="fortune-home-brand" to="\/fortune"/);
 assert.match(header,/<small>FORTUNE<\/small><\/Link>\{headerAction\}<\/div><\/header>$/);
 assert.match(layout,/headerAction=\{signedIn\?<Link className="fortune-header-history" to="\/fortune\/purchases">/);assert.match(layout,/fetchAccountSession\(\)\.then\(session=>\{if\(active\)setSignedIn\(Boolean\(session\.user\)\)\}/);
 assert.match(css,/body\.fortune-home-theme \.app-header\{position:static;background:transparent;backdrop-filter:none;border-bottom:0\}/);
 assert.match(css,/\.fortune-home-header\{display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:18px;padding-bottom:6px\}/);
 assert.match(read("web-spa/src/App.tsx"),/<GlobalNav active=\{active\}/);
});

test("PR integration groups deeper actions after the free reading instead of resurrecting competing tabs",()=>{
 const src=read("web-spa/src/fortune/ReadingPage.tsx");
 const overview=read("web-spa/src/fortune/ReadingOverview.tsx");
 assert.doesNotMatch(src,/className="fortune-ai-entry"|CrewAI\.call|FortuneFollowUp|reading\.aiStyle/);
 assert.ok(src.indexOf("<FortuneReadingOverview")<src.indexOf('className="fortune-reading-services"'));
 assert.ok(src.indexOf('className="fortune-reading-services"')<src.indexOf("<PaidBookEntry"));
 assert.doesNotMatch(src,/FortunePriceInterest|fortune-reading-services-title|<summary>\{labels\.details\}/);
 assert.match(src,/<FortuneReadingOverview mode=\{reading!\.mode\}/);
 assert.doesNotMatch(src,/labels\.rawChart|labels\.deep|<Result result=/);
 assert.equal((src.match(/identityDetails=\{<FortuneIdentityCard/g)||[]).length,2);
 const finalActions=src.slice(src.indexOf('className="fortune-reading-services"'),src.indexOf('className="fortune-reading-end"'));
 assert.doesNotMatch(finalActions,/fortune-ai-entry-button|FortuneFollowUp|FortunePriceInterest|<h3/);
 assert.equal((finalActions.match(/<PaidBookEntry/g)||[]).length,1);
 assert.match(finalActions,/<AdminBaZiVoiceEntry>/);
 assert.equal((src.match(/className="fortune-ai-entry-button"/g)||[]).length,0);
 assert.equal((src.match(/className="fortune-teacher-primary-action"/g)||[]).length,1);assert.match(src,/\["career","keyYears","relationships"\]\.map\(topic=>[\s\S]*?onClick=\{\(\)=>ask\(topic\)\}/);
 assert.match(src,/reading!\.mode==="bazi"\?<AdminBaZiVoiceEntry>\{teacherAction\}\{showAiSetup==="voice"&&teacherSetup\}<\/AdminBaZiVoiceEntry>:<div className="fortune-conversation-actions">\{teacherAction\}\{showAiSetup==="voice"&&teacherSetup\}/);
 assert.doesNotMatch(src,/role="tablist"|fortune-teacher-invite|fortune-teacher-followup/);
 assert.match(overview,/fortune-reading-data/);
 for(const expression of ["CrewFortuneBaZi.calculate","CrewFortuneTarot.calculate","CrewFortuneVedicEnrich.enrich","FortuneShareDialog"]){
  assert.ok(src.includes(expression),expression);
 }
});

test("ordinary Fortune hub keeps creation prominent, daily deep links start with the daily card, and profile editing is secondary",()=>{
 const home=read("web-spa/src/fortune/HomePage.tsx");
 const profiles=read("web-spa/src/fortune/DailyProfileManager.tsx");
 const books=read("web-spa/src/fortune/PurchasedReportsPage.tsx");
 assert.ok(home.indexOf("{dailyIntent?dailySection:null}")<home.indexOf('className="hero fortune-journey-hero"'));
 assert.equal((home.match(/\bdailySection\b/g)||[]).length,2);
 assert.doesNotMatch(home,/<DailyProfileManager/);
 assert.match(books,/hasProfile===true\?<FortuneDailyCard\/>/);
 assert.ok(books.indexOf('id="fortune-books-daily-title"')<books.indexOf("<DailyProfileManager/>")&&books.indexOf("<DailyProfileManager/>")<books.indexOf('{status==="login"&&'));
 assert.match(books,/hasProfile===false\?[\s\S]*?to="\/fortune"/);
 assert.match(profiles,/<details ref=\{detailsRef\} className="section daily-profile-manager" id="daily-profiles">/);
 assert.match(profiles,/location.hash==="#daily-profiles"/);
});
