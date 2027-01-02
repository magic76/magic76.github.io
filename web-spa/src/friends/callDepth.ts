// Pointer position -> depth-layer offsets for the immersive call stage.
// nx/ny are -1..1 from screen centre; foreground moves with the pointer,
// the blurred backdrop moves against it (see callDepth.css). Tilt stays
// under 3 degrees so the portrait never feels like a toy card.
export function depthVars(nx: number, ny: number) {
  const clamp = (v: number) => Math.max(-1, Math.min(1, Number.isNaN(v) ? 0 : v));
  const x = clamp(nx), y = clamp(ny);
  return {
    "--depth-x": `${(x * 7).toFixed(2)}px`,
    "--depth-y": `${(y * 5).toFixed(2)}px`,
    "--depth-rx": `${(-y * 2.2).toFixed(2)}deg`,
    "--depth-ry": `${(x * 2.6).toFixed(2)}deg`,
  } as const;
}
