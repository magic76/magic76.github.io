import type { EnglishScenario } from "../englishScenarios";
import { resolveLineChoreography, resolveLineReactions, resolveScenarioStageTheme } from "../scenarioTheaterScenes";
import type { CatV2Pose, DuckV2Pose, TheaterBeat, TheaterEpisode, TheaterSceneId, TheaterSfxId } from "./types";

function mapDuckActionToV2Pose(action: string): DuckV2Pose {
  if (action === "wave") return "shared_wave";
  if (action === "point") return "shared_point";
  if (action === "aha") return "shared_aha";
  if (action === "celebrate") return "shared_celebrate";
  if (action === "think") return "shared_think";
  if (action === "dance") return "shared_dance";
  if (action === "surprised") return "shared_surprised";
  if (action === "shrug") return "shared_shrug";
  return "shared_talk";
}

function mapCatReactionToV2Pose(speaker: number, catFrame: number): CatV2Pose {
  if (speaker === 1) return "shared_talk";
  if (catFrame === 2) return "shared_think";
  if (catFrame === 1) return "shared_shock";
  return "shared_happy";
}

function mapSfx(sfx: string | null): TheaterSfxId {
  if (sfx === "aha" || sfx === "ding" || sfx === "hmm" || sfx === "whoa") return sfx;
  if (sfx === "dance") return "ding";
  return "none";
}

function toBeat(
  scenario: EnglishScenario,
  scene: TheaterSceneId,
  centerProp: string,
  idx: number,
): TheaterBeat {
  const [speaker, lineEn, lineZh] = scenario.lines[idx];
  const reactions = resolveLineReactions(lineEn, speaker, idx, scenario.lines.length);
  const choreo = resolveLineChoreography(scenario, idx);
  return {
    id: `${scenario.slug}_line_${idx}`,
    scene,
    durationMs: Math.max(2100, Math.min(3600, 1400 + lineEn.length * 36)),
    duckPose: mapDuckActionToV2Pose(choreo.duckActionOverride || reactions.duckAction),
    catPose: mapCatReactionToV2Pose(speaker, reactions.catFrame),
    duckX: Math.max(0.28, Math.min(0.44, choreo.duckX)),
    catX: Math.max(0.64, Math.min(0.8, choreo.catX)),
    catVisible: true,
    camZoom: Math.min(1.12, choreo.camZoom),
    camX: choreo.camFocusX,
    camY: 0.5,
    speaker: speaker === 0 ? "duck" : "cat",
    lineEn,
    lineZh,
    sfx: idx === 3 ? "whoosh" : mapSfx(reactions.sfx),
    fx:
      choreo.emotiveFx === "sweat"
        ? "sweat"
        : choreo.emotiveFx === "star" || choreo.emotiveFx === "aha"
          ? "sparkle"
          : "none",
    props: {
      centerProp: choreo.propVisible ? centerProp : undefined,
      centerPropX: choreo.propX,
    },
  };
}

/**
 * Converts any of the 30 linear EnglishScenario lessons into a playable,
 * interactive V2 portrait theater episode with walking entrance, animated loops,
 * interactive choice moment, comedic reactions, and Polaroid phrase review.
 */
