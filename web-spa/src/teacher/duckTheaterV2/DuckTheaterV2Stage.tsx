import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef } from "react";
import { actingAt, handshakeFrame, progress } from "./acting";
import { drawCakes, drawPlates, drawSpeech } from "./stageDetails";
import { initTheaterCanvas, roundRect } from "../duckCanvasShared";
import { buildTheaterDirective, resolveGodotStageCoat } from "../godotStageProtocol";
import type { DuckOutfitId } from "../duckWardrobe";
import { useGodotStage } from "../useGodotStage";
import {
  CAT_V2_POSE_MAP,
  DUCK_V2_POSE_MAP,
  loadTheaterV2Assets,
  type LoadedTheaterV2Assets,
  type SheetFrameRef,
} from "./assets";
import type { TheaterBeat, TheaterEpisode } from "./types";

export interface DuckTheaterV2StageHandle {
  captureSnapshot: () => string | null;
}

interface DuckTheaterV2StageProps {
  episode?: TheaterEpisode;
  onReady?: (episodeId: string) => void;
  beat: TheaterBeat;
  runToken?: number;
  choosing?: boolean;
  paused: boolean;
  speaking: boolean;
  reducedMotion: boolean;
  outfit?: DuckOutfitId;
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
  const tableY = LOGICAL_H * 0.69;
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
  const counterY = LOGICAL_H * 0.71;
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
  function DuckTheaterV2Stage({ episode, onReady, beat, runToken, choosing, paused, speaking, reducedMotion, outfit = "star" }, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const assetsRef = useRef<LoadedTheaterV2Assets>({ scenes: {}, sheets: {}, props: {} });
    const propsRef = useRef({ beat, runToken, choosing, paused, speaking, reducedMotion });
    propsRef.current = { beat, runToken, choosing, paused, speaking, reducedMotion };
    const theaterDirective = useMemo(() => buildTheaterDirective({
      episodeId: episode?.id ?? "whos-paying",
      beat,
      playing: !paused,
      restart: false,
      speaking,
      choosing: Boolean(choosing),
      reducedMotion,
      coat: typeof window !== "undefined" ? resolveGodotStageCoat(window.location.search) : "star",
      outfit,
    }), [episode?.id, beat, paused, speaking, choosing, reducedMotion, outfit]);
    const godotStage = useGodotStage({
      mode: "theater",
      directive: theaterDirective,
      replay: runToken ?? 0,
    });

    useEffect(() => {
      if (godotStage.ready && episode) {
        onReady?.(episode.id);
      }
    }, [godotStage.ready, episode, onReady]);

    const animRef = useRef({
      duckX: beat.duckX ?? 0.36,
      catX: beat.catPose === "walk_in" ? 1.12 : (beat.catX ?? 0.74),
      camZoom: beat.camZoom ?? 1,
      camX: beat.camX ?? 0.5,
      camY: beat.camY ?? 0.5,
      longBill: beat.props?.longBillLength ?? 0,
      prevBeatId: beat.id,
      prevDuckPose: beat.duckPose as string,
      duckPoseElapsed: 0,
      runToken,
      beatElapsed: 0,
      posePop: 0,
      shakeTimer: 0,
      shakeMag: 0,
      time: 0,
      bubbles: Array.from({ length: 10 }, (_, i): Bubble => ({
        x: 78 + i * 18,
        y: 345 - i * 20,
        r: 4.5 + (i % 3) * 3,
        vy: 28 + (i % 4) * 11,
        phase: i * 0.9,
      })),
    });

    useImperativeHandle(ref, () => ({
      captureSnapshot: () => {
        if (godotStage.active) {
          const win = godotStage.frame.current?.contentWindow as
            | (Window & { kooloCaptureSnapshot?: () => string | null })
            | null;
          try {
            const shot = win?.kooloCaptureSnapshot?.();
            if (shot) return shot;
          } catch {
            /* Fall through to null if cross-origin or unavailable */
          }
          return null;
        }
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
    }), [godotStage.active, godotStage.frame]);

    useEffect(() => {
      if (godotStage.active) return undefined;
      let active = true;
      let rafId = 0;

      const canvas = canvasRef.current;
      const ctx = initTheaterCanvas(canvas, LOGICAL_W, LOGICAL_H);
      if (!ctx || !canvas) return undefined;

      // Fit the whole stage width, including the waiter, even on tall phone screens.
      let height = LOGICAL_H;
      let dirty = true;
      const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(([entry]) => {
        const box = entry.contentRect;
        if (!active || !box.width || !box.height) return;
        height = Math.max(340, Math.min(850, Math.round(LOGICAL_W * box.height / box.width)));
        initTheaterCanvas(canvas, LOGICAL_W, height);
        dirty = true;
      });
      observer?.observe(canvas);
      void loadTheaterV2Assets(() => active, episode).then((loaded) => {
        if (!active) return;
        assetsRef.current = loaded;
        dirty = true;
        if (episode) onReady?.(episode.id);
      });

      let lastTs = performance.now();
      const render = (now: number) => {
        if (!active) return;
        const elapsed = Math.max(0, (now - lastTs) / 1000);
        const dt = Math.min(.05, elapsed);
        lastTs = now;
        const cur = propsRef.current;
        const st = animRef.current;

        if (!dirty && cur.paused && st.prevBeatId === cur.beat.id) {
          rafId = requestAnimationFrame(render);
          return;
        }
        dirty = false;
        if (!cur.paused) {
          if (!cur.reducedMotion) st.time += dt;
          if (st.prevBeatId !== cur.beat.id || st.runToken !== cur.runToken) {
            st.runToken = cur.runToken;
            st.prevBeatId = cur.beat.id;
            st.beatElapsed = 0;
            st.shakeTimer = 0;
            st.posePop = cur.reducedMotion ? 0 : 1;
            if (cur.beat.catPose === "walk_in") {
              st.catX = 1.14;
            }
            if (cur.beat.camShake && !cur.reducedMotion) {
              st.shakeTimer = 0.28;
              st.shakeMag = cur.beat.camShake;
            }
          }
          st.beatElapsed = cur.choosing ? cur.beat.durationMs / 1000 : st.beatElapsed + elapsed;
          st.posePop = Math.max(0, st.posePop - dt * 5.2);
          st.shakeTimer = Math.max(0, st.shakeTimer - dt);
        }
        const ms = st.beatElapsed * 1000;
        const still = cur.reducedMotion;
        const shot = actingAt(cur.beat, ms, still);
        if (!cur.paused) {
          if (st.prevDuckPose !== shot.duck) {
            st.prevDuckPose = shot.duck;
            st.duckPoseElapsed = 0;
          } else {
            st.duckPoseElapsed += dt;
          }
          const lerp = still || cur.choosing ? 1 : Math.min(1, dt * 5.4);
          const camLerp = still || cur.choosing ? 1 : Math.min(1, dt * 3.8);
          st.duckX += (shot.duckX - st.duckX) * lerp;
          const catLerp = !still && shot.cat === "walk_in" ? Math.min(1, dt * 3.4) : lerp;
          st.catX += (shot.catX - st.catX) * catLerp;
          st.camZoom += (shot.zoom - st.camZoom) * camLerp;
          st.camX += (shot.focus - st.camX) * camLerp;
          st.camY += ((cur.beat.camY ?? 0.5) - st.camY) * camLerp;
          st.longBill += ((cur.beat.props?.longBillLength ?? 0) - st.longBill) * (still || cur.choosing ? 1 : Math.min(1, dt * 3.2));

          if (!cur.reducedMotion && cur.beat.fx === "bubbles") {
            for (const b of st.bubbles) {
              b.y -= b.vy * dt;
              if (b.y < 120) {
                b.y = 352;
                b.x = 76 + Math.random() * 155;
              }
            }
          }
        }

        const assets = assetsRef.current;
        ctx.clearRect(0, 0, LOGICAL_W, height);
        const offset = Math.round((height - LOGICAL_H) * .5);
        const bottom = Math.max(LOGICAL_H, height - offset);
        const closeUp = shot.duck === "grateful_handshake";

        // Camera transform (+ optional comedic thud micro-shake)
        ctx.save();
        ctx.translate(0, offset);
        const shakeX = st.shakeTimer > 0 ? Math.sin(st.time * 65) * st.shakeMag * (st.shakeTimer / 0.28) : 0;
        const shakeY = st.shakeTimer > 0 ? Math.cos(st.time * 58) * st.shakeMag * 0.6 * (st.shakeTimer / 0.28) : 0;
        const pivotX = LOGICAL_W * st.camX;
        const pivotY = LOGICAL_H * st.camY;
        ctx.translate(pivotX + shakeX, pivotY + shakeY);
        ctx.scale(st.camZoom, st.camZoom);
        ctx.translate(-pivotX, -pivotY);

        // 1. Background
        ctx.save();
        ctx.translate(0, Math.min(0, -offset));
        drawCoverImage(ctx, assets.scenes[cur.beat.scene], LOGICAL_W, Math.max(LOGICAL_H, height));
        ctx.restore();

        // 2. Characters (positioned behind table / sink counter; hold calmly while choosing)
        const breath = still || cur.choosing ? 0 : Math.sin(st.time * 1.6) * 0.9;
        const duckTalking = !still && !cur.choosing && cur.speaking && cur.beat.speaker === "duck";
        const catTalking = !still && !cur.choosing && cur.speaking && cur.beat.speaker === "cat";
        if (cur.beat.catVisible !== false) {
          const base = CAT_V2_POSE_MAP[shot.cat];
          const walk = shot.cat === "walk_in" && !still && !cur.choosing;
          const animate = base.animateAll && !still && !cur.choosing && (shot.cat !== "shared_talk" || catTalking);
          const totalCat = base.cols * base.rows;
          const catFrame = animate
            ? base.loop !== false
              ? Math.floor(st.beatElapsed * (walk ? 8 : 5)) % totalCat
              : Math.min(totalCat - 1, Math.floor(st.beatElapsed * 5))
            : base.frame;
          const cat = catFrame === base.frame ? base : { ...base, frame: catFrame };
          const size = 184;
          const x = st.catX * LOGICAL_W - size / 2;
          const y = 183 + breath * .65 - (walk ? Math.abs(Math.sin(st.time * 8)) * 4.5 : 0);
          drawSheetFrame(ctx, assets.sheets[cat.sheet], cat, x, y, size, size, walk);
          if (catTalking) drawSpeech(ctx, shot.cat, x, y, size, st.beatElapsed);
        }

        const base = DUCK_V2_POSE_MAP[shot.duck];
        const animate = base.animateAll && !still && !cur.choosing && (shot.duck !== "shared_talk" || duckTalking);
        const totalDuck = base.cols * base.rows;
        const oneShotHold = base.animateAll && base.loop === false && cur.choosing ? totalDuck - 1 : base.frame;
        const frame = closeUp && !still ? handshakeFrame(ms)
          : animate
            ? base.loop !== false
              ? Math.floor(st.duckPoseElapsed * 5.5) % totalDuck
              : Math.min(totalDuck - 1, Math.floor(st.duckPoseElapsed * 5.5))
            : oneShotHold;
        const duck = frame === base.frame ? base : { ...base, frame };
        const size = closeUp ? (height < 400 ? 279 : 306) : 235;
        const x = (closeUp ? .5 : st.duckX) * LOGICAL_W - size / 2;
        const y = closeUp ? (height < 400 ? 78 : 52) : (shot.duck === "lunge" ? 139 : 154) + breath;
        drawSheetFrame(ctx, assets.sheets[duck.sheet], duck, x, y, size, size);
        if (duckTalking) drawSpeech(ctx, shot.duck, x, y, size, st.beatElapsed);

        // 3. Foreground occludes the feet. Handshake and wallet are painted into the pose.
        const p = cur.beat.props ?? {};
        if (cur.beat.scene === "dishwash") {
          drawDishwashCounterForeground(ctx, LOGICAL_W, bottom);
          drawPlates(ctx, p.dirtyDishesCount ?? 0, ms, still);
        } else {
          drawCafeTableForeground(ctx, LOGICAL_W, bottom);
          if (p.centerProp && assets.props[p.centerProp]) {
            const px = (p.centerPropX ?? .52) * LOGICAL_W - 44;
            const py = 303 - Math.sin(st.posePop * Math.PI) * 10;
            ctx.drawImage(assets.props[p.centerProp], px, py, 88, 88);
          }
          if (p.billOnTable !== undefined && !closeUp && assets.props.coffee) {
            ctx.drawImage(assets.props.coffee, 18, 329, 53, 53);
            ctx.drawImage(assets.props.coffee, 52, 378, 47, 47);
          }
          const pawX = st.catX * LOGICAL_W - 85;
          const pawY = 265 + breath * .65;
          const cakeCount = p.cakeCount ?? 0;
          if (cakeCount && assets.props.cake) {
            const slide = p.cakeSlideOut ?? 0;
            const retreat = !slide || still ? slide : slide < 1
              ? slide * progress(ms, 150, 730)
              : .55 + .45 * progress(ms, 20, 530);
            drawCakes(ctx, assets.props.cake, cakeCount, ms, still, retreat, pawX, pawY);
          }
          if (p.billOnTable && !closeUp && shot.cat !== "present_bill") {
            const long = p.longBillLength && st.longBill > .04 && assets.props.long_bill;
            if (long) {
              ctx.drawImage(long, 275, 317, 90, 71 + st.longBill * 145);
            } else if (assets.props.bill) {
              const t = !still && cur.beat.catPose === "set_down" ? progress(ms, 370, 370) : 1;
              const tx = 285;
              ctx.drawImage(assets.props.bill, pawX + t * (tx - pawX), pawY + t * (328 - pawY), 65, 65);
            }
          }
        }
        // 4. Comic accents follow the current drawing, including reduced-motion holds.
        drawComicFx(ctx, cur.beat, x + size / 2, y + 14, still ? 0 : st.time, st.bubbles);

        ctx.restore();

        // Warm storybook paper vignette border
        const vig = ctx.createRadialGradient(195, height / 2, 146, 195, height / 2, Math.max(266, height * .65));
        vig.addColorStop(0, "rgba(0,0,0,0)");
        vig.addColorStop(1, "rgba(54, 38, 24, 0.14)");
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, LOGICAL_W, height);

        rafId = requestAnimationFrame(render);
      };

      rafId = requestAnimationFrame(render);
      return () => {
        active = false;
        observer?.disconnect();
        cancelAnimationFrame(rafId);
      };
    }, [episode, onReady, godotStage.active]);

    if (godotStage.active) {
      return (
        <div className="dtv2-canvas" style={{ position: "relative", background: "#fbf5e8" }}>
          {godotStage.src && (
            <iframe
              ref={godotStage.frame}
              title="Koolo Duck Interactive Theater Stage"
              src={godotStage.src}
              tabIndex={-1}
              style={{
                display: "block",
                border: 0,
                pointerEvents: "none",
                width: "100%",
                height: "100%",
                opacity: godotStage.ready ? 1 : 0,
                transition: "opacity 160ms ease",
              }}
            />
          )}
        </div>
      );
    }

    return (
      <canvas
        ref={canvasRef}
        className="dtv2-canvas"
        aria-label="Koolo Duck Interactive Theater Stage"
      />
    );
  },
);
