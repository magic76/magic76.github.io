// Explicit offline regression groups, selected by changed files rather than branch names.
export const groups = {
  release: ['lean-bundle-profile.test.js','publisher-staging.test.js','merge-ready.test.js','ci-fast-path.test.js','crew-spa-publish-race.test.js','quality-gates.test.mjs','teacher-contract-parity.test.js','cloudflare-preview-ci.test.js','quality-debt-audit.test.mjs'],
  labs: ['ai-talk-lab.test.mjs'],
  translation: ['live-translation.test.mjs'],
  video: ['video-tts.test.mjs'],
  live: ['voice-segment.test.mjs','character-voice-policy.test.mjs','crew-live.lifecycle.test.js','voice-engine-contract.test.js','voice-event-replay.test.js','live-model-multilingual-voice.test.js','crew-live.microphone-routing.test.js','tv-phone-mic.test.js','tv-chromium53.test.js','use-live-session-lifecycle.test.js','live-mobile-volume.test.js','mic-denied-text-handoff.test.js','crew-live-text-stream.test.js','collapsible-call-composer.test.js','live-learning-feedback.test.mjs','live-session-close-storage.test.js','live-suggest-replies.test.js','natural-conversation-flow.test.js','natural-speech-delivery.test.mjs','voice-diversity.test.js','voice-runtime-preload.test.js','voice-start-timing.test.js','crew-live-input-worklet.test.js'],
  teacher: ['teacher-inline-board.test.js','teacher-opening-protection.test.js','teacher-teaching-director.test.js','teacher-live-guided-course.test.js','teacher-live-language-mode.test.js','teacher-target-languages.test.js','crew-learn-first-language-gate.test.js','teacher-japanese-english-onboarding.test.js','crew-vocabulary-choices.test.js','teacher-parity-v21.test.js','learning-hub-integration.test.js','english-self-study-quiz.test.js','english-confusing-words.test.js','english-writing-practice.test.js','english-scenarios.test.js','retired-emperor-story.test.js','english-lookup-tools.test.js','english-pronunciation-practice.test.js','pronunciation-live-board.test.js','manual-study-marks.test.js','english-free-games.test.js','english-workplace-practice.test.js','english-irregular-verbs.test.js','english-level-check.test.js','english-listening.test.js','english-word-building.test.js','english-mixed-quiz.test.js','teacher-topic-curriculum.test.js','teacher-text-course-27.test.mjs','teacher-course-expanded-parity.test.js','learning-speech-phrases.test.js','learning-speech-multilingual.test.js','learning-speech-cache.test.js','text-chat-learning.test.js','teacher-contract-parity.test.js','teacher-roster-16-parity.test.js','teacher-memory-language-boundaries.test.js','teacher-live-board.test.js','teacher-live-turn-timing.test.js','teacher-call-materials-lazy.test.js','teacher-board-adaptive-review.test.js','teacher-board-diagnostics.test.mjs'],
  friends: ['friend-live-canvas.test.mjs','friend-unified-live.test.js','friend-memory-failures.test.js','friend-memory-provenance.test.js','friend-voice-opening.test.js','friend-call-chat-bubbles.test.js','friend-no-reply-watchdog.test.js','crew-friend-language-lock.test.js','chat-recall.test.js','short-chat-memory.test.js','live-input-transcription-languages.test.js','live-search-isolation.test.js','friend-call-turn-status.test.mjs','friend-phone-call.test.js','friend-text-flow.test.js','friend-daily-topics.test.js','memory-default-on.test.js'],
  backend: ['character-voice-policy.test.mjs','crew-auth.test.js','crew-auth-schema.test.mjs','koolo-account-linking.test.mjs','koolo-session.test.mjs','admin-display-access.test.js','koolo-admin-allowlist.test.js','koolo-admin-entry.test.js','koolo-billing-consolidation.test.mjs','koolo-db-retirement.test.mjs','koolo-pages-deployment-telegram.test.js','free-quota-display-recovery.test.mjs','account-quota-i18n.test.js','account-voice-exhausted.test.js','account-voice-i18n.test.js','crew-account-session-cache.test.js','crew-account-ai-settings.test.js','crew-account-stats.test.js','crew-retention.test.js','koolo-retention-p1.test.js','guest-trial.test.js','guest-text-chat.test.js','free-daily-quotas.test.mjs','free-voice-meter.test.mjs','koolo-metered-relay.test.mjs','koolo-public-voice-time.test.mjs','koolo-membership.test.mjs','koolo-voice-credits.test.mjs','koolo-admin-voice-credits.test.mjs','koolo-commerce-analytics.test.mjs','koolo-voice-sessions.test.mjs','crew-feedback-admin.test.js','crew-usage.test.js','crew-guest-config-cache.test.js','crew-ux-p0-honest-trial.test.js','crew-ux-p0b-followup.test.js','guest-text-verify-on-send.test.js','guest-home-allowance.test.js','guest-text-error.test.js','crew-feedback.test.js','crew-feedback-telegram.test.js','koolo-trial-endpoint.test.js','koolo-domain-ready.test.js'],
  fortune: ['fortune-cutover.test.mjs','fortune-subdomain.test.mjs','koolo-logo.test.js','ui-language-detection.test.js','fortune-ai-quality.test.js','fortune-report-depth.test.js','fortune-reading-cta.test.js','fortune-information-architecture.test.js','fortune-bazi-free-tier.test.js','fortune-history-loading.test.js','fortune-paid-reports.test.mjs','koolo-paid-book.test.mjs','koolo-paid-book-modes.test.mjs','fortune-report-reader-preview.test.mjs','koolo-purchase-status.test.mjs','koolo-ecpay-live-test.test.mjs','koolo-newebpay-payment.test.mjs','koolo-newebpay-orders.test.mjs','koolo-book-acceptance.test.mjs','koolo-payment-provider-retirement.test.mjs','fortune-price-interest.test.js','fortune-unified-navigation.test.js','fortune-usefulness-a.test.js','fortune-usefulness-b.test.js','fortune-identity.test.js','fortune-mode-covers.test.js','fortune-arrows-67.test.js','fortune-tarot-artwork.test.js','fortune-share-cards.test.js','fortune-daily-card.test.js','fortune-daily-landing.test.js','fortune-private-report-lab.test.mjs','fortune-lab-incremental.test.mjs','fortune-background-workflow.test.mjs','fortune-order-chart-selection.test.js','fortune-structured-reading.test.js','fortune-chat-handoff.test.js','fortune-zoe-reading.test.js','daily-fortune-reader.test.js','crew-daily-fortune-chat.test.js'],
  games: ['role-scene-layout.test.js','crew-mini-games.test.js','crew-play.test.js','game-voice-picker.test.js','game-end-12.test.js','daily-topic-cards.test.js','shorts-post-starter.test.js','shorts-text-first-reply.test.js'],
  story: ['story-experience.test.js'],
  souls: ['time-mirror.test.js','souls-conversation-metrics.test.js','souls-cutout-compat.test.js','souls-explore-analytics.test.js','souls-live-scene-cleanup.test.js','souls-mobile-scroll-safe.test.js','souls-mvp.test.js','souls-object-transform.test.js','souls-person-mask-chat.test.js','souls-personality-face.test.js','souls-photo-face.test.js','souls-random-voice.test.js','souls-reliability.test.js'],
  timeline: ['timeline-contract.test.js','timeline-experiences.test.js','timeline-characters.test.js','timeline-life-book.test.js'],
  shorts: ['shorts-agent-pipeline.test.js','shorts-daily-generator.test.js','shorts-feed.test.js','shorts-post-starter.test.js','content-hub.test.js','shorts-pages-publisher.test.js','shorts-client-validation.test.js','shorts-character-preflight.test.js','shorts-face-crop.test.js','shorts-home-preview.test.js','shorts-photo-quality.test.js','shorts-text-handoff.test.js'],
  seo: ['fortune-cutover.test.mjs','seo-pages.test.js','seo-lastmod-source.test.js','seo-international-publication.test.mjs','seo-live.test.js','seo-market-launch.test.mjs','intent-seo.test.js','editorial-articles.test.js','seo-ctr.test.js','koolo-seo-cutover.test.js','content-hub.test.js','aieo-crawl.test.mjs','bazi-seo.test.js','numerology-seo.test.js','seo-image-metadata.test.mjs','seo-image-v2.test.mjs','seo-guest-trial-copy.test.js'],
  i18n: ['web-i18n.test.js','ui-catalog-audit.test.js','ui-language-detection.test.js','account-quota-i18n.test.js','account-voice-i18n.test.js','bundle-i18n-scope.test.js','ui-nine-locales.test.js','zh-cn-ui.test.js','crew-edge-locale.test.js'],
  shared: ['route-prefetch.test.js','crew-feature-menu.test.js','crew-five-section-navigation.test.js','crew-onboarding.test.js','crew-pwa.test.js','crew-chunk-recovery.test.js','crew-boot-recovery.test.mjs','web-reliability.test.js','crew-home-live-bubble.test.js','crew-learning-p0-ux.test.js','desktop-home-stage.test.js','crew-home-interaction-first.test.js','retired-experiments.test.js','bundle-i18n-scope.test.js','bundle-route-css.test.js','cold-entry-resources.test.js','home-cold-defer.test.js','home-image-priority.test.js','lean-home-legacy-mount.test.js','route-asset-recovery.test.js','crew-pwa-recovery.test.js','crew-safe-update-journey.test.js','primary-navigation-p0.test.mjs','tv-compat.test.js'],
};
groups.teacher.push('english-reading-comprehension.test.js','teacher-conversation-parity.test.js','prompt-composition.test.js','teacher-aux-live-translation.test.js','teacher-call-reply-hints.test.js');
groups.live.push('live-connection-quality.test.mjs','text-openers-easy.test.js','text-chat-next-replies.test.js','prompt-inspection.test.mjs');
groups.shared.push('koolo-logo.test.js','koolo-loader.test.js','koolo-desktop-home.test.js','mobile-home-phase1.test.js','mobile-home-hero-v3.test.js','home-frost-cards.test.js','mobile-home-effects-p1.test.js','mobile-home-first-screen.test.js','lean-home-shortcuts.test.js');
const source = 'web-spa/src/';
export const isLintSource = p => /\.(?:[cm]?js|jsx|tsx?)$/.test(p) && !/(?:^|\/)(?:vendor|node_modules|dist|generated)(?:\/|$)|\.min\.js$|\.d\.ts$/.test(p) && (/^(?:web-spa\/src|functions|workers|server|features|scripts|tests|tools\/quality)\//.test(p) || /^(?:crew[^/]*\.js|vite\.web\.config\.ts)$/.test(p));
groups.teacher.push('learn-hub-redesign.test.mjs','japanese-lessons.test.js','english-daily-self-study.test.js','teacher-textbook-camera-webview.test.js','teacher-camera-hand-pointer.test.js','live-end-return-navigation.test.js');
export function plan(paths, available) {
  const selected = new Set(), names = new Set(), missing = [];
  const add = (...keys) => keys.forEach(k => names.add(k));
  let full = false;
  for (const p of paths) {
    if (/^tests\/[^/]+\.test\.(?:js|mjs)$/.test(p)) { if (available.has(p.slice(6))) selected.add(p); continue; }
    if (/^(?:package(?:-lock)?\.json|vite\.web\.config\.ts|web-spa\/tsconfig\.json)$/.test(p)) full = true;
    if (/^crew-live|^web-spa\/src\/live\/|^features\/(?:live|teacher)\//.test(p)) add('live','teacher','friends');
    if (/^(?:scripts\/(?:merge-ready|ci-fast-path)\.cjs|scripts\/stage-publisher\.sh|scripts\/check-bundle\.mjs|\.github\/workflows\/(?:merge-ready-shadow|crew-spa|crew-shorts-pages|crew-briefing-daily|crew-shorts-daily-generate)\.yml)$/.test(p)) add('release');
    if (p.startsWith(source+'labs/')) add('labs');
    if (p.startsWith(source+'translation/') || p===source+'App.tsx' || p===source+'pages/ExploreSectionPage.tsx' || p===source+'live/useLiveSession.ts') add('translation');
    if (p.startsWith(source+'teacher/')) add('teacher','live');
    if (p.startsWith(source+'friends/')) add('friends','live');
    if (/^(?:functions|workers|server|migrations)\//.test(p)) add('backend');
    // Frontend quota, auth, feedback, analytics and billing clients share backend contracts.
    if (/^(?:web-spa\/src\/|features\/|crew[^/]*\.js$)/.test(p) && /auth|guest|quota|feedback|usage|analytics|retention|membership|credit|payment|purchase|ecpay|account/i.test(p)) add('backend');
    if (/video|tts/i.test(p)) add('video');
    if (/^scripts\/.*(?:pwa|prepare-cloudflare)/i.test(p)) add('shared');
    if (/^web-spa\/src\/fortune\//.test(p)) add('fortune','backend');
    if (/^(?:social\/|assets\/|web-spa\/public\/|web-spa\/index\.html$|tv\/|manifest|favicon|sw\.js$|service-worker)/i.test(p)) add('shared');
    if (/^(?:social\/|scripts\/prepare-cloudflare\.mjs$|config\/seo|_headers$|_redirects$|_routes\.json$)/.test(p)) add('seo');
    if (/^scripts\/(?:quality(?:-plan|-reporter)?\.mjs|verify-teacher-.*\.cjs)$/.test(p)) add('release');
    if (/ecpay|newebpay|purchase|membership|payment|fortune|paid-book/i.test(p) && /^(?:web-spa\/src|functions|workers|server|migrations|features)\//.test(p)) add('fortune','backend');
    if (p.startsWith(source+'games/') || p.startsWith('games/')) add('games','live');
    if (p.startsWith(source+'story/') || p.startsWith('story/')) add('story');
    if (p.startsWith(source+'timeline/')) add('timeline');
    if (p.startsWith(source+'souls/') || p===source+'analytics/SoulsUsagePanel.tsx') add('souls');
    if (/shorts/i.test(p) && !p.startsWith('tests/')) add('shorts');
    if (/^(?:web-spa\/src\/i18n\/|config\/ui-locales\.json|scripts\/check-ui-locales\.mjs)/.test(p)) add('i18n','shared');
    if (/^(?:scripts\/[^/]*(?:seo|ssg)|sitemap\.xml|robots\.txt|web-spa\/src\/guides\/|content\/)/.test(p)) add('seo');
    if (/^contracts\//.test(p)) add('live','teacher','friends');
    if (p.startsWith(source) && !/^web-spa\/src\/(?:live|teacher|friends|fortune|games|story|timeline|guides|i18n)\//.test(p)) add('shared','live','teacher','friends');
    if (/^(?:crew\.js|crew\.css|crew-live-ui\.js|features\/)/.test(p)) add('shared','live');
  }
  // Keep learning regressions local to the surfaces that own them.
  const selectFor = (pattern, tests) => {
    if (!paths.some(path=>pattern.test(path))) return;
    for (const test of tests) {
      if (available.has(test)) selected.add('tests/'+test);
      else missing.push(test);
    }
  };
  selectFor(/^(?:tools\/phoneme-lab\/|web-spa\/src\/analytics\/(?:PhonemeLabPage|phonemeEngine|phonemeFeedback|phonemeLab))/, ['phoneme-lab.test.mjs','phoneme-calibrate.test.mjs','phoneme-alignment.test.mjs']);
  selectFor(/^(?:crew-live\.js$|web-spa\/src\/(?:lib\/runtime\.ts|live\/(?:sessionRecall|useLiveSession)\.|analytics\/PromptInspectorPage\.))/,
    ['session-recall.test.mjs']);
  selectFor(/^web-spa\/src\/components\/(AppChrome|mobileNavigation|desktopNavigation)\./,
    ['bottom-nav-frost.test.js','voice-portal.test.js']);
  selectFor(/^web-spa\/src\/pages\/(VoicePortalPage|voicePortal|PhotoMoment|photoMoment|useHomePhotoMoment|LearnCollectionWall|learnCollectionWall|NotesPage|photoNoteMedia|PhotoNoteClass|voiceNoteStore)\./,
    ['home-orb-photo.test.js','voice-portal.test.js','learn-collection-wall.test.mjs','notes-tab.test.mjs','voice-notes.test.mjs','photo-note-class.test.js']);
  selectFor(/^web-spa\/src\/(pages\/(LearnSectionPage|learnHub)|teacher\/(PictureEnglishEntryCard|pictureStoryCourse|pictureStoryData|practiceResume)|i18n\/locales\/[^/]+\/lesson)\./,
    ['learn-say-study-practice.test.js','crew-learn-hub-mobile.test.js','picture-english-mvp.test.js']);
  selectFor(/^web-spa\/src\/teacher\/(practiceResume|learningReview|SwipeVocabularyChallenge|swipeVocabulary)\./,
    ['english-vocabulary-review.test.js']);
  selectFor(/^(?:web-spa\/src\/teacher\/duckTheaterV2\/|web-spa\/public\/images\/duck-theater-v2\/)/,
    ['duck-theater-v2.test.mjs']);
  selectFor(/^(?:web-spa\/src\/teacher\/(?:TheaterShelf|theaterShelf)\.|web-spa\/public\/images\/theater-covers\/|scripts\/(?:theater-cover-directives|render-theater-covers)\.)/,
    ['duck-theater-v2.test.mjs','crew-learn-hub-mobile.test.js']);
  selectFor(/^(?:web-spa\/src\/teacher\/(?:godotStageProtocol|useGodotStage|PictureEnglishDuckShow)\.|web-spa\/src\/teacher\/duckTheaterV2\/DuckTheaterV2Stage\.|experiments\/godot-stage\/)/,
    ['godot-stage-protocol.test.mjs']);
  if (paths.some(p=>/^web-spa\/src\/(?:pages\/(?:LearnSectionPage|learnHub)|teacher\/(?:dailyMilestones|learningToday|learnStartOptions))\./.test(p))) {
    for (const name of ["learn-daily-milestones.test.mjs"]) {
      if (available.has(name)) selected.add("tests/"+name); else missing.push(name);
    }
  }
  if (paths.some(p=>/^web-spa\/src\/analytics\/(?:UsageDashboardPage|UsageHistoryDiagnostics|UsageExportControls|usageExport|usage-dashboard)\./.test(p))) {
    const name='usage-export.test.js';
    if (available.has(name)) selected.add('tests/'+name);
    else missing.push(name);
  }
  if (paths.some(p=>/^web-spa\/src\/pages\/(?:StartLandingPage|startLandingData|startLanding\.css|FirstSentencePage|firstSentenceData)\./.test(p))) {
    for (const name of ["start-landing.test.js","first-sentence.test.js"]) {
      if (available.has(name)) selected.add("tests/"+name); else missing.push(name);
    }
  }
  if (paths.some(p=>p===source+'App.tsx'||p==='scripts/prepare-cloudflare.mjs'||p===source+'analytics/UsageDashboardPage.tsx'||p.startsWith(source+'sandbox/'))) {
    const name='live-sandbox.test.mjs';
    if (available.has(name)) selected.add('tests/'+name);
    else missing.push(name);
  }
  // The native Back event crosses router and call controls, but not every shared UI/Live file.
  if (paths.some(p=>[
    'web-spa/src/App.tsx',
    'web-spa/src/runtime/androidBack.ts',
    'web-spa/src/runtime/primaryNavigation.ts',
    'web-spa/src/lib/platform.ts',
    'web-spa/src/friends/FriendCallControls.tsx',
    'web-spa/src/live/LiveControls.tsx',
    'web-spa/src/teacher/EnglishAssessmentPage.tsx'
  ].includes(p))) {
    const name='android-shell-back.test.js';
    if (available.has(name)) selected.add('tests/'+name);
    else missing.push(name);
  }
  if (paths.includes('web-spa/src/live/secondLiveProvider.ts')) {
    for (const name of ['second-live-provider.test.js','second-live-provider-runtime.test.js']) {
      if (available.has(name)) selected.add('tests/'+name);
      else missing.push(name);
    }
  }
  if (paths.some(p=>/^web-spa\/src\/(?:pages\/(?:LearnSectionPage|LearnCollectionWall|VoiceNotes|voiceNoteStore|voiceNotes|PhotoNotes|homePhotoHandoff)|teacher\/syncTeachingSpeech|friends\/FriendHomePhoto)\./.test(p))) {
    if (available.has('voice-notes.test.mjs')) selected.add('tests/voice-notes.test.mjs');
    else missing.push('voice-notes.test.mjs');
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
