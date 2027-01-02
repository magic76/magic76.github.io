export type TheaterSceneId = "cafe" | "dishwash" | "travel" | "office" | "daily" | "hotel" | "clothes" | "grocery" | "library";

export type DuckV2Pose =
  | "check_bill"
  | "cheer"
  | "point_menu"
  | "two_please"
  | "hungry"
  | "ready_reach"
  | "lunge"
  | "sulk"
  | "both_pockets"
  | "peek_wallet"
  | "wallet_shock"
  | "guilty_grin"
  | "soap_left"
  | "soap_right"
  | "proud_plate"
  | "look_up"
  | "belly_rub"
  | "side_eye"
  | "wide_shock"
  | "order_excited"
  | "reach_cake"
  | "sad_slump"
  | "pocket_left"
  | "pocket_right"
  | "apology_step_back"
  | "grateful_handshake"
  | "sneaky_wallet"
  | "hide_wallet"
  | "scrub_left"
  | "scrub_right"
  | "clean_plate_sigh"
  | "dishes_shock"
  | "deadpan_camera"
  | "deadpan_blink"
  | "shared_wave"
  | "shared_talk"
  | "shared_point"
  | "shared_aha"
  | "shared_celebrate"
  | "shared_think"
  | "shared_dance"
  | "shared_surprised"
  | "shared_shrug";

export type CatV2Pose =
  | "nod"
  | "greet"
  | "set_down"
  | "smirk"
  | "squint"
  | "notice"
  | "accuse"
  | "hold_cup"
  | "walk_in"
  | "present_bill"
  | "carry_cakes"
  | "snatch_cakes"
  | "arms_crossed"
  | "sip_coffee"
  | "add_dishes"
  | "shared_talk"
  | "shared_happy"
  | "shared_think"
  | "shared_shock";

export type TheaterSpeaker = "none" | "cat" | "duck";

export type TheaterSfxId =
  | "none"
  | "bell"
  | "paper"
  | "plate"
  | "whoosh"
  | "pocket"
  | "water"
  | "pop"
  | "ding"
  | "hmm"
  | "whoa"
  | "aha";

export type TheaterFxId =
  | "none"
  | "sweat"
  | "sparkle"
  | "shock"
  | "silence"
  | "bubbles";

export interface TheaterPropsState {
  billOnTable?: boolean;
  longBillLength?: number; // 0..1 drape length (A1 floor-draping receipt)
  cakeCount?: number; // 0..8 stacked cakes on table
  cakeSlideOut?: number; // 0..1 cat whisking cakes away (A2)
  dirtyDishesCount?: number; // B2 stacked plates next to sink
  cleanPlateSparkle?: boolean; // B2 one sparkling clean plate
  /** Generic scenario prop key (coffee, passport, suitcase, laptop, book, box, key, apple, star, chalkboard, pointer, menu_board). */
  centerProp?: string;
  centerPropX?: number; // 0..1 normalized X on table/counter
}

/** A one-shot change within a line. All offsets are measured from the beat start. */
export interface TheaterCue {
  ms: number;
  duck?: DuckV2Pose;
  cat?: CatV2Pose;
  zoom?: number;
  focus?: number;
  duckX?: number;
  catX?: number;
}

export interface TheaterBeat {
  /** Resting key pose and framing also tell the story with reduced motion. */
  cues?: readonly TheaterCue[];
  id: string;
  scene: TheaterSceneId;
  durationMs: number;
  duckPose: DuckV2Pose;
  /** Optional multi-pose cycle for continuous acting (e.g., scrubbing, pocket rummaging, slow blink). */
  duckLoopPoses?: DuckV2Pose[];
  duckLoopFps?: number;
  catPose: CatV2Pose;
  /** Optional brief camera thud/shake intensity in px (0 = none). */
  camShake?: number;
  duckX?: number; // 0..1 normalized stage X
  duckY?: number; // 0..1 normalized stage Y
  catX?: number;
  catY?: number;
  catVisible?: boolean;
  camZoom?: number; // 1.0 = normal, 1.15 = push-in
  camX?: number; // 0.5 = center
  camY?: number; // 0.5 = center
  speaker?: TheaterSpeaker;
  lineEn?: string;
  lineZh?: string;
  sfx?: TheaterSfxId;
  fx?: TheaterFxId;
  props?: TheaterPropsState;
}

export interface TheaterChoiceOption {
  id: string;
  labelEn: string;
  labelZh: string;
  nextNodeId: string;
}

export interface TheaterEndingMeta {
  id: string;
  code: "A1" | "A2" | "B1" | "B2";
  titleZh: string;
  titleEn: string;
  taglineZh: string;
  closingLineEn: string;
  closingLineZh: string;
  chosenPath: Array<{ en: string; zh: string }>;
  highlightNoteZh: string;
}

export interface TheaterNode {
  id: string;
  kind: "intro" | "branch" | "ending";
  beats: TheaterBeat[];
  /** Delay after last beat before showing choice buttons (ms). */
  choiceDelayMs?: number;
  /** Optional question/prompt displayed above the choice buttons. */
  choicePrompt?: string;
  choices?: TheaterChoiceOption[];
  /** If set, this node is a choice point that "Back to previous choice" or "Explore other endings" can target. */
  parentChoiceNodeId?: string;
  ending?: TheaterEndingMeta;
}

export interface PhraseComparisonItem {
  en: string;
  zh: string;
  nuanceZh: string;
}

export interface TheaterEpisode {
  id: string;
  titleZh: string;
  titleEn: string;
  startNodeId: string;
  firstChoiceNodeId: string;
  endingIds: readonly string[];
  /** Optional custom ending slot labels for Polaroid progress (defaults to 4 endings in Who's Paying). */
  endingSlots?: ReadonlyArray<{ id: string; code: string; titleZh: string }>;
  /** Optional speaker display names for caption badges. */
  speakerNames?: { duck: string; cat: string };
  phraseComparisons: readonly PhraseComparisonItem[];
  nodes: Record<string, TheaterNode>;
}
