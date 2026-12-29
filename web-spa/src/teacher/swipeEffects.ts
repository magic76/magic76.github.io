type Effect = "leaf" | "wind" | "star" | "bubble" | "petal" | "bolt" | "rainbow" | "meteor" | "duck";
const active = new WeakMap<HTMLCanvasElement, {effect: Effect; frame: number}>();

function choose(speed: number, previous?: Effect): Effect {
 const fast = Math.min(1, Math.abs(speed) / 1.5);
 const weights: [Effect, number][] = [
  ["leaf", 32 - 14 * fast], ["wind", 13 + 14 * fast], ["star", 15],
  ["bubble", 12], ["petal", 12 - 4 * fast], ["bolt", 8],
  ["rainbow", 6], ["meteor", 1 + 4 * fast], ["duck", 1]
 ];
 const choices = weights.filter(([name]) => name !== previous);
 let roll = Math.random() * choices.reduce((sum, [, weight]) => sum + weight, 0);
 return choices.find(([, weight]) => (roll -= weight) < 0)?.[0] ?? (previous === "leaf" ? "wind" : "leaf");
}

export function burst(canvas: HTMLCanvasElement, direction: number, speed: number, count: number): void {
 const last = active.get(canvas);
 if (last) cancelAnimationFrame(last.frame);
 const ctx = canvas.getContext("2d");
 if (!ctx) return;
 const w = canvas.clientWidth, h = canvas.clientHeight;
 ctx.clearRect(0, 0, w, h);
 const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
 if (motion.matches || !w || !h) return;
 const scale = Math.min(window.devicePixelRatio || 1, 1.5);
 if (canvas.width !== Math.round(w * scale)) canvas.width = Math.round(w * scale);
 if (canvas.height !== Math.round(h * scale)) canvas.height = Math.round(h * scale);
 ctx.setTransform(scale, 0, 0, scale, 0, 0);
 ctx.lineCap = "round";
 const effect = choose(speed, last?.effect);
 const state = {effect, frame: 0};
 active.set(canvas, state);
 const tint = direction > 0 ? "#37bd99" : "#f6a15b";
 const colors = [tint, count >= 7 ? "#ffbf44" : "#a79af7", "#62cbe4", "#ff90ab"];
 const particles = Array.from({length: 9 + Math.min(count, 10)}, () => ({
  delay: Math.random() * .26, spread: Math.random() - .5, size: 3 + Math.random() * 6
 }));
 const start = performance.now();
 function draw(now: number) {
  if (!ctx || !canvas.isConnected) return;
  ctx.clearRect(0, 0, w, h);
  const time = Math.max(0, now - start) / 480;
  if (time >= 1 || motion.matches) return;
  particles.forEach(({delay, spread, size}, i) => {
   const t = (time - delay) / (1 - delay);
   if (t <= 0) return;
   const x = w / 2 + direction * (w * (.13 + .44 * t) + spread * 56);
   const y = h * .48 - Math.min(h * .18, 145) * Math.sin(t * 2) + spread * (54 + t * 170);
   ctx.save();
   ctx.translate(x, y);
   ctx.globalAlpha = Math.sin(t * Math.PI);
   ctx.fillStyle = ctx.strokeStyle = colors[i % colors.length] ?? tint;
   ctx.lineWidth = 2;
   ctx.beginPath();
   switch (effect) {
    case "leaf":
    case "petal":
     ctx.fillStyle = effect === "leaf" ? tint : "#ffa3be";
     ctx.ellipse(0, t * t * 140, size, size * .48, spread * 5 + t * (effect === "leaf" ? 3 : 8), 0, Math.PI * 2);
     ctx.fill();
     break;
    case "bubble":
     ctx.arc(0, -t * 46, size * (1 + t), 0, Math.PI * 2);
     ctx.stroke();
     break;
    case "star":
    case "duck":
     ctx.font = (effect === "duck" && i === 0 ? 44 : size * 2) + "px sans-serif";
     ctx.fillText(effect === "duck" && i === 0 ? "🐥" : "✦", 0, 0);
     break;
    case "wind":
    case "meteor":
    case "rainbow":
    case "bolt":
     ctx.scale(direction, 1);
     ctx.moveTo(0, 0);
     if (effect === "bolt") {
      ctx.lineTo(-19, 13); ctx.lineTo(-17, 3); ctx.lineTo(-38, 15);
     } else {
      ctx.lineWidth = effect === "rainbow" ? 5 : 2;
      ctx.quadraticCurveTo(-22, 3, -size * (effect === "wind" ? 5 : 10), 22);
     }
     ctx.stroke();
     if (effect === "meteor") {
      ctx.beginPath(); ctx.arc(0, 0, size * .62, 0, Math.PI * 2); ctx.fill();
     }
   }
   ctx.restore();
  });
  state.frame = requestAnimationFrame(draw);
 }
 state.frame = requestAnimationFrame(draw);
}
