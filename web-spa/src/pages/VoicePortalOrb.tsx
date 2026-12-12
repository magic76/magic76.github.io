/** Decorative, microphone-independent ambient energy field. CSS transforms animate
 * separate translucent membranes; the parent owns visibility and motion preferences. */
export function VoicePortalOrb(){
 return <svg className="vp-orb" viewBox="0 0 360 320" aria-hidden="true" focusable="false">
  <defs>
   <radialGradient id="vp-orb-halo"><stop className="vp-orb-primary" stopColor="#5367e0" stopOpacity=".42"/><stop className="vp-orb-secondary" offset=".65" stopColor="#6c58c9" stopOpacity=".18"/><stop offset="1" stopColor="#151832" stopOpacity="0"/></radialGradient>
   <radialGradient id="vp-orb-body" cx=".32" cy=".27" r=".85"><stop className="vp-orb-pearl" stopColor="#d4f8ff"/><stop className="vp-orb-primary" offset=".24" stopColor="#53f3fc"/><stop className="vp-orb-depth" offset=".55" stopColor="#27376e"/><stop className="vp-orb-secondary" offset=".83" stopColor="#7557c7"/><stop className="vp-orb-pearl" offset="1" stopColor="#f2c8ff"/></radialGradient>
   <linearGradient id="vp-orb-membrane" x1="0" y1="0" x2="1" y2="1"><stop className="vp-orb-pearl" stopColor="#a7fcff" stopOpacity=".85"/><stop className="vp-orb-primary" offset=".27" stopColor="#45dafa" stopOpacity=".5"/><stop className="vp-orb-depth" offset=".54" stopColor="#6476f3" stopOpacity=".13"/><stop className="vp-orb-secondary" offset=".82" stopColor="#ca79f8" stopOpacity=".52"/><stop className="vp-orb-pearl" offset="1" stopColor="#f2bcff" stopOpacity=".85"/></linearGradient>
   <linearGradient id="vp-orb-ring" x1="0" y1=".15" x2="1" y2=".85"><stop className="vp-orb-primary" stopColor="#5ce8ff"/><stop offset=".5" stopColor="#686bbb" stopOpacity=".22"/><stop className="vp-orb-secondary" offset="1" stopColor="#d99aff"/></linearGradient>
   <radialGradient id="vp-orb-shine"><stop stopColor="#d7fdff" stopOpacity=".8"/><stop offset=".4" stopColor="#6ae7fa" stopOpacity=".32"/><stop offset="1" stopColor="#6ae7fa" stopOpacity="0"/></radialGradient>
   <radialGradient id="vp-liquid-glow"><stop className="vp-orb-pearl" stopColor="#e6f6ff" stopOpacity=".78"/><stop className="vp-orb-secondary" offset=".4" stopColor="#cf94ff" stopOpacity=".38"/><stop offset="1" stopColor="#d6f7ff" stopOpacity="0"/></radialGradient>
   <clipPath id="vp-orb-clip"><circle cx="180" cy="160" r="101"/></clipPath>
  </defs>
  <ellipse cx="180" cy="160" rx="178" ry="158" fill="url(#vp-orb-halo)"/>
  <g fill="none" stroke="url(#vp-orb-ring)">
   <circle cx="180" cy="160" r="139" strokeWidth="1.2" opacity=".36"/>
   <g className="vp-orb-track"><circle cx="180" cy="160" r="126" strokeWidth="1.4" opacity=".6"/><circle className="vp-orb-point" cx="180" cy="34" r="3" fill="#a8faff" stroke="none"/><circle cx="180" cy="286" r="2" fill="#e2a7ff" stroke="none"/></g>
   <ellipse cx="180" cy="160" rx="162" ry="53" transform="rotate(-13 180 160)" strokeWidth="1" opacity=".3"/>
  </g>
  <g className="vp-orb-breath">
   <circle cx="180" cy="160" r="101" fill="url(#vp-orb-body)" stroke="url(#vp-orb-ring)" strokeWidth="1.1" opacity=".9"/>
   <g clipPath="url(#vp-orb-clip)"><g className="vp-orb-liquid"><ellipse cx="142" cy="115" rx="91" ry="49" fill="url(#vp-liquid-glow)"/><ellipse cx="226" cy="207" rx="86" ry="58" fill="url(#vp-liquid-glow)"/></g></g>
   <g className="vp-orb-layer vp-orb-layer-a"><path d="M180 59C227 39 263 99 278 145S269 232 221 254 133 272 97 227 70 130 108 91 153 70 180 59Z" fill="url(#vp-orb-membrane)" stroke="url(#vp-orb-membrane)" strokeWidth="2"/></g>
   <g className="vp-orb-layer vp-orb-layer-b"><path d="M180 55C231 64 254 89 267 139S301 199 251 233 173 281 130 243 66 187 88 145 131 49 180 55Z" fill="url(#vp-orb-membrane)" stroke="url(#vp-orb-membrane)" strokeWidth="2"/></g>
   <g className="vp-orb-layer vp-orb-layer-c"><path d="M180 63C215 48 273 75 281 133S241 178 244 224 174 274 130 239 66 188 91 137 144 72 180 63Z" fill="url(#vp-orb-membrane)" stroke="url(#vp-orb-membrane)" strokeWidth="1.6"/></g>
   <ellipse className="vp-orb-highlight" cx="137" cy="110" rx="64" ry="48" fill="url(#vp-orb-shine)" transform="rotate(-35 137 110)"/>
  </g>
  <g className="vp-orb-orbit" fill="none" stroke="url(#vp-orb-ring)">
   <ellipse cx="180" cy="160" rx="164" ry="55" strokeWidth="1.6" opacity=".72"/>
   <circle className="vp-orb-point" cx="344" cy="160" r="3.2" fill="#e7c0ff" stroke="none"/><circle cx="16" cy="160" r="2.3" fill="#83eeff" stroke="none"/>
  </g>
 </svg>;
}
