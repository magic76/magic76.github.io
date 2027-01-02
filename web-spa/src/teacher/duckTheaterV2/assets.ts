import { loadCanvasImage } from "../duckCanvasShared";
import type { CatV2Pose, DuckV2Pose, TheaterEpisode, TheaterSceneId } from "./types";

export const V2_ASSET_BASE = "/images/duck-theater-v2";
const SHARED_SPRITE_BASE = "/images/picture-english/duck-sprites";
const SHARED_PROP_BASE = "/images/picture-english/duck-props";

export interface SheetFrameRef {
  sheet: string;
  frame: number;
  cols: number;
  rows: number;
  /** When true, plays through all frames (cols * rows) at ~6 FPS. */
  animateAll?: boolean;
  /** Only continuous actions (talk, dance, walk) loop; one-shot gestures play once and hold. */
  loop?: boolean;
}

export const DUCK_V2_POSE_MAP: Record<DuckV2Pose, SheetFrameRef> = {
  check_bill: { sheet: "duck_acting", frame: 0, cols: 4, rows: 3 },
  cheer: { sheet: "duck_acting", frame: 1, cols: 4, rows: 3 },
  point_menu: { sheet: "duck_acting", frame: 2, cols: 4, rows: 3 },
  two_please: { sheet: "duck_acting", frame: 3, cols: 4, rows: 3 },
  hungry: { sheet: "duck_acting", frame: 4, cols: 4, rows: 3 },
  ready_reach: { sheet: "duck_acting", frame: 5, cols: 4, rows: 3 },
  lunge: { sheet: "duck_acting", frame: 6, cols: 4, rows: 3 },
  sulk: { sheet: "duck_acting", frame: 7, cols: 4, rows: 3 },
  both_pockets: { sheet: "duck_acting", frame: 8, cols: 4, rows: 3 },
  peek_wallet: { sheet: "duck_acting", frame: 9, cols: 4, rows: 3 },
  wallet_shock: { sheet: "duck_acting", frame: 10, cols: 4, rows: 3 },
  guilty_grin: { sheet: "duck_acting", frame: 11, cols: 4, rows: 3 },
  soap_left: { sheet: "waiter_acting", frame: 8, cols: 4, rows: 3 },
  soap_right: { sheet: "waiter_acting", frame: 9, cols: 4, rows: 3 },
  proud_plate: { sheet: "waiter_acting", frame: 10, cols: 4, rows: 3 },
  look_up: { sheet: "waiter_acting", frame: 11, cols: 4, rows: 3 },
  belly_rub: { sheet: "duck_reach_cake", frame: 0, cols: 3, rows: 2 },
  side_eye: { sheet: "duck_reach_cake", frame: 1, cols: 3, rows: 2 },
  wide_shock: { sheet: "duck_reach_cake", frame: 2, cols: 3, rows: 2 },
  order_excited: { sheet: "duck_reach_cake", frame: 3, cols: 3, rows: 2 },
  reach_cake: { sheet: "duck_reach_cake", frame: 4, cols: 3, rows: 2 },
  sad_slump: { sheet: "duck_reach_cake", frame: 5, cols: 3, rows: 2 },

  pocket_left: { sheet: "duck_pockets_wallet", frame: 0, cols: 3, rows: 2 },
  pocket_right: { sheet: "duck_pockets_wallet", frame: 1, cols: 3, rows: 2 },
  apology_step_back: { sheet: "duck_pockets_wallet", frame: 2, cols: 3, rows: 2 },
  grateful_handshake: { sheet: "handshake", frame: 4, cols: 4, rows: 2 },
  sneaky_wallet: { sheet: "duck_pockets_wallet", frame: 4, cols: 3, rows: 2 },
  hide_wallet: { sheet: "duck_pockets_wallet", frame: 5, cols: 3, rows: 2 },

  scrub_left: { sheet: "duck_dishwash", frame: 0, cols: 3, rows: 2 },
  scrub_right: { sheet: "duck_dishwash", frame: 1, cols: 3, rows: 2 },
  clean_plate_sigh: { sheet: "duck_dishwash", frame: 2, cols: 3, rows: 2 },
  dishes_shock: { sheet: "duck_dishwash", frame: 3, cols: 3, rows: 2 },
  deadpan_camera: { sheet: "duck_dishwash", frame: 4, cols: 3, rows: 2 },
  deadpan_blink: { sheet: "duck_dishwash", frame: 5, cols: 3, rows: 2 },

  shared_wave: { sheet: "duck_wave", frame: 0, cols: 3, rows: 2, animateAll: true, loop: false },
  shared_talk: { sheet: "duck_talk", frame: 0, cols: 3, rows: 2, animateAll: true, loop: true },
  shared_point: { sheet: "duck_point", frame: 0, cols: 3, rows: 2, animateAll: true, loop: false },
  shared_aha: { sheet: "duck_aha", frame: 0, cols: 3, rows: 2, animateAll: true, loop: false },
  shared_celebrate: { sheet: "duck_celebrate", frame: 0, cols: 3, rows: 2, animateAll: true, loop: false },
  shared_think: { sheet: "duck_think", frame: 0, cols: 3, rows: 2, animateAll: true, loop: false },
  shared_dance: { sheet: "duck_dance", frame: 0, cols: 3, rows: 2, animateAll: true, loop: true },
  shared_surprised: { sheet: "duck_surprised", frame: 0, cols: 3, rows: 2, animateAll: true, loop: false },
  shared_shrug: { sheet: "duck_shrug", frame: 0, cols: 3, rows: 2, animateAll: true, loop: false },
};

