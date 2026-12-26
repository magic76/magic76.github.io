/**
 * Koolo Duck 2D Interactive Engine (Standalone POC)
 * -------------------------------------------------
 * - Pure Canvas 2D + JS Finite State Machine (zero LLM calls for runtime animation)
 * - Lazy on-demand sprite sheet loader (initial load: idle + blink only)
 * - Smooth spring-damped secondary motion (squash/stretch, hop arc, gentle tilt)
 * - Cozy Koolo watercolor learning desk scene (chalkboard, notebook, pencil, flashcards)
 */
(function () {
  "use strict";

  const LESSONS = [
    {
      id: "pick-up",
      term: "pick up",
      zh: "順路買 / 接人 / 撿起",
      boardText: "pick them up ✓",
      prompt: "「我順路去接他們」怎麼說最自然？",
      options: [
        { text: "I'll pick them up on the way.", correct: true },
        { text: "I'll pick up them on the way.", correct: false }
      ],
      okReply: "Nice. 代名詞放中間，很道地。",
      hintReply: "Hmm… 代名詞 them 要夾在 pick 和 up 中間喔。"
    },
    {
      id: "calm-down",
      term: "calm down",
      zh: "冷靜一下 / 緩和情緒",
      boardText: "calm down · breathe",
      prompt: "廚房快燒起來了，想請對方先冷靜一下：",
      options: [
        { text: "Hey, take a breath and calm down.", correct: true },
        { text: "Hey, take a breath and calm up.", correct: false }
      ],
      okReply: "Cool. 情緒降溫用 down，沒毛病。",
      hintReply: "再想想～讓火氣「降下來」是 calm down。"
    },
    {
      id: "find-out",
      term: "find out",
      zh: "查明 / 發現真相",
      boardText: "find out the truth",
      prompt: "「我們去查清楚餅乾是誰偷吃的」：",
      options: [
        { text: "Let's find out who ate the cookies.", correct: true },
        { text: "Let's find in who ate the cookies.", correct: false }
      ],
      okReply: "Bingo. 查出真相就是 find out。",
      hintReply: "把藏起來的真相「找出來」，所以是 find out。"
    }
  ];

  const POKE_QUIPS = [
    "…我在聽。",
    "點我不如點單字卡。",
    "raincoat status: cozy.",
    "再戳一下我就要打盹了。",
    "One line a day. 慢慢來。"
  ];

  const canvas = document.getElementById("duckStage");
  const ctx = canvas.getContext("2d");
  const hudState = document.getElementById("hudState");
  const hudFps = document.getElementById("hudFps");
  const hudBytes = document.getElementById("hudBytes");
  const scoreBadge = document.getElementById("scoreBadge");
  const flashcardsEl = document.getElementById("flashcards");
  const quizPromptEl = document.getElementById("quizPrompt");
  const quizOptionsEl = document.getElementById("quizOptions");
  const quizFeedbackEl = document.getElementById("quizFeedback");
  const actionButtons = Array.from(document.querySelectorAll(".action-bar .btn"));

  // Sprite atlas registry with lazy on-demand loading
  const spriteCache = new Map(); // actionName -> { meta, img, status: 'loading'|'ready'|'error' }
  let manifest = null;
  let loadedBytes = 0;

  // Logical stage dimensions (scales cleanly to any mobile/desktop DPR)
  let stageW = 800;
  let stageH = 500;

  // Duck Finite State Machine
  const duck = {
    state: "idle", // idle | blink | walk | celebrate | think | sleep
    facing: 1, // 1 = right, -1 = left
    x: 0.5, // normalized [0.18..0.82]
    targetX: 0.5,
    groundYRatio: 0.83,
    frameIdx: 0,
    frameTimer: 0,
    stateTimer: 0,
    nextAutoAction: 3.4,
    lastInteractionAt: performance.now(),
    sleepThresholdMs: 18000,
    // Secondary motion springs (preserve organic weight without replacing sprite art)
    scaleX: 1,
    scaleY: 1,
    velScaleX: 0,
    velScaleY: 0,
    hopY: 0,
    tiltRad: 0,
    targetTiltRad: 0,
    // Speech bubble
    bubbleText: "點我或點單字卡，開始今天的英文小技巧。",
    bubbleUntil: performance.now() + 5500,
    pokeIndex: 0
  };

  let activeLesson = LESSONS[0];
  let correctCount = 0;
  const particles = [];
  const dustMotes = Array.from({ length: 14 }, (_, i) => ({
    x: (i * 0.073 + 0.05) % 1,
    y: (i * 0.13 + 0.1) % 0.72,
    r: 1.4 + (i % 3) * 0.9,
    speed: 0.008 + (i % 4) * 0.004,
    phase: i * 1.1
  }));

  function updateHudBytes() {
    hudBytes.textContent = `${(loadedBytes / 1024).toFixed(1)} KiB`;
  }

  function loadActionSheet(actionName) {
    if (!manifest || !manifest.actions || !manifest.actions[actionName]) {
      return Promise.resolve(null);
    }
    const existing = spriteCache.get(actionName);
    if (existing) {
      return existing.promise;
    }
    const meta = manifest.actions[actionName];
    const entry = { meta, img: null, status: "loading", promise: null };
    entry.promise = new Promise((resolve) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        entry.img = img;
        entry.status = "ready";
        loadedBytes += meta.webpBytes || 0;
        updateHudBytes();
        resolve(entry);
      };
      img.onerror = () => {
        entry.status = "error";
        resolve(null);
      };
      const ver = meta.webpSha256 ? `?v=${meta.webpSha256.slice(0, 8)}` : "";
      img.src = `./assets/${meta.file}${ver}`;
    });
    spriteCache.set(actionName, entry);
    return entry.promise;
  }

  function getDrawableEntry(preferredAction) {
    const exact = spriteCache.get(preferredAction);
    if (exact && exact.status === "ready") return { entry: exact, fallback: false };
    // Trigger lazy load if defined in manifest
    if (manifest && manifest.actions && manifest.actions[preferredAction] && !exact) {
      loadActionSheet(preferredAction);
    }
    // Graceful fallback while loading or if optional sheet not generated yet
    const fallbackOrder =
      preferredAction === "sleep"
        ? ["blink", "idle"]
        : preferredAction === "think"
        ? ["blink", "idle"]
        : ["idle", "blink"];
    for (const name of fallbackOrder) {
      const cand = spriteCache.get(name);
      if (cand && cand.status === "ready") return { entry: cand, fallback: true };
    }
    return null;
  }

  function spawnParticles(kind, nx, ny) {
    const count = kind === "celebrate" ? 12 : kind === "think" ? 3 : 4;
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI * 0.85 + Math.random() * Math.PI * 0.7;
      const speed = kind === "celebrate" ? 75 + Math.random() * 95 : 22 + Math.random() * 20;
      particles.push({
        kind,
        x: nx * stageW + (Math.random() - 0.5) * 44,
        y: ny * stageH - 110 + (Math.random() - 0.5) * 30,
        vx: kind === "sleep" ? 12 + Math.random() * 10 : Math.cos(angle) * speed,
        vy: kind === "sleep" ? -26 - Math.random() * 14 : Math.sin(angle) * speed - 20,
        life: 0,
        maxLife: kind === "celebrate" ? 1.15 : 1.5,
        size: kind === "celebrate" ? 5 + Math.random() * 4 : 13,
        color: ["#e69528", "#9c5370", "#5b9a72", "#f2c14e"][i % 4]
      });
    }
  }

  function setBubble(text, ms) {
    duck.bubbleText = text;
    duck.bubbleUntil = performance.now() + (ms || 3600);
  }

  function pulseSpring(sx, sy) {
    duck.scaleX = sx;
    duck.scaleY = sy;
    duck.velScaleX = 0;
    duck.velScaleY = 0;
  }

  function setDuckState(nextState, opts) {
    const options = opts || {};
    duck.state = nextState;
    duck.frameIdx = 0;
    duck.frameTimer = 0;
    duck.stateTimer = 0;
    duck.targetTiltRad = 0;
    if (nextState !== "walk") {
      duck.targetX = duck.x;
    }
    if (!options.silent) {
      duck.lastInteractionAt = performance.now();
    }

    hudState.textContent = nextState.toUpperCase();
    for (const btn of actionButtons) {
      btn.classList.toggle("active", btn.dataset.action === nextState);
    }

    // Lazy-load requested sheet if not yet loaded
    loadActionSheet(nextState);

    if (nextState === "celebrate") {
      pulseSpring(0.92, 1.09);
      spawnParticles("celebrate", duck.x, duck.groundYRatio);
    } else if (nextState === "think") {
      pulseSpring(1.03, 0.97);
      duck.targetTiltRad = -0.09 * duck.facing;
      spawnParticles("think", duck.x, duck.groundYRatio);
    } else if (nextState === "sleep") {
      pulseSpring(1.05, 0.94);
    } else if (nextState === "blink") {
      pulseSpring(1.01, 0.99);
    }
  }

  function walkTo(normX, onArriveAction) {
    const clamped = Math.max(0.2, Math.min(0.8, normX));
    if (Math.abs(clamped - duck.x) < 0.03) {
      setDuckState(onArriveAction || "blink");
      return;
    }
    duck.facing = clamped >= duck.x ? 1 : -1;
    duck.targetX = clamped;
    duck.onArriveAction = onArriveAction || "idle";
    setDuckState("walk");
  }

  function resizeCanvas() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    stageW = Math.max(320, Math.round(rect.width));
    stageH = Math.max(260, Math.round(rect.height));
    canvas.width = Math.round(stageW * dpr);
    canvas.height = Math.round(stageH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Draw cozy watercolor-editorial study desk background
  function drawScene(nowSec) {
    // Warm cream parchment wall gradient
    const wallGrad = ctx.createLinearGradient(0, 0, 0, stageH * 0.72);
    wallGrad.addColorStop(0, "#fdf9ef");
    wallGrad.addColorStop(1, "#f4ead7");
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, stageW, stageH);

    // Soft warm sunlight shaft from top-left window
    ctx.save();
    const sunGrad = ctx.createLinearGradient(0, 0, stageW * 0.65, stageH * 0.85);
    sunGrad.addColorStop(0, "rgba(255, 244, 210, 0.55)");
    sunGrad.addColorStop(0.6, "rgba(255, 240, 200, 0.14)");
    sunGrad.addColorStop(1, "rgba(255, 240, 200, 0)");
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(stageW * 0.42, 0);
    ctx.lineTo(stageW * 0.75, stageH);
    ctx.lineTo(stageW * 0.08, stageH);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Mini chalkboard on top-left wall
    const cbX = stageW * 0.05;
    const cbY = stageH * 0.08;
    const cbW = Math.min(245, stageW * 0.34);
    const cbH = Math.min(116, stageH * 0.25);
    ctx.save();
    ctx.fillStyle = "#8d6342";
    roundRect(ctx, cbX - 6, cbY - 6, cbW + 12, cbH + 12, 10);
    ctx.fill();
    ctx.strokeStyle = "#3c2a21";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#35463f";
    roundRect(ctx, cbX, cbY, cbW, cbH, 6);
    ctx.fill();

    // Chalkboard text
    ctx.fillStyle = "rgba(248, 244, 232, 0.7)";
    ctx.font = `600 ${Math.max(10, Math.round(cbH * 0.13))}px sans-serif`;
    ctx.fillText("TODAY'S TIP", cbX + 12, cbY + cbH * 0.28);
    ctx.fillStyle = "#fff9eb";
    ctx.font = `700 ${Math.max(13, Math.round(cbH * 0.22))}px Georgia, serif`;
    ctx.fillText(activeLesson.boardText, cbX + 12, cbY + cbH * 0.62);
    ctx.fillStyle = "rgba(242, 193, 78, 0.9)";
    ctx.font = `600 ${Math.max(10, Math.round(cbH * 0.13))}px sans-serif`;
    ctx.fillText(`★ ${activeLesson.term}`, cbX + 12, cbY + cbH * 0.86);
    ctx.restore();

    // Wooden desk surface
    const deskY = stageH * 0.68;
    const deskGrad = ctx.createLinearGradient(0, deskY, 0, stageH);
    deskGrad.addColorStop(0, "#e5cba9");
    deskGrad.addColorStop(0.18, "#dcbf99");
    deskGrad.addColorStop(1, "#cba87d");
    ctx.fillStyle = deskGrad;
    ctx.fillRect(0, deskY, stageW, stageH - deskY);

    // Desk top ink edge line
    ctx.strokeStyle = "#7a5b42";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, deskY);
    ctx.lineTo(stageW, deskY);
    ctx.stroke();

    // Soft wood grain strokes
    ctx.strokeStyle = "rgba(122, 91, 66, 0.14)";
    ctx.lineWidth = 1.5;
    for (let i = 1; i <= 3; i++) {
      const gy = deskY + ((stageH - deskY) * i) / 4;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.quadraticCurveTo(stageW * 0.5, gy + (i % 2 === 0 ? 5 : -4), stageW, gy);
      ctx.stroke();
    }

    // Notebook & pencil prop on right side of desk
    const nbX = stageW * 0.77;
    const nbY = deskY + (stageH - deskY) * 0.16;
    const nbW = Math.min(130, stageW * 0.18);
    const nbH = Math.min(72, stageH * 0.15);
    ctx.save();
    ctx.translate(nbX, nbY);
    ctx.rotate(-0.07);
    ctx.fillStyle = "#fffdf6";
    ctx.strokeStyle = "#4d3c30";
    ctx.lineWidth = 1.8;
    roundRect(ctx, 0, 0, nbW, nbH, 6);
    ctx.fill();
    ctx.stroke();
    // Ruled notebook lines
    ctx.strokeStyle = "rgba(130, 155, 175, 0.35)";
    ctx.lineWidth = 1;
    for (let r = 1; r <= 4; r++) {
      ctx.beginPath();
      ctx.moveTo(12, (nbH * r) / 5);
      ctx.lineTo(nbW - 10, (nbH * r) / 5);
      ctx.stroke();
    }
    // Red margin line
    ctx.strokeStyle = "rgba(196, 102, 118, 0.45)";
    ctx.beginPath();
    ctx.moveTo(18, 4);
    ctx.lineTo(18, nbH - 4);
    ctx.stroke();
    // Yellow pencil resting diagonally
    ctx.translate(nbW * 0.25, nbH + 8);
    ctx.rotate(-0.18);
    ctx.fillStyle = "#eab64d";
    ctx.strokeStyle = "#3c2d24";
    ctx.lineWidth = 1.5;
    roundRect(ctx, 0, 0, nbW * 0.75, 8, 2);
    ctx.fill();
    ctx.stroke();
    // Pencil tip
    ctx.fillStyle = "#f2dec0";
    ctx.beginPath();
    ctx.moveTo(nbW * 0.75, 0);
    ctx.lineTo(nbW * 0.75 + 12, 4);
    ctx.lineTo(nbW * 0.75, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Small decorative flashcard stack on left side of desk
    const fcX = stageW * 0.08;
    const fcY = deskY + (stageH - deskY) * 0.26;
    const fcW = Math.min(104, stageW * 0.15);
    const fcH = Math.min(56, stageH * 0.12);
    ctx.save();
    ctx.translate(fcX, fcY);
    ctx.rotate(0.06);
    ctx.fillStyle = "#f9f1e2";
    ctx.strokeStyle = "#5a4638";
    ctx.lineWidth = 1.6;
    roundRect(ctx, -4, 4, fcW, fcH, 7);
    ctx.fill();
    ctx.stroke();
    ctx.rotate(-0.09);
    ctx.fillStyle = "#fffdf8";
    roundRect(ctx, 0, 0, fcW, fcH, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#9c5370";
    ctx.font = `700 ${Math.max(10, Math.round(fcH * 0.24))}px sans-serif`;
    ctx.fillText(activeLesson.term, 10, fcH * 0.56);
    ctx.restore();

    // Floating sunlight dust motes
    ctx.save();
    for (const m of dustMotes) {
      const mx = ((m.x + nowSec * m.speed) % 1) * stageW;
      const my = (m.y + Math.sin(nowSec * 0.9 + m.phase) * 0.015) * stageH;
      ctx.fillStyle = "rgba(255, 248, 224, 0.65)";
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawDuck(nowMs) {
    const resolved = getDrawableEntry(duck.state);
    const groundY = stageH * duck.groundYRatio;
    const drawX = duck.x * stageW;

    // Responsive character size (~52% of stage height)
    const spriteSize = Math.min(265, Math.max(165, stageH * 0.54));

    // Procedural secondary motion offsets (enhances sprite frames cleanly)
    let extraHopY = 0;
    let extraScaleX = duck.scaleX;
    let extraScaleY = duck.scaleY;
    let extraTilt = duck.tiltRad;

    if (resolved && resolved.fallback) {
      // Expressive spring fallback ONLY while optional sheet is still loading or unavailable
      const t = duck.stateTimer;
      if (duck.state === "celebrate") {
        const bounce = Math.abs(Math.sin(t * 7.2));
        extraHopY = -bounce * 26;
        extraScaleX *= 1 + (0.5 - bounce) * 0.08;
        extraScaleY *= 1 + (bounce - 0.5) * 0.09;
      } else if (duck.state === "think") {
        extraTilt += Math.sin(t * 2.2) * 0.04;
      } else if (duck.state === "sleep") {
        const breath = Math.sin(t * 2.1);
        extraScaleY *= 0.93 + breath * 0.025;
        extraScaleX *= 1.05 - breath * 0.02;
      }
    }

    // Soft grounded shadow beneath the slate rain boots
    const shadowScale = Math.max(0.55, 1 + extraHopY / 110);
    ctx.save();
    ctx.fillStyle = "rgba(74, 52, 36, 0.22)";
    ctx.beginPath();
    ctx.ellipse(
      drawX,
      groundY - 4,
      spriteSize * 0.26 * shadowScale,
      spriteSize * 0.055 * shadowScale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();

    if (!resolved) {
      // Minimal loading state before first sheet finishes decoding
      ctx.fillStyle = "#6c5a4f";
      ctx.font = "600 13px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("載入 Koolo 鴨素材中…", drawX, groundY - 80);
      ctx.textAlign = "left";
      return;
    }

    const { entry, fallback } = resolved;
    const meta = entry.meta;
    // When sleeping without a dedicated sleep sheet, hold blink frame #3 (eyes closed)
    const frameIndex =
      fallback && duck.state === "sleep" && meta.action === "blink"
        ? 2
        : duck.frameIdx % meta.frames;
    const col = frameIndex % meta.cols;
    const row = Math.floor(frameIndex / meta.cols);
    const sx = col * meta.cellW;
    const sy = row * meta.cellH;

    // Anchor bottom-center directly to groundY
    const anchorY = meta.anchorY || 0.9625;
    ctx.save();
    ctx.translate(drawX, groundY + extraHopY);
    ctx.rotate(extraTilt);
    ctx.scale(duck.facing * extraScaleX, extraScaleY);

    ctx.drawImage(
      entry.img,
      sx,
      sy,
      meta.cellW,
      meta.cellH,
      -spriteSize * 0.5,
      -spriteSize * anchorY,
      spriteSize,
      spriteSize
    );
    ctx.restore();

    // Speech bubble above duck
    if (duck.bubbleText && nowMs < duck.bubbleUntil) {
      const alpha = Math.min(1, (duck.bubbleUntil - nowMs) / 450);
      drawSpeechBubble(drawX, groundY - spriteSize * 0.96 + extraHopY, duck.bubbleText, alpha);
    }
  }

  function drawSpeechBubble(cx, topY, text, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = "600 13px -apple-system, BlinkMacSystemFont, 'Noto Sans TC', sans-serif";
    const padX = 12;
    const padY = 8;
    const metrics = ctx.measureText(text);
    const bw = Math.min(stageW - 28, metrics.width + padX * 2);
    const bh = 32;
    const bx = Math.max(14, Math.min(stageW - bw - 14, cx - bw / 2));
    const by = Math.max(12, topY - bh - 10);

    ctx.fillStyle = "rgba(255, 253, 248, 0.96)";
    ctx.strokeStyle = "#8a6f59";
    ctx.lineWidth = 1.6;
    roundRect(ctx, bx, by, bw, bh, 12);
    ctx.fill();
    ctx.stroke();

    // Pointer tail
    const tailX = Math.max(bx + 16, Math.min(bx + bw - 16, cx));
    ctx.fillStyle = "rgba(255, 253, 248, 0.96)";
    ctx.beginPath();
    ctx.moveTo(tailX - 6, by + bh - 1);
    ctx.lineTo(tailX, by + bh + 7);
    ctx.lineTo(tailX + 6, by + bh - 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#2c231f";
    ctx.fillText(text, bx + padX, by + 20, bw - padX * 2);
    ctx.restore();
  }

  function drawParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === "celebrate") p.vy += 170 * dt;
      const alpha = 1 - p.life / p.maxLife;
      ctx.save();
      ctx.globalAlpha = alpha;
      if (p.kind === "celebrate") {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === "sleep") {
        ctx.fillStyle = "#6e5c78";
        ctx.font = "700 14px Georgia, serif";
        ctx.fillText("z", p.x, p.y);
      } else if (p.kind === "think") {
        ctx.fillStyle = "#8f546d";
        ctx.font = "700 15px Georgia, serif";
        ctx.fillText("?", p.x, p.y);
      }
      ctx.restore();
    }
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  function update(dt, nowMs) {
    duck.stateTimer += dt;

    // Spring physics for squash & stretch
    const stiffness = 140;
    const damping = 14;
    duck.velScaleX += ((1 - duck.scaleX) * stiffness - duck.velScaleX * damping) * dt;
    duck.velScaleY += ((1 - duck.scaleY) * stiffness - duck.velScaleY * damping) * dt;
    duck.scaleX += duck.velScaleX * dt;
    duck.scaleY += duck.velScaleY * dt;
    duck.tiltRad += (duck.targetTiltRad - duck.tiltRad) * Math.min(1, dt * 8);

    // Advance sprite frame using manifest FPS
    const resolved = getDrawableEntry(duck.state);
    if (resolved) {
      const meta = resolved.entry.meta;
      const fps = meta.fps || 6;
      duck.frameTimer += dt;
      const frameDur = 1 / fps;
      if (duck.frameTimer >= frameDur) {
        duck.frameTimer -= frameDur;
        if (meta.loop) {
          duck.frameIdx = (duck.frameIdx + 1) % meta.frames;
        } else {
          if (duck.frameIdx + 1 < meta.frames) {
            duck.frameIdx += 1;
          } else if (duck.state === "blink" || duck.state === "aha") {
            setDuckState("idle", { silent: true });
          }
        }
      }
    }

    // Walk movement toward targetX
    if (duck.state === "walk") {
      const speed = 0.22; // normalized width per second
      const dx = duck.targetX - duck.x;
      const step = speed * dt;
      if (Math.abs(dx) <= step) {
        duck.x = duck.targetX;
        const next = duck.onArriveAction || "idle";
        duck.onArriveAction = null;
        setDuckState(next, { silent: true });
      } else {
        duck.x += Math.sign(dx) * step;
      }
    }

    // Autonomous behavior (no LLM)
    const idleForMs = nowMs - duck.lastInteractionAt;
    if (duck.state === "idle") {
      if (idleForMs > duck.sleepThresholdMs) {
        setDuckState("sleep", { silent: true });
        setBubble("沒人理我… 先瞇一下。", 3200);
      } else if (duck.stateTimer >= duck.nextAutoAction) {
        duck.nextAutoAction = 3.2 + Math.random() * 3.8;
        if (Math.random() < 0.72) {
          setDuckState("blink", { silent: true });
        } else {
          // Gentle autonomous desk stroll
          const wanderX = 0.34 + Math.random() * 0.34;
          walkTo(wanderX, "idle");
        }
      }
    } else if (duck.state === "celebrate" && duck.stateTimer > 2.6) {
      setDuckState("idle", { silent: true });
    } else if (duck.state === "think" && duck.stateTimer > 3.2) {
      setDuckState("idle", { silent: true });
    } else if (duck.state === "point" && duck.stateTimer > 3.4) {
      setDuckState("idle", { silent: true });
    } else if (duck.state === "sleep") {
      if (Math.random() < dt * 1.4) {
        spawnParticles("sleep", duck.x + 0.03, duck.groundYRatio - 0.06);
      }
    }
  }

  // Render flashcards & quiz UI
  function renderFlashcards() {
    flashcardsEl.innerHTML = "";
    LESSONS.forEach((lesson, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "flashcard" + (lesson.id === activeLesson.id ? " selected" : "");
      btn.innerHTML = `<span class="term">${lesson.term}</span><span class="zh">${lesson.zh}</span>`;
      btn.addEventListener("click", () => selectLesson(lesson, idx));
      flashcardsEl.appendChild(btn);
    });
  }

  function selectLesson(lesson, idx) {
    activeLesson = lesson;
    renderFlashcards();
    // Walk over and POINT toward the selected flashcard / chalkboard!
    const target = idx === 0 ? 0.34 : idx === 1 ? 0.5 : 0.64;
    walkTo(target, "point");
    setBubble(`看這裡！"${lesson.term}" 這樣用。`, 3400);

    quizPromptEl.textContent = lesson.prompt;
    quizFeedbackEl.textContent = "";
    quizOptionsEl.innerHTML = "";
    lesson.options.forEach((opt) => {
      const optBtn = document.createElement("button");
      optBtn.type = "button";
      optBtn.className = "quiz-opt";
      optBtn.textContent = opt.text;
      optBtn.addEventListener("click", () => {
        if (opt.correct) {
          optBtn.classList.add("correct");
          correctCount += 1;
          scoreBadge.textContent = `答對 ${correctCount} 題`;
          quizFeedbackEl.textContent = `✓ ${lesson.okReply}`;
          setDuckState("celebrate");
          setBubble(lesson.okReply, 3800);
        } else {
          optBtn.classList.add("wrong");
          quizFeedbackEl.textContent = `… ${lesson.hintReply}`;
          setDuckState("think");
          setBubble(lesson.hintReply, 4000);
        }
      });
      quizOptionsEl.appendChild(optBtn);
    });
  }

  // Canvas pointer interactions
  canvas.addEventListener("pointerdown", (e) => {
    const rect = canvas.getBoundingClientRect();
    const clickX = (e.clientX - rect.left) / rect.width;
    const clickY = (e.clientY - rect.top) / rect.height;

    const duckCx = duck.x;
    const duckCy = duck.groundYRatio - 0.22;
    const hitDuck = Math.abs(clickX - duckCx) < 0.13 && Math.abs(clickY - duckCy) < 0.26;

    if (hitDuck) {
      if (duck.state === "sleep") {
        setDuckState("blink");
        pulseSpring(0.92, 1.08);
        setBubble("嗯？我醒了，沒在偷懶。", 3200);
      } else {
        pulseSpring(1.12, 0.88);
        const quip = POKE_QUIPS[duck.pokeIndex % POKE_QUIPS.length];
        duck.pokeIndex += 1;
        setDuckState(duck.pokeIndex % 2 === 0 ? "celebrate" : "blink");
        setBubble(quip, 3200);
      }
    } else {
      walkTo(clickX, "blink");
    }
  });

  // Action bar buttons
  actionButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      const action = btn.dataset.action;
      if (action === "walk") {
        const nextX = duck.x > 0.5 ? 0.28 : 0.72;
        walkTo(nextX, "idle");
      } else {
        setDuckState(action);
      }
    });
  });

  // Main 60 FPS loop with FPS telemetry
  let lastTs = performance.now();
  let fpsFrames = 0;
  let fpsAccum = 0;

  function tick(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;

    fpsFrames += 1;
    fpsAccum += dt;
    if (fpsAccum >= 0.5) {
      hudFps.textContent = String(Math.round(fpsFrames / fpsAccum));
      fpsFrames = 0;
      fpsAccum = 0;
    }

    update(dt, now);
    drawScene(now / 1000);
    drawDuck(now);
    drawParticles(dt);

    requestAnimationFrame(tick);
  }

  async function init() {
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);
    renderFlashcards();
    selectLesson(LESSONS[0], 0);
    duck.x = 0.5;
    duck.targetX = 0.5;
    setDuckState("idle", { silent: true });

    try {
      const res = await fetch("./assets/manifest.json", { cache: "no-cache" });
      manifest = await res.json();
      // Load ONLY initial actions first (on-demand loading for the rest)
      const initial = manifest.initialActions || ["idle", "blink"];
      await Promise.all(initial.map((a) => loadActionSheet(a)));
    } catch (err) {
      setBubble("素材 manifest 載入失敗，請以本機 HTTP 伺服器開啟。", 8000);
      console.error(err);
    }

    requestAnimationFrame(tick);
  }

  init();
})();
