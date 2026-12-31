import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { initTheaterCanvas, roundRect } from "../duckCanvasShared";
import {
  CAT_V2_POSE_MAP,
  DUCK_V2_POSE_MAP,
  loadTheaterV2Assets,
  type LoadedTheaterV2Assets,
  type SheetFrameRef,
} from "./assets";
import type { TheaterBeat } from "./types";

export interface DuckTheaterV2StageHandle {
  captureSnapshot: () => string | null;
}

interface DuckTheaterV2StageProps {
  beat: TheaterBeat;
  paused: boolean;
  speaking: boolean;
  reducedMotion: boolean;
}

const LOGICAL_W = 390;
const LOGICAL_H = 500;

interface Bubble {
  x: number;
  y: number;
  r: number;
  vy: number;
  phase: number;
}

function drawSheetFrame(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement | undefined,
  ref: SheetFrameRef,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  flipX = false,
): void {
  if (!sheet || !sheet.naturalWidth || !sheet.naturalHeight) return;
  const cellW = sheet.naturalWidth / ref.cols;
  const cellH = sheet.naturalHeight / ref.rows;
  const col = ref.frame % ref.cols;
  const row = Math.floor(ref.frame / ref.cols);
  ctx.save();
  ctx.translate(dx + dw / 2, dy + dh / 2);
  if (flipX) ctx.scale(-1, 1);
  ctx.drawImage(sheet, col * cellW, row * cellH, cellW, cellH, -dw / 2, -dh / 2, dw, dh);
  ctx.restore();
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  w: number,
  h: number,
): void {
  if (!img || !img.naturalWidth || !img.naturalHeight) {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#fbf5e8");
    grad.addColorStop(1, "#e7d5b8");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    return;
  }
  const scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
  const sw = img.naturalWidth * scale;
  const sh = img.naturalHeight * scale;
  ctx.drawImage(img, (w - sw) / 2, (h - sh) / 2, sw, sh);
}

function drawCafeTableForeground(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const tableY = h * 0.69;
  ctx.save();
  // Soft shadow under table edge
  const shadowGrad = ctx.createLinearGradient(0, tableY + 14, 0, h);
  shadowGrad.addColorStop(0, "rgba(43, 35, 32, 0.24)");
  shadowGrad.addColorStop(1, "rgba(43, 35, 32, 0.45)");
  ctx.fillStyle = shadowGrad;
  ctx.fillRect(0, tableY + 14, w, h - tableY);

  // Tabletop surface (warm hand-drawn oak)
  const topGrad = ctx.createLinearGradient(0, tableY - 22, 0, tableY + 28);
  topGrad.addColorStop(0, "#d7ad7d");
  topGrad.addColorStop(1, "#b88758");
  ctx.fillStyle = topGrad;
  roundRect(ctx, -12, tableY - 12, w + 24, h - tableY + 24, 18);
  ctx.fill();

  // Sepia ink wood outline & grain strokes
  ctx.strokeStyle = "#4d3626";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(0, tableY - 12);
  ctx.lineTo(w, tableY - 12);
  ctx.stroke();

  ctx.strokeStyle = "rgba(77, 54, 38, 0.24)";
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) {
    const gy = tableY + 8 + i * 26;
    ctx.beginPath();
    ctx.moveTo(18 + i * 11, gy);
    ctx.quadraticCurveTo(w * 0.5, gy + (i % 2 === 0 ? 4 : -3), w - 22, gy + 1);
    ctx.stroke();
  }
  ctx.restore();
}

function drawDishwashCounterForeground(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const counterY = h * 0.71;
  ctx.save();
  // Wooden counter front
  const grad = ctx.createLinearGradient(0, counterY, 0, h);
  grad.addColorStop(0, "#c89f72");
  grad.addColorStop(1, "#9e754a");
  ctx.fillStyle = grad;
  ctx.fillRect(0, counterY, w, h - counterY);

  // White ceramic farmhouse sink apron in center-left
  ctx.fillStyle = "#f7f3ea";
  roundRect(ctx, w * 0.14, counterY - 6, w * 0.44, 58, 10);
  ctx.fill();
  ctx.strokeStyle = "#4d3626";
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Soapy water rim inside top of sink
  ctx.fillStyle = "rgba(182, 224, 240, 0.75)";
  roundRect(ctx, w * 0.16, counterY - 12, w * 0.4, 14, 7);
  ctx.fill();

  // Countertop edge line
  ctx.strokeStyle = "#4d3626";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, counterY);
  ctx.lineTo(w * 0.14, counterY);
  ctx.moveTo(w * 0.58, counterY);
  ctx.lineTo(w, counterY);
  ctx.stroke();
  ctx.restore();
}

