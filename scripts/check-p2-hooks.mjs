import fs from 'node:fs';
const report=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const allRulesClean=['web-spa/src/components/DesktopLivePanel.tsx','web-spa/src/components/CrewFeatureMenuPanel.tsx','web-spa/src/analytics/UsageDashboardPage.tsx','web-spa/src/analytics/FreeQuotaPanel.tsx','web-spa/src/briefing/BriefingBoardPage.tsx','web-spa/src/live/useLiveSession.ts'];
const eventHandlers=['web-spa/src/books/BooksPage.tsx','web-spa/src/fortune/FortuneDailyCard.tsx','web-spa/src/games/WerewolfPage.tsx'];
const findings=report.lint.findings.filter(item=>(allRulesClean.includes(item.file)&&item.rule.startsWith('react-hooks/'))||(eventHandlers.includes(item.file)&&item.rule==='react-hooks/rules-of-hooks'));
if(findings.length){for(const item of findings)console.error(JSON.stringify(item));process.exitCode=1;}
else console.log('Targeted Hooks diagnostics: 0; 9 affected modules verified.');
