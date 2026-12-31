import { loadCanvasImage } from "../duckCanvasShared";
import type { CatV2Pose, DuckV2Pose, TheaterSceneId } from "./types";

export const V2_ASSET_BASE = "/images/duck-theater-v2";

export interface SheetFrameRef {
  sheet: string;
  frame: number;
  cols: number;
  rows: number;
}

export const DUCK_V2_POSE_MAP: Record<DuckV2Pose, SheetFrameRef> = {
  belly_rub: { sheet: "duck_reach_cake", frame: 0, cols: 3, rows: 2 },
  side_eye: { sheet: "duck_reach_cake", frame: 1, cols: 3, rows: 2 },
  wide_shock: { sheet: "duck_reach_cake", frame: 2, cols: 3, rows: 2 },
  order_excited: { sheet: "duck_reach_cake", frame: 3, cols: 3, rows: 2 },
  reach_cake: { sheet: "duck_reach_cake", frame: 4, cols: 3, rows: 2 },
  sad_slump: { sheet: "duck_reach_cake", frame: 5, cols: 3, rows: 2 },

  pocket_left: { sheet: "duck_pockets_wallet", frame: 0, cols: 3, rows: 2 },
  pocket_right: { sheet: "duck_pockets_wallet", frame: 1, cols: 3, rows: 2 },
  apology_step_back: { sheet: "duck_pockets_wallet", frame: 2, cols: 3, rows: 2 },
  grateful_handshake: { sheet: "duck_pockets_wallet", frame: 3, cols: 3, rows: 2 },
  sneaky_wallet: { sheet: "duck_pockets_wallet", frame: 4, cols: 3, rows: 2 },
  hide_wallet: { sheet: "duck_pockets_wallet", frame: 5, cols: 3, rows: 2 },

  scrub_left: { sheet: "duck_dishwash", frame: 0, cols: 3, rows: 2 },
  scrub_right: { sheet: "duck_dishwash", frame: 1, cols: 3, rows: 2 },
  clean_plate_sigh: { sheet: "duck_dishwash", frame: 2, cols: 3, rows: 2 },
  dishes_shock: { sheet: "duck_dishwash", frame: 3, cols: 3, rows: 2 },
  deadpan_camera: { sheet: "duck_dishwash", frame: 4, cols: 3, rows: 2 },
  deadpan_blink: { sheet: "duck_dishwash", frame: 5, cols: 3, rows: 2 },
};

export const CAT_V2_POSE_MAP: Record<CatV2Pose, SheetFrameRef> = {
  walk_in: { sheet: "cat_walk", frame: 0, cols: 3, rows: 2 },
  present_bill: { sheet: "cat_waiter", frame: 0, cols: 3, rows: 2 },
  carry_cakes: { sheet: "cat_waiter", frame: 1, cols: 3, rows: 2 },
  snatch_cakes: { sheet: "cat_waiter", frame: 2, cols: 3, rows: 2 },
  arms_crossed: { sheet: "cat_waiter", frame: 3, cols: 3, rows: 2 },
  sip_coffee: { sheet: "cat_waiter", frame: 4, cols: 3, rows: 2 },
  add_dishes: { sheet: "cat_waiter", frame: 5, cols: 3, rows: 2 },
};

export const SCENE_BG_URLS: Record<TheaterSceneId, string> = {
  cafe: "/images/picture-english/duck-props/bg_cafe.webp",
  dishwash: `${V2_ASSET_BASE}/bg_dishwash.webp`,
};

export const SHEET_URLS: Record<string, string> = {
  duck_reach_cake: `${V2_ASSET_BASE}/duck_reach_cake_f6_320x320.webp`,
  duck_pockets_wallet: `${V2_ASSET_BASE}/duck_pockets_wallet_f6_320x320.webp`,
  duck_dishwash: `${V2_ASSET_BASE}/duck_dishwash_f6_320x320.webp`,
  cat_waiter: `${V2_ASSET_BASE}/cat_waiter_f6_220x220.webp`,
  cat_walk: "/images/picture-english/duck-props/prop_cat_walk_f6_220x220.webp",
};

export const PROP_URLS: Record<string, string> = {
  coffee: "/images/picture-english/duck-props/prop_coffee.webp",
  bill: `${V2_ASSET_BASE}/prop_bill.webp`,
  cake: `${V2_ASSET_BASE}/prop_cake.webp`,
  wallet: `${V2_ASSET_BASE}/prop_wallet.webp`,
  dishes_stack: `${V2_ASSET_BASE}/prop_dishes_stack.webp`,
  player_hand: `${V2_ASSET_BASE}/prop_player_hand.webp`,
  long_bill: `${V2_ASSET_BASE}/prop_long_bill.webp`,
};

export interface LoadedTheaterV2Assets {
  scenes: Partial<Record<TheaterSceneId, HTMLImageElement>>;
  sheets: Record<string, HTMLImageElement>;
  props: Record<string, HTMLImageElement>;
}

export async function loadTheaterV2Assets(isActive: () => boolean): Promise<LoadedTheaterV2Assets> {
  const scenes: Partial<Record<TheaterSceneId, HTMLImageElement>> = {};
  const sheets: Record<string, HTMLImageElement> = {};
  const props: Record<string, HTMLImageElement> = {};

  await Promise.all([
    ...Object.entries(SCENE_BG_URLS).map(async ([k, url]) => {
      const img = await loadCanvasImage(url);
      if (img && isActive()) scenes[k as TheaterSceneId] = img;
    }),
    ...Object.entries(SHEET_URLS).map(async ([k, url]) => {
      const img = await loadCanvasImage(url);
      if (img && isActive()) sheets[k] = img;
    }),
    ...Object.entries(PROP_URLS).map(async ([k, url]) => {
      const img = await loadCanvasImage(url);
      if (img && isActive()) props[k] = img;
    }),
  ]);

  return { scenes, sheets, props };
}