function drawComicFx(
  ctx: CanvasRenderingContext2D,
  beat: TheaterBeat,
  duckCenterX: number,
  duckTopY: number,
  time: number,
  bubbles: Bubble[],
): void {
  ctx.save();
  if (beat.fx === "sweat") {
    const dropY = duckTopY + 24 + ((time * 18) % 14);
    const dropX = duckCenterX + 46;
    ctx.fillStyle = "#7ec4e8";
    ctx.strokeStyle = "#2b2320";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(dropX, dropY - 9);
    ctx.quadraticCurveTo(dropX + 7, dropY + 2, dropX, dropY + 8);
    ctx.quadraticCurveTo(dropX - 7, dropY + 2, dropX, dropY - 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (beat.fx === "shock") {
    ctx.strokeStyle = "#3b312b";
    ctx.lineWidth = 2.2;
    const pulse = 1 + Math.sin(time * 14) * 0.08;
    const rays = [
      [-58, -16, -74, -26],
      [-64, 6, -82, 8],
      [58, -18, 74, -28],
      [64, 6, 82, 8],
    ];
    for (const [x1, y1, x2, y2] of rays) {
      ctx.beginPath();
      ctx.moveTo(duckCenterX + x1 * pulse, duckTopY + 34 + y1 * pulse);
      ctx.lineTo(duckCenterX + x2 * pulse, duckTopY + 34 + y2 * pulse);
      ctx.stroke();
    }
  } else if (beat.fx === "sparkle") {
    const pts = [
      [-54, 14, 0],
      [52, 6, 1.8],
      [26, -12, 3.1],
    ];
    for (const [ox, oy, phase] of pts) {
      const s = 5 + Math.sin(time * 6 + phase) * 2.5;
      const sx = duckCenterX + ox;
      const sy = duckTopY + 18 + oy;
      ctx.fillStyle = "#f4c84c";
      ctx.strokeStyle = "#5c3d1e";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(sx, sy - s);
      ctx.lineTo(sx + s * 0.28, sy - s * 0.28);
      ctx.lineTo(sx + s, sy);
      ctx.lineTo(sx + s * 0.28, sy + s * 0.28);
      ctx.lineTo(sx, sy + s);
      ctx.lineTo(sx - s * 0.28, sy + s * 0.28);
      ctx.lineTo(sx - s, sy);
      ctx.lineTo(sx - s * 0.28, sy - s * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (beat.fx === "silence") {
    const dots = 3;
    for (let i = 0; i < dots; i++) {
      const alpha = 0.35 + 0.55 * Math.max(0, Math.sin(time * 3.2 - i * 0.7));
      ctx.fillStyle = `rgba(59, 49, 43, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(duckCenterX - 14 + i * 14, duckTopY - 8, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (beat.fx === "bubbles") {
    for (const b of bubbles) {
      ctx.fillStyle = "rgba(225, 246, 255, 0.55)";
      ctx.strokeStyle = "rgba(92, 148, 178, 0.75)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(b.x + Math.sin(time * 2.5 + b.phase) * 5, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.85)";
      ctx.beginPath();
      ctx.arc(b.x - b.r * 0.32 + Math.sin(time * 2.5 + b.phase) * 5, b.y - b.r * 0.3, b.r * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export const DuckTheaterV2Stage = forwardRef<DuckTheaterV2StageHandle, DuckTheaterV2StageProps>(
  function DuckTheaterV2Stage({ beat, paused, speaking, reducedMotion }, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const assetsRef = useRef<LoadedTheaterV2Assets>({ scenes: {}, sheets: {}, props: {} });
    const propsRef = useRef({ beat, paused, speaking, reducedMotion });
    propsRef.current = { beat, paused, speaking, reducedMotion };

    const animRef = useRef({
      duckX: beat.duckX ?? 0.36,
      catX: beat.catX ?? 0.74,
      camZoom: beat.camZoom ?? 1,
      camX: beat.camX ?? 0.5,
      camY: beat.camY ?? 0.5,
      cakeSlide: beat.props?.cakeSlideOut ?? 0,
      longBill: beat.props?.longBillLength ?? 0,
      time: 0,
      bubbles: Array.from({ length: 7 }, (_, i): Bubble => ({
        x: 90 + i * 24,
        y: 340 - i * 22,
        r: 5 + (i % 3) * 3,
        vy: 24 + (i % 3) * 10,
        phase: i * 1.1,
      })),
    });

    useImperativeHandle(ref, () => ({
      captureSnapshot: () => {
        const canvas = canvasRef.current;
        if (!canvas) return null;
        try {
          return canvas.toDataURL("image/webp", 0.88);
        } catch {
          try {
            return canvas.toDataURL("image/png");
          } catch {
            return null;
          }
        }
      },
    }));

    useEffect(() => {
      let active = true;
      let rafId = 0;

      const ctx = initTheaterCanvas(canvasRef.current, LOGICAL_W, LOGICAL_H);
      if (!ctx) return undefined;

      void loadTheaterV2Assets(() => active).then((loaded) => {
        if (active) assetsRef.current = loaded;
      });

      let lastTs = performance.now();
      const render = (now: number) => {
        if (!active) return;
        const dt = Math.min(0.05, (now - lastTs) / 1000);
        lastTs = now;
        const cur = propsRef.current;
        const st = animRef.current;

        if (!cur.paused) {
          st.time += dt;
          const lerp = cur.reducedMotion ? 1 : Math.min(1, dt * 6.2);
          const camLerp = cur.reducedMotion ? 1 : Math.min(1, dt * 3.8);
          st.duckX += ((cur.beat.duckX ?? 0.36) - st.duckX) * lerp;
          st.catX += ((cur.beat.catX ?? 0.74) - st.catX) * lerp;
          st.camZoom += ((cur.reducedMotion ? 1 : (cur.beat.camZoom ?? 1)) - st.camZoom) * camLerp;
          st.camX += ((cur.beat.camX ?? 0.5) - st.camX) * camLerp;
          st.camY += ((cur.beat.camY ?? 0.5) - st.camY) * camLerp;
          st.cakeSlide += ((cur.beat.props?.cakeSlideOut ?? 0) - st.cakeSlide) * lerp;
          st.longBill += ((cur.beat.props?.longBillLength ?? 0) - st.longBill) * lerp;

          if (!cur.reducedMotion && cur.beat.fx === "bubbles") {
            for (const b of st.bubbles) {
              b.y -= b.vy * dt;
              if (b.y < 140) {
                b.y = 350;
                b.x = 85 + Math.random() * 140;
              }
            }
          }
        }

        const assets = assetsRef.current;
        ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

        // Camera transform
        ctx.save();
        const pivotX = LOGICAL_W * st.camX;
        const pivotY = LOGICAL_H * st.camY;
        ctx.translate(pivotX, pivotY);
        ctx.scale(st.camZoom, st.camZoom);
        ctx.translate(-pivotX, -pivotY);

        // 1. Background
        drawCoverImage(ctx, assets.scenes[cur.beat.scene], LOGICAL_W, LOGICAL_H);

        // 2. Characters (positioned behind table / sink counter)
        const breath = cur.reducedMotion ? 0 : Math.sin(st.time * 2.6) * 2.2;
        const duckSpeakBob =
          !cur.reducedMotion && cur.speaking && cur.beat.speaker === "duck"
            ? Math.abs(Math.sin(st.time * 13)) * -5
            : 0;
        const catSpeakBob =
          !cur.reducedMotion && cur.speaking && cur.beat.speaker === "cat"
            ? Math.abs(Math.sin(st.time * 12)) * -4.5
            : 0;

        // Cat waiter
        if (cur.beat.catVisible !== false) {
          const catRef = CAT_V2_POSE_MAP[cur.beat.catPose];
          const catW = 166;
          const catH = 166;
          const catDrawX = st.catX * LOGICAL_W - catW / 2;
          const catDrawY = LOGICAL_H * 0.44 + breath * 0.7 + catSpeakBob;
          drawSheetFrame(ctx, assets.sheets[catRef.sheet], catRef, catDrawX, catDrawY, catW, catH, false);
        }

        // Koolo Duck
        const duckRef = DUCK_V2_POSE_MAP[cur.beat.duckPose];
        const duckW = 205;
        const duckH = 205;
        const duckDrawX = st.duckX * LOGICAL_W - duckW / 2;
        const duckDrawY = LOGICAL_H * 0.39 + breath + duckSpeakBob;
        drawSheetFrame(ctx, assets.sheets[duckRef.sheet], duckRef, duckDrawX, duckDrawY, duckW, duckH, false);

        // 3. Foreground Table / Sink Counter Occlusion + Props
        const p = cur.beat.props ?? {};
        if (cur.beat.scene === "cafe") {
          drawCafeTableForeground(ctx, LOGICAL_W, LOGICAL_H);

          // Two finished coffee cups on table
          const coffee = assets.props.coffee;
          if (coffee) {
            ctx.drawImage(coffee, 46, LOGICAL_H * 0.65, 58, 58);
            ctx.drawImage(coffee, 114, LOGICAL_H * 0.68, 54, 54);
          }

          // Paper bill on table
          if (p.billOnTable && assets.props.bill) {
            ctx.drawImage(assets.props.bill, LOGICAL_W * 0.52, LOGICAL_H * 0.66, 62, 62);
          }

          // Stacked cakes (A / A1 / A2)
          const cakeCount = p.cakeCount ?? 0;
          const cakeImg = assets.props.cake;
          if (cakeImg && cakeCount > 0) {
            const slidePx = st.cakeSlide * 195;
            const placements: Array<[number, number, number]> = [
              [142, LOGICAL_H * 0.62, 82],
              [210, LOGICAL_H * 0.63, 82],
              [110, LOGICAL_H * 0.56, 80],
              [178, LOGICAL_H * 0.55, 82],
              [236, LOGICAL_H * 0.57, 78],
              [132, LOGICAL_H * 0.49, 78],
              [194, LOGICAL_H * 0.48, 80],
              [158, LOGICAL_H * 0.43, 80],
            ];
            for (let i = 0; i < Math.min(cakeCount, placements.length); i++) {
              const [cx, cy, size] = placements[i];
              ctx.drawImage(cakeImg, cx + slidePx, cy, size, size);
            }
          }

          // Floor-draping absurdly long receipt (A1)
          if (st.longBill > 0.04 && assets.props.long_bill) {
            const lb = assets.props.long_bill;
            const drawH = 52 + st.longBill * 165;
            ctx.drawImage(lb, LOGICAL_W * 0.55, LOGICAL_H * 0.68, 76, drawH);
          }

          // Sneaky wallet peek (B1)
          if (p.walletPeek && assets.props.wallet) {
            ctx.drawImage(assets.props.wallet, duckDrawX + 128, duckDrawY + 114, 58, 58);
          }

          // Player first-person outstretched hand (B1)
          if (p.playerHand && assets.props.player_hand) {
            ctx.drawImage(assets.props.player_hand, LOGICAL_W * 0.25, LOGICAL_H * 0.66, 150, 150);
          }
        } else {
          // Dishwash scene
          drawDishwashCounterForeground(ctx, LOGICAL_W, LOGICAL_H);

          const stackCount = p.dirtyDishesCount ?? 0;
          const dishesImg = assets.props.dishes_stack;
          if (dishesImg && stackCount > 0) {
            ctx.drawImage(dishesImg, LOGICAL_W * 0.55, LOGICAL_H * 0.53, 92, 92);
            if (stackCount >= 5) {
              ctx.drawImage(dishesImg, LOGICAL_W * 0.56, LOGICAL_H * 0.41, 88, 88);
            }
          }
        }

        // 4. Comic FX (sweat, sparkle, shock, silence, bubbles)
        drawComicFx(ctx, cur.beat, duckDrawX + duckW / 2, duckDrawY + 12, st.time, st.bubbles);

        ctx.restore();

        // Warm storybook paper vignette border
        const vig = ctx.createRadialGradient(
          LOGICAL_W / 2,
          LOGICAL_H / 2,
          LOGICAL_W * 0.38,
          LOGICAL_W / 2,
          LOGICAL_H / 2,
          LOGICAL_H * 0.68,
        );
        vig.addColorStop(0, "rgba(0,0,0,0)");
        vig.addColorStop(1, "rgba(54, 38, 24, 0.14)");
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);

        rafId = requestAnimationFrame(render);
      };

      rafId = requestAnimationFrame(render);
      return () => {
        active = false;
        cancelAnimationFrame(rafId);
      };
    }, []);

    return (
      <canvas
        ref={canvasRef}
        className="dtv2-canvas"
        aria-label="Koolo Duck Interactive Theater Stage"
      />
    );
  },
);
