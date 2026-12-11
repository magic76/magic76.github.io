# Koolo Prompt registry (P0)

Source inventory baseline: master `e8b1b2352dc17f6cca13f5803012610306fd847f`. Stable IDs below refer to source-owned prompt families; Git is the version history. This is a static developer inventory, not a runtime registry or a bundle entry point. New or moved model instructions must update the relevant row in the same PR. Source files remain lazy-loaded with their owning feature.

| ID | Authoritative source / assembly |
| --- | --- |
| teacher.conversation | `web-spa/src/teacher/teacherPolicy.ts`, `teacherProfiles.ts`, `teacherOpeningPrompts.ts`, `LivePage.tsx` |
| teacher.language | `web-spa/src/teacher/teacherLanguage.ts`, `teacherLanguageGuidance.ts`, `teacherAccent.ts`, `readingLanguagePolicy.ts` |
| teacher.reading | `web-spa/src/teacher/pronunciationCoachPolicy.ts`, `PronunciationPage.tsx`, `pronunciationFeedback.ts`, `pronunciationDebug.ts`, `pronunciationIndependentAnalysis.ts` |
| teacher.board | `web-spa/src/teacher/boardProtocol.ts`, `InlineTeacherBoard.tsx`, `syncTeachingPlan.ts`, `teacherReplyComposer.ts`, `TeacherBoardPage.tsx` |
| teacher.course | `web-spa/src/teacher/liveCourseGuide.ts`, `inlineLessonEngine.ts`, `grammarExplanation.ts`, `TextbookPage.tsx`, `courseEvaluation.ts` |
| teacher.memory | `web-spa/src/teacher/studentMemory.ts`, `teacherPracticeHistory.ts`, `features/teacher/reports/session-report.js` |
| friend.conversation | `web-spa/src/friends/friendMemory.ts`, `friendLanguage.ts`, `FriendLiveConversation.tsx`, `web-spa/src/characters/lifeBook.ts` |
| friend.text | `web-spa/src/live/liveTextChat.ts`, `TextChatPanel.tsx`, `textChatReplies.ts`, `shortsTextContext.ts` |
| shared.voice | `web-spa/src/live/naturalSpeechDelivery.mjs`, `voiceIdentity.ts`, `useLiveSession.ts`, `crew-live.js`, `crew-live-ui.js` |
| shared.feedback | `web-spa/src/live/learningFeedback.mjs`, `suggestReplies.ts`, `replyHintText.ts`, `secondLiveProvider.ts`, `searchGroundedText.ts`, `web-spa/src/friends/callTranslate.ts` |
| shared.text-provider | `crew.js`, `workers/guest-trial/text-chat.mjs` |
| labs.talk | `web-spa/src/labs/talkSession.mjs`, `guidedTalk.mjs`, `debateTalk.mjs` |
| labs.sandbox | `web-spa/src/sandbox/SandboxLab.tsx`, `web-spa/src/pages/GeminiConnectionPanel.tsx` |
| games.live | `web-spa/src/games/MiniGameFrame.tsx`, `FriendGomokuPage.tsx`, `CrewPlayGamePage.tsx`, `TabooGamePage.tsx`, `judgeTwentySpeech.ts`, `judgeMysterySpeech.ts`, `wordGameTools.mjs` |
| games.generate | `web-spa/src/games/generateMystery.ts`, `generateTwentyItem.ts` |
| story.live | `web-spa/src/story/LivePage.tsx`, `player/useStoryNarrator.ts`, `features/story/create/generator.js`, `features/story/physical/analyzer.js`, `features/shared/gemini-vision.js` |
| fortune.live | `web-spa/src/fortune/LivePage.tsx`, `dailyAi.ts`, `zoeDailyReading.ts`, `FortuneFollowUp.tsx`, `web-spa/src/teacher/fortuneSpeaking.ts` |
| fortune.report | `server/koolo-fortune-report-lab.mjs`, `server/koolo-fortune-lab-core.mjs` |
| timeline.live | `web-spa/src/timeline/TimelineLivePage.tsx`, `timelineEcho.ts` |
| character.live | `web-spa/src/souls/SoulChat.tsx`, `web-spa/src/mate/MatePage.tsx` |
| device.legacy | `web-spa/src/tv/legacy53.ts` |
| editorial.generation | `scripts/generate-shorts-daily.mjs`, `scripts/generate-briefing.mjs`, `scripts/shorts-provider-adapter.mjs`, `content/crew-shorts/editorial/*/image-prompts.json` |

