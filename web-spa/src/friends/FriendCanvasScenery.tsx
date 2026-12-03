const ink = '#42465B';
const cream = '#FFF3DF';

export function CanvasScenery({ kind, color }: { kind: string; color: string }) {
  switch (kind) {
    case 'mountain': return <>
      <path d="M-30 23L-11 -16L1 4L13 -26L31 23Z" fill={color} />
      <path d="M-16 -6l5 -10 7 11 -7 -3ZM6 -11l7 -15 7 15 -7 -3Z" fill={cream} />
      <path d="M1 4l12 19H-7Z" fill={ink} opacity=".14" />
    </>;
    case 'sea': return <>
      <path d="M-30 -12Q-20 -22 -10 -12T10 -12T30 -12V22H-30Z" fill={color} />
      <path d="M-26 -3q8 -6 16 0t16 0t16 0M-25 10q8 -6 16 0t16 0t16 0" fill="none" stroke={cream} strokeWidth="2" strokeLinecap="round" />
    </>;
    case 'road': return <>
      <path d="M-8 -26h16l21 52h-58Z" fill={color} />
      <path d="M0 -21v43" stroke={cream} strokeWidth="3" strokeDasharray="5 6" />
      <path d="M-7 -24l-18 47m32 -47 18 47" fill="none" stroke={cream} strokeWidth="1.3" opacity=".7" />
    </>;
    case 'building': return <>
      <path d="M-25 -13h14v39h-14ZM13 -4h13v30H13Z" fill={ink} opacity=".55" />
      <rect x="-16" y="-27" width="33" height="53" rx="2" fill={color} />
      <path d="M-8 -19v34m8 -34v34m8 -34v34" stroke={cream} strokeWidth="4" strokeDasharray="5 4" />
      <rect x="-5" y="17" width="10" height="9" fill={ink} />
    </>;
    case 'window': return <>
      <rect x="-22" y="-26" width="44" height="49" rx="9" fill={color} />
      <rect x="-18" y="-22" width="36" height="41" rx="6" fill="#B6D8EB" />
      <path d="M-18 13L-6 1 6 9 18 1V19H-18Z" fill="#80AF99" />
      <path d="M0 -22v41m-18 -22h36M-25 23h50" stroke={color} strokeWidth="3" strokeLinecap="round" />
    </>;
    case 'rain': return <>
      <path d="M-24 -5Q-32 -17 -17 -18Q-13 -31 1 -25Q13 -29 20 -16Q32 -17 27 -5Z" fill={color} />
      <path d="M-19 1l-4 10m15 -10 -7 17m17 -17 -9 23M12 1L5 18M22 1l-4 10" fill="none" stroke="#8FC4E3" strokeWidth="3" strokeLinecap="round" />
    </>;
    case 'moon': return <>
      <path d="M12 -25A27 27 0 1 0 25 14Q0 19 -4 -4Q-6 -17 12 -25Z" fill={color} />
      <path d="M13 -12v10m-5 -5h10m6 6v7m-3.5 -3.5h7" stroke={cream} strokeWidth="1.8" strokeLinecap="round" />
    </>;
    case 'umbrella': return <>
      <path d="M0 -24v42q0 10 8 10q8 0 8 -7" fill="none" stroke={ink} strokeWidth="3" strokeLinecap="round" />
      <path d="M-29 0Q-25 -22 0 -22Q25 -22 29 0Q20 -8 10 0Q0 -8 -10 0Q-20 -8 -29 0Z" fill={color} />
      <path d="M0 -21Q-11 -14 -10 -1M0 -21Q11 -14 10 -1" fill="none" stroke={cream} strokeWidth="1.5" opacity=".7" />
    </>;
    case 'sweat': return <>
      <path d="M-7 -24Q-27 -2 -18 7Q-9 15 0 6Q7 -2 -7 -24ZM16 -2Q2 12 8 21Q15 29 23 23Q31 15 16 -2Z" fill={color} />
      <path d="M-12 -7l-4 6m28 13 -1 4" stroke={cream} strokeWidth="2.2" strokeLinecap="round" />
    </>;
    case 'anger': return <>
      <path d="M-22 -11q12 -3 10 -13M12 -24q-2 10 10 13m0 22q-12 3 -10 13m-24 0q2 -10 -10 -13" fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" />
      <path d="M-7 0H7M0 -7V7" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
    </>;
    case 'exclamation': return <>
      <path d="M-5 -24Q0 -28 5 -24L3 7Q0 12 -3 7Z" fill={color} />
      <circle cy="20" r="4.5" fill={color} />
      <path d="M-14 -13l-7 -6m35 6 7 -6" stroke={color} strokeWidth="2.5" strokeLinecap="round" />
    </>;
    case 'question': return <>
      <path d="M-11 -16Q-8 -27 3 -24Q16 -22 12 -10Q9 -5 2 -2Q0 0 0 7" fill="none" stroke={color} strokeWidth="6" strokeLinecap="round" />
      <circle cy="20" r="4" fill={color} />
    </>;
    case 'lightning': return <>
      <path d="M5 -29L-23 5H-4L-10 29L23 -7H5Z" fill={color} />
      <path d="M2 -21L-15 1H-6" stroke={cream} strokeWidth="2" opacity=".7" fill="none" strokeLinecap="round" />
    </>;
    case 'smoke': return <>
      <path d="M-27 19Q-24 5 -9 9Q-15 0 -5 -6Q1 -10 8 -6Q6 -12 11 -16Q27 -24 29 -9Q27 -2 19 0Q22 9 9 13Q3 23 -10 20Q-16 28 -27 19Z" fill={color} opacity=".72" />
      <circle cx="23" cy="-23" r="4" fill={color} opacity=".55" />
      <path d="M-18 15q7 -3 11 0M0 1q5 -3 9 0" fill="none" stroke={cream} strokeWidth="1.4" opacity=".6" />
    </>;
    case 'sparkles': return <g fill={color}>
      <path d="M-6 -27L-2 -9L16 -5L-2 -1L-6 17L-10 -1L-28 -5L-10 -9Z" />
      <path d="M18 1l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3Z" />
      <circle cx="-15" cy="22" r="3" />
    </g>;
    case 'explosion': return <>
      <path d="M-29 -2l13 -5 -5 -15 15 6 8 -13 5 16 15 -6 -4 13 11 7 -13 7 5 13 -15 -5 -8 12 -6 -13 -15 6 5 -14Z" fill={color} />
      <path d="M-15 -2l10 -3 -1 -9 8 7 9 -5 -3 10 8 5 -10 2 -1 9 -6 -7 -9 3 3 -8Z" fill={cream} />
    </>;
    case 'check': return <>
      <circle r="24" fill={color} />
      <path d="M-12 0l8 8 16 -16" fill="none" stroke={cream} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </>;
    case 'cross': return <>
      <circle r="24" fill={color} />
      <path d="M-9 -9L9 9M9 -9L-9 9" stroke={cream} strokeWidth="5" strokeLinecap="round" />
    </>;
    default: return null;
  }
}
