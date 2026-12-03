import { CanvasScenery } from './FriendCanvasScenery';

const ink = '#42465B';
const cream = '#FFF3DF';
const glass = '#DCECF2';

export function FriendCanvasIllustration({ kind, color }: { kind: string; color: string }) {
  switch (kind) {
    case 'dog': return <>
      <path d="M-17 12Q-31 11 -27 -3" fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" />
      <ellipse cx="-6" cy="12" rx="17" ry="12" fill={color} />
      <circle cx="11" cy="-5" r="16" fill={color} />
      <path d="M4 -18Q-12 -23 -7 2Q-3 8 4 0M20 -18Q34 -20 27 3Q21 6 20 -4" fill="#765464" />
      <ellipse cx="14" cy="3" rx="9" ry="6" fill={cream} />
      <path d="M8 -7h.1m10 0h.1m-6 7h3" stroke={ink} strokeLinecap="round" strokeWidth="2.6" />
    </>;
    case 'bird': return <>
      <path d="M-8 12l-16 -1 9 -12Z" fill={ink} />
      <ellipse cx="-2" cy="4" rx="20" ry="13" fill={color} />
      <circle cx="12" cy="-9" r="12" fill={color} />
      <path d="M23 -10l8 4 -8 4Z" fill="#E2AD54" />
      <path d="M-11 0q14 -4 14 8Q-9 15 -11 0Z" fill={cream} opacity=".6" />
      <path d="M17 -11h.1M-1 17v7m8 -7v7" stroke={ink} strokeWidth="2" strokeLinecap="round" />
    </>;
    case 'fish': return <>
      <path d="M-17 0l-12 -13v26Z" fill={color} />
      <path d="M-5 -9L3 -22l9 15" fill={color} />
      <path d="M-20 0Q0 -24 27 0Q0 24 -20 0Z" fill={color} />
      <path d="M7 -7q-5 7 0 14M-4 -5q-5 5 0 10" fill="none" stroke={cream} strokeWidth="2" />
      <circle cx="16" cy="-3" r="2" fill={ink} />
    </>;
    case 'rabbit': return <>
      <ellipse cx="-9" cy="-14" rx="6" ry="15" transform="rotate(-13 -9 -14)" fill={color} />
      <ellipse cx="9" cy="-14" rx="6" ry="15" transform="rotate(13 9 -14)" fill={color} />
      <path d="M-11 -24l3 11m19 -11 -3 11" stroke="#E8A4B3" strokeWidth="3" strokeLinecap="round" />
      <ellipse cy="10" rx="20" ry="16" fill={color} />
      <ellipse cy="16" rx="10" ry="7" fill={cream} />
      <path d="M-7 8h.1m14 0h.1m-9 5h4" stroke={ink} strokeWidth="2.5" strokeLinecap="round" />
    </>;
    case 'laptop': return <>
      <rect x="-24" y="-22" width="48" height="35" rx="4" fill={color} />
      <rect x="-20" y="-18" width="40" height="26" rx="2" fill={glass} />
      <path d="M-24 13h48l6 7q0 4 -5 4h-50q-5 0 -5 -4Z" fill={ink} />
      <path d="M-9 17H9" stroke={glass} strokeWidth="2" strokeLinecap="round" />
    </>;
    case 'monitor': return <>
      <path d="M0 14v12m-13 0h26" stroke={ink} strokeWidth="4" strokeLinecap="round" />
      <rect x="-28" y="-23" width="56" height="38" rx="5" fill={color} />
      <rect x="-24" y="-19" width="48" height="28" rx="3" fill={glass} />
      <path d="M-19 4l14 -14m-5 14L1 -7" stroke="#F9FDFE" strokeWidth="2.4" strokeLinecap="round" />
    </>;
    case 'papers': return <>
      <rect x="-16" y="-23" width="34" height="46" rx="3" fill={color} transform="rotate(-18)" />
      <path d="M-13 -25h21l12 12v37h-33Z" fill={cream} stroke={color} strokeWidth="2" />
      <path d="M8 -25v12h12M-6 -8h18M-6 0h18M-6 8h14M-6 16h8" fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
    </>;
    case 'clock': return <>
      <circle r="26" fill={color} />
      <circle r="21" fill={cream} />
      <path d="M0 -16v2m0 28v2m16 -16h-2m-28 0h-2M0 -11V1l8 5" stroke={ink} strokeWidth="2.2" fill="none" strokeLinecap="round" />
    </>;
    case 'chair': return <>
      <rect x="-16" y="-27" width="32" height="25" rx="6" fill={color} />
      <path d="M-12 -2v26m24 -26v26M-12 15h24" fill="none" stroke={ink} strokeWidth="4" strokeLinecap="round" />
      <rect x="-19" y="5" width="38" height="7" rx="3" fill={color} />
    </>;
    case 'keyboard': return <>
      <rect x="-28" y="-14" width="56" height="28" rx="5" fill={color} />
      <path d="M-21 -8H21m-42 7H21m-42 7h9m4 0H8m4 0h9" stroke={cream} strokeWidth="4" strokeDasharray="4 2" />
      <path d="M-7 6H7" stroke={cream} strokeWidth="4" />
    </>;
    case 'lamp': return <>
      <path d="M-19 22h34M-9 22L4 -3L-5 -17" fill="none" stroke={ink} strokeWidth="4" strokeLinecap="round" />
      <path d="M-21 -9q-2 -11 7 -17q10 -6 18 3L6 -19Z" fill={color} />
      <path d="M-17 -8L-7 -12L-4 -7Z" fill="#F6D589" />
    </>;
    case 'sandwich': return <>
      <path d="M-28 12L-1 -19l29 31v7h-56Z" fill={color} />
      <path d="M-28 12L-1 -19l29 31Z" fill="#F2CB92" />
      <path d="M-25 14h48" stroke="#64A58E" strokeWidth="3" strokeDasharray="6 2" />
      <path d="M-19 8 -1 -13l18 21Z" fill={cream} />
    </>;
    case 'cake': return <>
      <path d="M-23 -8h46v27h-46Z" fill={color} />
      <path d="M-23 1h46m-46 9h46" stroke={cream} strokeWidth="3" />
      <ellipse cy="-8" rx="23" ry="6" fill="#F2B8C1" />
      <path d="M0 -10v-11" stroke={ink} strokeWidth="3" strokeLinecap="round" />
      <path d="M0 -30q7 7 0 9q-7 -2 0 -9Z" fill="#E2AD54" />
      <path d="M-27 20h54" stroke={ink} strokeWidth="2" strokeLinecap="round" />
    </>;
    case 'pizza': return <>
      <path d="M-26 -19Q0 -31 26 -19L0 27Z" fill="#D58B55" />
      <path d="M-22 -14Q0 -23 22 -14L0 22Z" fill="#F6D589" />
      <g fill={color}><circle cx="-10" cy="-8" r="4" /><circle cx="8" cy="-7" r="4" /><circle cy="6" r="4" /></g>
      <path d="M-23 -20Q0 -30 23 -20" fill="none" stroke="#B46C48" strokeWidth="2" />
    </>;
    case 'bowl': return <>
      <path d="M-26 -1h52Q22 23 0 23Q-22 23 -26 -1Z" fill={color} />
      <ellipse cy="-1" rx="26" ry="7" fill="#D19B69" />
      <path d="M-18 0Q-9 -9 0 -3Q8 3 16 -5M-11 2Q-2 -3 8 1M-8 -12q-5 -5 0 -10m11 10q-5 -5 0 -10" fill="none" stroke={cream} strokeWidth="2.5" strokeLinecap="round" />
      <path d="M11 -3l12 -21m-5 23 12 -21" stroke={ink} strokeWidth="2" strokeLinecap="round" />
    </>;
    case 'bed': return <>
      <path d="M-26 -18v41m52 -18v18" stroke={ink} strokeWidth="4" strokeLinecap="round" />
      <rect x="-25" y="-8" width="50" height="22" rx="5" fill={color} />
      <rect x="-22" y="-12" width="20" height="13" rx="5" fill={cream} />
      <path d="M1 1v13" stroke={cream} strokeWidth="2" opacity=".75" />
    </>;
    case 'sofa': return <>
      <path d="M-19 15v7m38 -7v7" stroke={ink} strokeWidth="4" strokeLinecap="round" />
      <rect x="-23" y="-18" width="46" height="30" rx="8" fill={color} />
      <path d="M0 -15v14m-15 3h30" stroke={cream} strokeWidth="2" opacity=".55" />
      <path d="M-18 6H18V-1Q18 -8 23 -8Q29 -8 29 -1V13Q29 18 24 18H-24Q-29 18 -29 13V-1Q-29 -8 -23 -8Q-18 -8 -18 -1Z" fill={color} stroke={ink} strokeWidth="1.5" />
    </>;
    case 'tv': return <>
      <path d="M-8 -16l-7 -10m20 10 9 -10M-17 15l-4 6m38 -6 4 6" stroke={ink} strokeWidth="3" strokeLinecap="round" />
      <rect x="-27" y="-17" width="54" height="34" rx="7" fill={color} />
      <rect x="-22" y="-12" width="35" height="24" rx="5" fill={glass} />
      <path d="M19 -7h.1m0 7h.1m0 7h.1" stroke={cream} strokeWidth="3" strokeLinecap="round" />
    </>;
    case 'plant': return <>
      <path d="M0 7v-26" stroke="#476F61" strokeWidth="3" />
      <path d="M0 -11Q-22 -9 -22 -25Q-4 -28 0 -11ZM0 -4Q4 -25 19 -22Q22 -8 0 -4Z" fill="#64A58E" />
      <path d="M-15 3h30l-5 23h-20Z" fill={color} />
      <path d="M-15 4h30" stroke={ink} strokeWidth="3" strokeLinecap="round" />
    </>;
    default: return <CanvasScenery kind={kind} color={color} />;
  }
}
