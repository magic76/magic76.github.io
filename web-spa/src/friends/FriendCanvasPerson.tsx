import type { CanvasNode } from './friendCanvasProtocol.mjs';

const skin = '#F0C29A';
const hair = '#514350';
const faces: Record<string, { eyes: string; mouth: string }> = {
  neutral: { eyes: 'M-5 -14h1m8 0h1', mouth: 'M-3 -8q3 2 6 0' },
  happy: { eyes: 'M-6 -14q1.5 -3 3 0m6 0q1.5 -3 3 0', mouth: 'M-4 -9q4 8 8 0Z' },
  sad: { eyes: 'M-6 -13l3 -2m6 0l3 2', mouth: 'M-3 -7q3 -4 6 0' },
  angry: { eyes: 'M-6 -15l4 2m4 0l4 -2', mouth: 'M-3 -7q3 -3 6 0' },
  shocked: { eyes: 'M-5 -15v2m10 -2v2', mouth: 'M0 -10a2 3 0 1 0 0 6a2 3 0 1 0 0 -6Z' },
  worried: { eyes: 'M-6 -14l3 -1m6 0l3 1', mouth: 'M-3 -7q2 -3 4 -1l2 1' },
  deadpan: { eyes: 'M-6 -14h3m6 0h3', mouth: 'M-3 -7h6' },
  sleepy: { eyes: 'M-6 -14q1.5 2 3 0m6 0q1.5 2 3 0', mouth: 'M-1 -7h2' },
};
const limbs: Record<string, { arms: string; legs: string }> = {
  stand: { arms: 'M-8 1L-18 13M8 1L18 13', legs: 'M-6 13l-3 13m15 -13 3 13' },
  sit: { arms: 'M-8 1l-4 9 8 3m12 -12 4 9 8 3', legs: 'M-5 13l-5 5 11 1m4 -6 12 3v10' },
  reach: { arms: 'M-8 1L-16 14M8 1L17 -5L24 -13', legs: 'M-6 13l-3 13m15 -13 3 13' },
  jump: { arms: 'M-8 1l-10 -6 -5 -10m31 16 10 -6 5 -10', legs: 'M-6 13l-10 7 4 6m18 -13 10 7 -4 6' },
  shrug: { arms: 'M-8 1l-10 5 -7 -7m33 2 10 5 7 -7', legs: 'M-6 13l-3 13m15 -13 3 13' },
};
const hairstyles: Record<string, string> = {
  short: 'M-11 -16Q-12 -30 0 -27Q13 -26 11 -14L5 -20L-5 -18Z',
  bob: 'M-13 -7Q-17 -31 1 -28Q15 -29 14 -7L8 -8L8 -20L-5 -18L-9 -13L-8 -7Z',
  curly: 'M-12 -13Q-18 -18 -12 -22Q-14 -28 -7 -27Q-2 -33 3 -28Q11 -32 13 -24Q19 -20 12 -14L8 -20L3 -18L-4 -20L-9 -16Z',
  ponytail: 'M-12 -14Q-15 -30 1 -28Q14 -28 12 -15Q16 -22 22 -18Q28 -12 21 -5L18 -13L11 -13L5 -22L-6 -19Z',
};

export function FriendCanvasPerson({ node, color }: { node: CanvasNode; color: string }) {
  const face = faces[node.expression ?? 'neutral'] ?? faces.neutral;
  const pose = limbs[node.pose ?? 'stand'] ?? limbs.stand;
  const hairstyle = hairstyles[node.hair ?? 'short'];
  const outfit = node.outfit ?? 'casual';

  return <>
    <path d={pose.legs} stroke={hair} strokeWidth="4.5" fill="none" strokeLinecap="round" />
    <path d={pose.arms} stroke={color} strokeWidth="5.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    <path d={outfit === 'dress' ? 'M-8 -3H8L17 18H-17Z' : 'M-8 -3H8L12 15Q0 18 -12 15Z'} fill={color} />
    {outfit === 'hoodie' && <path d="M-7 -2q7 9 14 0M-3 3v5m6 -5v5m-7 4h8" fill="none" stroke="#F8E8E2" strokeWidth="1.2" />}
    {outfit === 'suit' && <>
      <path d="M-5 -3h10L0 10Z" fill="#FFF3DD" />
      <path d="M0 -1l2 2 -2 6 -2 -6Z" fill={hair} />
    </>}
    <circle cy="-15" r="11" fill={skin} />
    {hairstyle && <path d={hairstyle} fill={hair} />}
    <path d={face.eyes} fill="none" stroke={hair} strokeWidth="1.7" strokeLinecap="round" />
    <path d={face.mouth} fill="none" stroke={hair} strokeWidth="1.3" strokeLinecap="round" />
  </>;
}