export function scenarioToTheaterEpisode(scenario: EnglishScenario, locale = "zh-TW"): TheaterEpisode {
  const zh = locale.startsWith("zh");
  const theme = resolveScenarioStageTheme(scenario);
  const scene: TheaterSceneId = theme.backdrop;
  const centerProp = theme.centerProp;

  const q = scenario.questions[0];
  const correctOpt = q?.options[q.correctIndex] ?? scenario.lines[scenario.lines.length - 1][1];
  const distractorIdx = q ? q.options.findIndex((_, i) => i !== q.correctIndex) : -1;
  const altOpt = (distractorIdx >= 0 && q ? q.options[distractorIdx] : null) ?? "Wait... let me check again.";

  const introBeats: TheaterBeat[] = [
    {
      id: `${scenario.slug}_enter`,
      scene,
      durationMs: 900,
      duckPose: "shared_wave",
      catPose: "walk_in",
      duckX: 0.32,
      catX: 0.76,
      catVisible: true,
      camZoom: 1.0,
      camX: 0.5,
      camY: 0.5,
      speaker: "none",
      sfx: scene === "cafe" ? "bell" : "ding",
      fx: "none",
      props: { centerProp, centerPropX: 0.62 },
    },
    ...scenario.lines.map((_, idx) => toBeat(scenario, scene, centerProp, idx)),
  ];

  const lastLine = scenario.lines[scenario.lines.length - 1];
  const endingIdGood = `${scenario.slug}_smooth`;
  const endingIdFunny = `${scenario.slug}_oops`;

  return {
    id: `scenario-${scenario.slug}`,
    titleZh: scenario.titleZh,
    titleEn: scenario.titleEn,
    startNodeId: "scene_act",
    firstChoiceNodeId: "scene_act",
    endingIds: [endingIdGood, endingIdFunny],
    endingSlots: [
      { id: endingIdGood, code: "A1", titleZh: "完美接招" },
      { id: endingIdFunny, code: "B1", titleZh: "小鴨出糗" },
    ],
    speakerNames: {
      duck: zh ? `${scenario.rolesZh[0]} 小鴨` : `${scenario.roles[0]} Duck`,
      cat: zh ? `${scenario.rolesZh[1]} 小貓` : `${scenario.roles[1]} Cat`,
    },
    phraseComparisons: scenario.phrases.slice(0, 4).map(([en, meaning]) => ({
      en,
      zh: meaning,
      nuanceZh: `${scenario.titleZh}（${scenario.level}）高頻實用口語`,
    })),
    nodes: {
      scene_act: {
        id: "scene_act",
        kind: "intro",
        choiceDelayMs: 420,
        choicePrompt: q?.prompt,
        beats: introBeats,
        choices: [
          {
            id: "opt_natural",
            labelEn: correctOpt,
            labelZh: q ? q.explanationZh : lastLine[2],
            nextNodeId: "ending_smooth",
          },
          {
            id: "opt_funny",
            labelEn: altOpt,
            labelZh: "換個出乎意料的回答試試看",
            nextNodeId: "ending_oops",
          },
        ],
      },
      ending_smooth: {
        id: "ending_smooth",
        kind: "ending",
        parentChoiceNodeId: "scene_act",
        beats: [
          {
            id: `${scenario.slug}_good_cheer`,
            scene,
            durationMs: 2400,
            duckPose: "shared_dance",
            catPose: "shared_happy",
            duckX: 0.38,
            catX: 0.72,
            catVisible: true,
            camZoom: 1.08,
            camX: 0.5,
            camY: 0.49,
            speaker: "duck",
            lineEn: "Nailed it! That sounded super natural.",
            lineZh: "答對了！這樣說超自然。",
            sfx: "aha",
            fx: "sparkle",
            props: { centerProp, centerPropX: 0.5 },
          },
        ],
        ending: {
          id: endingIdGood,
          code: "A1",
          titleZh: "完美接招！",
          titleEn: "Smooth & Natural!",
          taglineZh: q?.explanationZh || `順利完成「${scenario.titleZh}」情境對話！`,
          closingLineEn: lastLine[1],
          closingLineZh: lastLine[2],
          chosenPath: [{ en: correctOpt, zh: q?.explanationZh || "最自然的回應" }],
          highlightNoteZh: q?.explanationZh || `本集重點：${scenario.phrases[0]?.[0] ?? ""}`,
        },
      },
      ending_oops: {
        id: "ending_oops",
        kind: "ending",
        parentChoiceNodeId: "scene_act",
        beats: [
          {
            id: `${scenario.slug}_oops_shock`,
            scene,
            durationMs: 1400,
            duckPose: "shared_surprised",
            catPose: "shared_shock",
            duckX: 0.34,
            catX: 0.74,
            catVisible: true,
            camZoom: 1.12,
            camX: 0.46,
            camY: 0.49,
            camShake: 5,
            speaker: "cat",
            lineEn: "Wait... are you sure about that?",
            lineZh: "等等……你確定要這樣回嗎？",
            sfx: "whoa",
            fx: "sweat",
            props: { centerProp, centerPropX: 0.56 },
          },
          {
            id: `${scenario.slug}_oops_shrug`,
            scene,
            durationMs: 2400,
            duckPose: "shared_shrug",
            catPose: "shared_think",
            duckX: 0.36,
            catX: 0.74,
            catVisible: true,
            camZoom: 1.06,
            camX: 0.5,
            camY: 0.5,
            speaker: "duck",
            lineEn: `Haha, next time try: ${correctOpt}`,
            lineZh: `哈哈，下次可以說：${correctOpt}`,
            sfx: "hmm",
            fx: "sweat",
            props: { centerProp, centerPropX: 0.52 },
          },
        ],
        ending: {
          id: endingIdFunny,
          code: "B1",
          titleZh: "小鴨出糗啦！",
          titleEn: "Awkward Plot Twist!",
          taglineZh: "小貓當場愣住！還好小鴨馬上幫你補救正確說法。",
          closingLineEn: correctOpt,
          closingLineZh: q?.explanationZh || lastLine[2],
          chosenPath: [
            { en: altOpt, zh: "意外的選項" },
            { en: correctOpt, zh: "更自然的說法" },
          ],
          highlightNoteZh: q?.explanationZh || `更自然的回應是「${correctOpt}」。`,
        },
      },
    },
  };
}