export const CAT_V2_POSE_MAP: Record<CatV2Pose, SheetFrameRef> = {
  nod: { sheet: "waiter_acting", frame: 0, cols: 4, rows: 3 },
  greet: { sheet: "waiter_acting", frame: 1, cols: 4, rows: 3 },
  set_down: { sheet: "waiter_acting", frame: 2, cols: 4, rows: 3 },
  smirk: { sheet: "waiter_acting", frame: 3, cols: 4, rows: 3 },
  squint: { sheet: "waiter_acting", frame: 4, cols: 4, rows: 3 },
  notice: { sheet: "waiter_acting", frame: 5, cols: 4, rows: 3 },
  accuse: { sheet: "waiter_acting", frame: 6, cols: 4, rows: 3 },
  hold_cup: { sheet: "waiter_acting", frame: 7, cols: 4, rows: 3 },
  walk_in: { sheet: "cat_walk", frame: 0, cols: 3, rows: 2, animateAll: true, loop: true },
  present_bill: { sheet: "cat_waiter", frame: 0, cols: 3, rows: 2 },
  carry_cakes: { sheet: "cat_waiter", frame: 1, cols: 3, rows: 2 },
  snatch_cakes: { sheet: "cat_waiter", frame: 2, cols: 3, rows: 2 },
  arms_crossed: { sheet: "cat_waiter", frame: 3, cols: 3, rows: 2 },
  sip_coffee: { sheet: "cat_waiter", frame: 4, cols: 3, rows: 2 },
  add_dishes: { sheet: "cat_waiter", frame: 5, cols: 3, rows: 2 },
  shared_talk: { sheet: "cat_talk", frame: 0, cols: 2, rows: 2, animateAll: true, loop: true },
  shared_happy: { sheet: "cat_act", frame: 3, cols: 3, rows: 2 },
  shared_think: { sheet: "cat_act", frame: 2, cols: 3, rows: 2 },
  shared_shock: { sheet: "cat_act", frame: 1, cols: 3, rows: 2 },
};

export const SCENE_BG_URLS: Record<TheaterSceneId, string> = {
  cafe: `${SHARED_PROP_BASE}/bg_cafe.webp`,
  dishwash: `${V2_ASSET_BASE}/bg_dishwash.webp`,
  travel: `${SHARED_PROP_BASE}/bg_travel.webp`,
  office: `${SHARED_PROP_BASE}/bg_office.webp`,
  daily: `${SHARED_PROP_BASE}/bg_daily.webp`,
  hotel: `${V2_ASSET_BASE}/bg_hotel.webp`,
  clothes: `${V2_ASSET_BASE}/bg_clothes.webp`,
  grocery: `${V2_ASSET_BASE}/bg_grocery.webp`,
  library: `${V2_ASSET_BASE}/bg_library.webp`,
};

export const SHEET_URLS: Record<string, string> = {
  duck_acting: `${V2_ASSET_BASE}/duck_acting.webp`,
  waiter_acting: `${V2_ASSET_BASE}/waiter_acting.webp`,
  handshake: `${V2_ASSET_BASE}/handshake.webp`,
  duck_reach_cake: `${V2_ASSET_BASE}/duck_reach_cake_f6_320x320.webp`,
  duck_pockets_wallet: `${V2_ASSET_BASE}/duck_pockets_wallet_f6_320x320.webp`,
  duck_dishwash: `${V2_ASSET_BASE}/duck_dishwash_f6_320x320.webp`,
  cat_waiter: `${V2_ASSET_BASE}/cat_waiter_f6_220x220.webp`,
  cat_walk: `${SHARED_PROP_BASE}/prop_cat_walk_f6_220x220.webp`,
  cat_talk: `${SHARED_PROP_BASE}/prop_cat_talk_f4_220x220.webp`,
  cat_act: `${SHARED_PROP_BASE}/prop_cat_act_f6_220x220.webp`,
  duck_wave: `${SHARED_SPRITE_BASE}/duck_wave_f6_320x320.webp`,
  duck_talk: `${SHARED_SPRITE_BASE}/duck_talk_f6_320x320.webp`,
  duck_point: `${SHARED_SPRITE_BASE}/duck_point_f6_320x320.webp`,
  duck_aha: `${SHARED_SPRITE_BASE}/duck_aha_f6_320x320.webp`,
  duck_celebrate: `${SHARED_SPRITE_BASE}/duck_celebrate_f6_320x320.webp`,
  duck_think: `${SHARED_SPRITE_BASE}/duck_think_f6_320x320.webp`,
  duck_dance: `${SHARED_SPRITE_BASE}/duck_dance_f6_320x320.webp`,
  duck_surprised: `${SHARED_SPRITE_BASE}/duck_surprised_f6_320x320.webp`,
  duck_shrug: `${SHARED_SPRITE_BASE}/duck_shrug_f6_320x320.webp`,
};

