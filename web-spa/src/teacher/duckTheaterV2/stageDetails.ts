import { plateTop, progress } from "./acting";
import type { CatV2Pose, DuckV2Pose } from "./types";

// Lip anchors on the ink line of the closed bill / muzzle, in fractions of the original cell.
// Open-mouth key drawings (and the shared animated sheets) already supply their own expression.
const lips: Partial<Record<DuckV2Pose | CatV2Pose, readonly [number, number, number]>> = {
  belly_rub: [.505, .342, .117],
  side_eye: [.503, .337, .12],
  sad_slump: [.526, .374, .11],
  apology_step_back: [.535, .319, .105],
  pocket_left: [.541, .347, .107],
  pocket_right: [.541, .34, .11],
  both_pockets: [.587, .38, .106],
  two_please: [.526, .333, .123],
  cheer: [.542, .326, .125],
  deadpan_camera: [.615, .392, .11],
  smirk: [.374, .421, .048],
  squint: [.43, .448, .064],
  set_down: [.392, .546, .046],
};

export function drawSpeech(
  ctx: CanvasRenderingContext2D, pose: DuckV2Pose | CatV2Pose, x: number, y: number, size: number, time: number,
) {
  const anchor = lips[pose];
  if (!anchor) return;
  const opening = Math.sin(time * 28 + Math.sin(time * 11) * .72);
  if (opening < -.45) return;
  const [u, v, span] = anchor;
  const half = span * size / 2;
  const beak = span > .08;
  const height = (1.16 + opening) * size * (beak ? .015 : .011);
  ctx.save();
  ctx.translate(x + u * size, y + v * size);
  if (pose === "two_please" || pose === "both_pockets" || pose === "cheer") ctx.rotate(-.1);
  const lip = (depth: number) => {
    ctx.beginPath();
    ctx.moveTo(-half, -1);
    ctx.quadraticCurveTo(0, 2, half, -1);
    ctx.bezierCurveTo(half * .32, depth, -half * .22, depth, -half, -1);
  };
  if (beak) {
    lip(height * 1.34 + size * .015);
    ctx.fillStyle = "#e99a30";
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = "#5a3019";
    ctx.stroke();
  }
  lip(height * 1.34);
  ctx.fillStyle = "#713322";
  ctx.fill();
  ctx.strokeStyle = "#452619";
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.clip();
  ctx.fillStyle = "#df8464";
  ctx.beginPath();
  ctx.ellipse(0, height, half * .68, height * .48, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawPlates(ctx: CanvasRenderingContext2D, count: number, ms: number, still: boolean) {
  // Stay between the sink and the waiter. Start with two, lift one, then deliver six more.
  ctx.save();
  ctx.strokeStyle = "#654a38";
  ctx.lineWidth = 1.35;
  for (let i = 0; i < count; i++) {
    if (!still && count > 2 && i > 0 && ms < (i - 1) * 85) break;
    const x = 248 + (i % 3 - 1) * 2;
    const y = plateTop(i, count, ms, still);
    ctx.fillStyle = "#d6b99c";
    ctx.beginPath();
    ctx.moveTo(x - 31, y);
    ctx.bezierCurveTo(x - 23, y + 20, x + 23, y + 20, x + 31, y);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fff5df";
    ctx.beginPath();
    ctx.ellipse(x, y, 31, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#e5cfb2";
    ctx.beginPath();
    ctx.ellipse(x, y, 22, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#bc8054";
    ctx.beginPath();
    ctx.ellipse(x - 7, y, 3, 1.4, -.2, 0, Math.PI * 2);
    ctx.ellipse(x + 4, y + 1, 1.6, 1, .2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// Bottom plates are served first. Subsequent rows bury the duck up to its chin.
const servings = [
  [120, 311], [191, 311], [51, 311], [86, 276],
  [155, 276], [224, 276], [119, 240], [190, 240],
] as const;

export function drawCakes(
  ctx: CanvasRenderingContext2D, img: HTMLImageElement, count: number, ms: number, still: boolean,
  slide: number, pawX: number, pawY: number,
) {
  for (let i = 0; i < count && i < servings.length; i++) {
    const [x, y] = servings[i];
    const first = count === 8 ? 5 : count === 5 ? 2 : 0;
    const arrival = still || slide || i < first ? 1 : progress(ms, (i - first) * 255, 355);
    if (arrival === 0) continue;
    const top = y + (pawY - y) * (1 - arrival) - 21 * Math.sin(Math.PI * arrival);
    const left = x + (pawX - x) * (1 - arrival);
    // The waiter takes the near plate first. The other stays until the duck lunges.
    const exit = !slide ? 0 : i === 1 ? progress(slide, 0, .54) : progress(slide, .15, .85);
    const lift = Math.sin(exit * Math.PI);
    ctx.drawImage(img, left + exit * 298, top - lift * 40, 78, 78);
  }
}
