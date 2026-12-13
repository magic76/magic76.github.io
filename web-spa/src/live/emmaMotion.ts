// Half-second samples from the 15 s idle loop. Average the displacement of
// the source lip corners (573,609) and (744,585) in 384 px portrait space.
// The 1080 px renderer subtracts half a pixel when projecting each vertex.
const offsets: [number, number][] = [
  [-0.002, 0.089], [0.196, -0.258], [0.269, -0.509], [0.205, -0.573], [0.110, -0.475],
  [0.088, -0.317], [0.126, -0.078], [0.109, 0.272], [-0.050, 0.524], [-0.307, 0.557],
  [-0.501, 0.348], [-0.496, -0.025], [-0.303, -0.387], [-0.077, -0.590], [0.033, -0.580],
  [0.011, -0.381], [-0.014, -0.078], [0.087, 0.191], [0.305, 0.280], [0.492, 0.123],
  [0.495, -0.187], [0.300, -0.451], [0.046, -0.522], [-0.108, -0.398], [-0.119, -0.169],
  [-0.080, 0.085], [-0.104, 0.323], [-0.201, 0.497], [-0.268, 0.537], [-0.199, 0.392],
]

export function mouthOffset(seconds: number): [number, number] {
  const phase = ((seconds % 15) + 15) % 15 * 2
  const i = Math.floor(phase)
  const t = phase - i
  const [x, y] = offsets[i]
  const [nextX, nextY] = offsets[(i + 1) % offsets.length]
  return [x + (nextX - x) * t, y + (nextY - y) * t]
}