## Assembly and invariants

- Use `web-spa/src/live/composePrompt.ts` when assembling authored blocks for teacher and reading sessions. Only identical whole blocks are deduplicated; the last position wins. Never use fuzzy matching on model examples, user input, tool specifications or memory.
- System instructions, opening instructions, reconnect controls, tool rules and user data are distinct channels. Repeating a rule across separate messages can be intentional; do not globally deduplicate them.
- Keep reading assessment distinct from ordinary conversation and roleplay. Language choice, evidence requirements and tool permissions must not be overridden by personality or speech style. Do not remove evidence safeguards just to reduce tokens.
- Use typed session mode/config for program decisions. Prompt prose is not an application state protocol. Text chat accepts explicit friend mode with persisted settings as fallback; Live teacher reconnect uses explicit roleplay mode.
- Tool permissions, quotas and data validation remain enforced by code, not a model instruction. Never log full user-specific prompts, memory, credentials or transcripts.
- Add regression tests for assembly and feature behavior; verify exact head CI and bundle sizes. Semantic rewrites and real model evals are separate changes.

## Inventory coverage

Initial source inventory from GitHub code search (systemInstruction, openingPrompt, prompt, mode-specific builders) plus direct inspection of the teacher, reading and text-chat paths. It excludes non-model UI prompts, self-study questions, generated assets and tests. Search indexing is not an exhaustive repository walk; additional inline helpers and runtime messages must be inventoried as they are found. The registry does not claim that every legacy prompt has already been migrated.

## Local Prompt Inspector (P1-1)

The admin-only `/usage/prompts` page verifies access with the existing `/api/usage/admin` endpoint. It arms a single same-tab Live setup capture (10-minute expiry) using a catalog of explicitly approved policy constants, pure language-rule builders with allowlisted metadata, and fixed metadata values. The actual setup System Instruction, configured opening and tool names are observed after the WebSocket setup send, not after model acknowledgement. Only exact allowlisted text is retained; all unmatched ranges are represented by UTF-16 character counts. Unknown metadata and tool names are masked. No prompt text is persisted, sent to analytics, or uploaded. The redacted report can be copied explicitly. Capture is disabled by default and cleared on reload, expiry or explicit clear. The first version covers the shared teacher, reading and friend Live path; it does not inspect subsequent turns, separate text providers, retry-opening payloads, or other Live entry points. Duplicate counts concern known exact blocks only, not semantic conflicts. The build identifier is included for comparison; token estimates and semantic model evaluations remain follow-up work.

## P0 content consistency

- Voice delivery follows the session's language policy; it never selects the reply language.
- Ordinary natural teacher conversation responds to the learner’s meaning and quietly marks at most one grounded correction through the existing feedback tool. If the tool is unavailable, continue naturally without unsolicited spoken correction; explicit requests for teaching are answered normally. Focused practice, guided lessons (including personalized feedback), review, fortune and immersive roleplay retain their distinct policies. Friend and dedicated board feedback remain silent. Guest negotiation uses the same predicate as BYOK. Explicit opt-out, selected teaching language and evidence rules remain in force. Roleplay stays in character.
- Friend system language control is emitted once at the tail (preserving the existing guest truncation guard). Teacher and friend opening directives are emitted once; reconnect directives are independent. Easy text has a strict beginner opening and adapts gradually after the first three replies.
- Reading-specific assessment, evidence and board rules are unchanged. No shared Android behavior contract changes; Web-specific correction routing conforms to the existing role boundaries.

## Reading-specific policy

Reading sessions use a dedicated language directive (setup, opening and reconnect), rather than the tutor's first-turn modeling/scaffolding. The coach follows assignment/wait, listen/align, diagnose, display/teach and recheck/continue stages. The language-specific checklist owns phonology; CEFR assignment guides only control vocabulary, syntax and length, not the diagnostic standard. English-only IPA/stress card format remains English-only. All evidence-backed findings and uncertain attempted spans remain eligible for complete visual and spoken feedback, with no correction count limit. No new model calls or tool schema changes.