export const PROP_URLS: Record<string, string> = {
  coffee: `${SHARED_PROP_BASE}/prop_coffee.webp`,
  box: `${SHARED_PROP_BASE}/prop_box.webp`,
  book: `${SHARED_PROP_BASE}/prop_book.webp`,
  key: `${SHARED_PROP_BASE}/prop_key.webp`,
  chalkboard: `${SHARED_PROP_BASE}/prop_chalkboard.webp`,
  pointer: `${SHARED_PROP_BASE}/prop_pointer.webp`,
  apple: `${SHARED_PROP_BASE}/prop_apple.webp`,
  grocery_basket: `${SHARED_PROP_BASE}/prop_grocery_basket.webp`,
  star: `${SHARED_PROP_BASE}/prop_star.webp`,
  suitcase: `${SHARED_PROP_BASE}/prop_suitcase.webp`,
  passport: `${SHARED_PROP_BASE}/prop_passport.webp`,
  laptop: `${SHARED_PROP_BASE}/prop_laptop.webp`,
  menu_board: `${SHARED_PROP_BASE}/prop_menu_board.webp`,
  bill: `${V2_ASSET_BASE}/prop_bill.webp`,
  cake: `${V2_ASSET_BASE}/prop_cake.webp`,
  long_bill: `${V2_ASSET_BASE}/prop_long_bill.webp`,
  dishes_stack: `${V2_ASSET_BASE}/prop_dishes_stack.webp`,
};

export interface LoadedTheaterV2Assets {
  scenes: Partial<Record<TheaterSceneId, HTMLImageElement>>;
  sheets: Record<string, HTMLImageElement>;
  props: Record<string, HTMLImageElement>;
}

/**
 * Load only the scenes, sprite sheets, and props actually referenced by the active episode.
 */
export async function loadTheaterV2Assets(
  isActive: () => boolean,
  episode?: TheaterEpisode,
): Promise<LoadedTheaterV2Assets> {
  const scenes: Partial<Record<TheaterSceneId, HTMLImageElement>> = {};
  const sheets: Record<string, HTMLImageElement> = {};
  const props: Record<string, HTMLImageElement> = {};

  const neededScenes = new Set<TheaterSceneId>();
  const neededSheets = new Set<string>();
  const neededProps = new Set<string>();

  if (episode) {
    for (const node of Object.values(episode.nodes)) {
      for (const beat of node.beats) {
        neededScenes.add(beat.scene);
        neededSheets.add(DUCK_V2_POSE_MAP[beat.duckPose].sheet);
        if (beat.duckLoopPoses) {
          for (const p of beat.duckLoopPoses) neededSheets.add(DUCK_V2_POSE_MAP[p].sheet);
        }
        neededSheets.add(CAT_V2_POSE_MAP[beat.catPose].sheet);
        for (const cue of beat.cues ?? []) {
          if (cue.duck) neededSheets.add(DUCK_V2_POSE_MAP[cue.duck].sheet);
          if (cue.cat) neededSheets.add(CAT_V2_POSE_MAP[cue.cat].sheet);
        }
        if (beat.props?.billOnTable) neededProps.add("bill");
        if (beat.props?.longBillLength) neededProps.add("long_bill");
        if (beat.props?.cakeCount) neededProps.add("cake");
        if (beat.props?.centerProp) neededProps.add(beat.props.centerProp);
        if (beat.scene === "cafe" && beat.props?.billOnTable !== undefined) neededProps.add("coffee");
      }
    }
  } else {
    neededScenes.add("cafe");
    neededScenes.add("dishwash");
    for (const k of ["duck_reach_cake", "duck_pockets_wallet", "duck_dishwash", "cat_waiter", "cat_walk", "duck_acting", "waiter_acting", "handshake"]) {
      neededSheets.add(k);
    }
    for (const k of ["coffee", "bill", "cake", "long_bill"]) {
      neededProps.add(k);
    }
  }

  await Promise.all([
    ...Array.from(neededScenes).map(async (k) => {
      const url = SCENE_BG_URLS[k];
      if (!url) return;
      const img = await loadCanvasImage(url);
      if (img && isActive()) scenes[k] = img;
    }),
    ...Array.from(neededSheets).map(async (k) => {
      const url = SHEET_URLS[k];
      if (!url) return;
      const img = await loadCanvasImage(url);
      if (img && isActive()) sheets[k] = img;
    }),
    ...Array.from(neededProps).map(async (k) => {
      const url = PROP_URLS[k];
      if (!url) return;
      const img = await loadCanvasImage(url);
      if (img && isActive()) props[k] = img;
    }),
  ]);

  return { scenes, sheets, props };
}
