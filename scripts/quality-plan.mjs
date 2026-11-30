// Explicit offline regression groups. Preserve existing CI gates during rollout.
export const groups = {
  release: ['lean-bundle-profile.test.js','publisher-staging.test.js','merge-ready.test.js','ci-fast-path.test.js','crew-spa-publish-race.test.js'],
  labs: ['ai-talk-lab.test.mjs'],
  live: ['crew-live.lifecycle.test.js','crew-live.microphone-routing.test.js','tv-phone-mic.test.js','tv-chromium53.test.js','use-live-session-lifecycle.test.js','live-mobile-volume.test.js','mic-denied-text-handoff.test.js','crew-live-text-stream.test.js','collapsible-call-composer.test.js','live-learning-feedback.test.mjs'],
  teacher: ['teacher-inline-board.test.js','teacher-opening-protection.test.js','teacher-teaching-director.test.js','teacher-live-guided-course.test.js','teacher-live-language-mode.test.js','teacher-target-languages.test.js','crew-learn-first-language-gate.test.js','teacher-japanese-english-onboarding.test.js','crew-vocabulary-choices.test.js','teacher-parity-v21.test.js','learning-hub-integration.test.js','english-self-study-quiz.test.js','english-confusing-words.test.js','english-writing-practice.test.js','english-scenarios.test.js','english-lookup-tools.test.js','english-pronunciation-practice.test.js','manual-study-marks.test.js','english-free-games.test.js','english-workplace-practice.test.js','english-irregular-verbs.test.js','english-level-check.test.js','english-listening.test.js','english-mixed-quiz.test.js'],
  friends: ['friend-unified-live.test.js','friend-memory-failures.test.js','friend-memory-provenance.test.js','friend-voice-opening.test.js','friend-call-chat-bubbles.test.js','friend-no-reply-watchdog.test.js','crew-friend-language-lock.test.js'],
  backend: ['crew-auth.test.js','guest-trial.test.js','guest-text-chat.test.js','free-daily-quotas.test.mjs','koolo-membership.test.mjs','koolo-voice-credits.test.mjs','crew-feedback-admin.test.js','crew-usage.test.js'],
  fortune: ['fortune-ai-quality.test.js','fortune-report-depth.test.js','fortune-bazi-free-tier.test.js','fortune-history-loading.test.js','fortune-paid-reports.test.mjs','koolo-purchase-status.test.mjs','koolo-ecpay-live-test.test.mjs'],
  games: ['crew-mini-games.test.js','crew-play.test.js','game-voice-picker.test.js','game-end-12.test.js'],
  story: ['story-experience.test.js'],
  timeline: ['timeline-contract.test.js','timeline-experiences.test.js','timeline-echo-isolation.test.js'],
  shorts: ['shorts-agent-pipeline.test.js','shorts-daily-generator.test.js','shorts-feed.test.js','shorts-post-starter.test.js'],
  seo: ['seo-pages.test.js','seo-lastmod-source.test.js','seo-international-publication.test.mjs','seo-live.test.js'],
  i18n: ['web-i18n.test.js','ui-catalog-audit.test.js','ui-language-detection.test.js'],
  shared: ['crew-feature-menu.test.js','crew-five-section-navigation.test.js','crew-onboarding.test.js','crew-pwa.test.js','crew-chunk-recovery.test.js','web-reliability.test.js','crew-home-live-bubble.test.js','crew-learning-p0-ux.test.js'],
};
groups.teacher.push('english-reading-comprehension.test.js');
groups.shared.push('koolo-desktop-home.test.js','mobile-home-phase1.test.js','mobile-home-hero-v3.test.js','home-frost-cards.test.js','mobile-home-effects-p1.test.js','mobile-home-first-screen.test.js','lean-home-shortcuts.test.js');
const source = 'web-spa/src/';
export const isLintSource = p => /\.(?:[cm]?js|jsx|tsx?)$/.test(p) && !/(?:^|\/)(?:vendor|node_modules|dist|generated)(?:\/|$)|\.min\.js$|\.d\.ts$/.test(p) && (/^(?:web-spa\/src|functions|workers|features|scripts|tests|tools\/quality)\//.test(p) || /^(?:crew[^/]*\.js|vite\.web\.config\.ts)$/.test(p));
groups.teacher.push('english-daily-self-study.test.js');
export function plan(paths, available) {
  const selected = new Set(), names = new Set(), missing = [];
  const add = (...keys) => keys.forEach(k => names.add(k));
  let full = false;
  for (const p of paths) {
    if (/^tests\/[^/]+\.test\.(?:js|mjs)$/.test(p)) { if (available.has(p.slice(6))) selected.add(p); continue; }
    if (/^(?:package(?:-lock)?\.json|vite\.web\.config\.ts|web-spa\/tsconfig\.json)$/.test(p)) full = true;
    if (/^crew-live|^web-spa\/src\/live\/|^features\/(?:live|teacher)\//.test(p)) add('live','teacher','friends');
    if (/^(?:scripts\/(?:merge-ready|ci-fast-path)\.cjs|scripts\/stage-publisher\.sh|scripts\/check-bundle\.mjs|\.github\/workflows\/(?:merge-ready-(?:shadow|tests)|crew-spa|crew-shorts-pages|crew-briefing-daily|crew-shorts-daily-generate)\.yml)$/.test(p)) add('release');
    if (p.startsWith(source+'labs/')) add('labs');
    if (p.startsWith(source+'teacher/')) add('teacher','live');
    if (p.startsWith(source+'friends/')) add('friends','live');
    if (/^(?:functions|workers|server|migrations)\//.test(p)) add('backend');
    if (/ecpay|purchase|membership|payment|fortune/i.test(p) && /^(?:web-spa\/src|functions|workers|server|migrations|features)\//.test(p)) add('fortune','backend');
    if (p.startsWith(source+'games/') || p.startsWith('games/')) add('games','live');
    if (p.startsWith(source+'story/') || p.startsWith('story/')) add('story');
    if (p.startsWith(source+'timeline/')) add('timeline');
    if (/shorts/i.test(p) && !p.startsWith('tests/')) add('shorts');
    if (/^(?:web-spa\/src\/i18n\/|config\/ui-locales\.json|scripts\/check-ui-locales\.mjs)/.test(p)) add('i18n','shared');
    if (/^(?:scripts\/[^/]*(?:seo|ssg)|sitemap\.xml|robots\.txt|web-spa\/src\/guides\/|content\/)/.test(p)) add('seo');
    if (/^contracts\//.test(p)) add('live','teacher','friends');
    if (p.startsWith(source) && !/^web-spa\/src\/(?:live|teacher|friends|fortune|games|story|timeline|guides|i18n)\//.test(p)) add('shared','live','teacher','friends');
    if (/^(?:crew\.js|crew\.css|crew-live-ui\.js|features\/)/.test(p)) add('shared','live');
  }
  if (names.has('teacher')) {
    if (!available.has('english-self-study-history.test.js')) missing.push('english-self-study-history.test.js');
    else selected.add('tests/english-self-study-history.test.js');
  }
  if (paths.some(p=>/^web-spa\/src\/teacher\/(?:vocabulary|VocabularyPage|androidVocabularySeed)/.test(p))) {
    if (!available.has('english-vocabulary-review.test.js')) missing.push('english-vocabulary-review.test.js');
    else selected.add('tests/english-vocabulary-review.test.js');
  }
  if (paths.includes('web-spa/src/teacher/dailyPhrases.ts')) {
    if (!available.has('learning-material-language.test.js')) missing.push('learning-material-language.test.js');
    else selected.add('tests/learning-material-language.test.js');
  }
  for (const name of names) for (const t of groups[name]) { if (!available.has(t)) missing.push(t); else selected.add('tests/'+t); }
  if (full) for (const t of available) if (/\.test\.(?:js|mjs)$/.test(t)) selected.add('tests/'+t);
  return { groups: [...names].sort(), tests: [...selected].sort(), missing: [...new Set(missing)].sort(), full };
}
export function additions(before, after) {
  const counts = new Map();
  for (const key of before) counts.set(key,(counts.get(key)||0)+1);
  return after.filter(key => { const n=counts.get(key)||0; if(n) {counts.set(key,n-1);return false;} return true; });
}
