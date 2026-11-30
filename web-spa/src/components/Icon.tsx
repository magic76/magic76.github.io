import type { ReactNode } from "react";

export type IconName = "home"|"teacher"|"story"|"fortune"|"play"|"settings"|"chat"|"book"|"cards"|"scene"|"mic"|"sparkles"|"plus"|"history"|"image"|"eye"|"eye-off"|"nav-home"|"graduation"|"chat-heart"|"profile"|"grid"|"gamepad"|"brain"|"volume"|"chart"|"mail"|"bulb"|"number"|"disc"|"bomb"|"messages-square"|"audio-lines"|"book-open";

const paths:Record<IconName,ReactNode>={
 "nav-home":<><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M9 21v-8h6v8"/></>,
 graduation:<><path d="m2 10 10-5 10 5-10 5zM6 12v5c3 3 9 3 12 0v-5M22 10v7"/></>,
 "chat-heart":<><path d="M21 11a8 8 0 0 1-8 8H9l-6 2 2-6a8 8 0 1 1 16-4Z"/><path d="M8 10c0-3 4-3 4-1 0-2 4-2 4 1 0 2-4 4-4 4s-4-2-4-4Z"/></>,
 profile:<><circle cx="12" cy="12" r="9"/><circle cx="12" cy="9" r="3"/><path d="M6 18c1-3 3-4 6-4s5 1 6 4"/></>,
 grid:<><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
 gamepad:<><path d="M7 8h10c3 0 4 3 4.5 7l.3 2c.3 2-2 3-3.5 1.5L15 15H9l-3.3 3.5C4.2 20 1.9 19 2.2 17l.3-2C3 11 4 8 7 8Z"/><path d="M7 10v4m-2-2h4M16 11h.01M19 13h.01"/></>,
 brain:<><path d="M12 5a4 4 0 0 0-7 3 4 4 0 0 0-1 7 4 4 0 0 0 8 3m0-13a4 4 0 0 1 7 3 4 4 0 0 1 1 7 4 4 0 0 1-8 3V5M7 10l2 2m8-2-2 2"/></>,
 volume:<><path d="M3 9h4l5-4v14l-5-4H3zM16 9a5 5 0 0 1 0 6m3-9a9 9 0 0 1 0 12"/></>,
 chart:<><path d="M4 3v17h17M9 16v-5m5 5V7m5 9V4"/></>,
 mail:<><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m4 7 8 6 8-6"/></>,
 bulb:<><path d="M9 18h6m-5 3h4M8 15a7 7 0 1 1 8 0l-1 3H9z"/></>,
 number:<><path d="m10 3-4 18M18 3l-4 18M4 9h16M3 15h16"/></>,
 disc:<><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/></>,
 bomb:<><circle cx="10" cy="14" r="7"/><path d="m15 9 3-3m0 0 3 1m-3-1 1-3"/></>,
 home:<><path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V21h13V9.5"/><path d="M9.5 21v-6h5v6"/></>,
 teacher:<><circle cx="12" cy="8" r="3.5"/><path d="M5 21c.6-4 3-6 7-6s6.4 2 7 6"/><path d="M18 5.5 20.5 3"/></>,
 story:<><path d="M4 5.5c2.8-1 5.5-.7 8 1v13c-2.5-1.7-5.2-2-8-1z"/><path d="M20 5.5c-2.8-1-5.5-.7-8 1v13c2.5-1.7 5.2-2 8-1z"/></>,
 play:<><rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/><path d="M9.2 4v16M14.8 4v16M4 9.2h16M4 14.8h16M5.3 5.3l2.2 2.2m0-2.2-2.2 2.2"/><circle cx="17.7" cy="17.7" r="1.3"/></>,
 fortune:<><circle cx="12" cy="12" r="8"/><path d="M12 4v16M4 12h16M6.5 6.5l11 11M17.5 6.5l-11 11"/></>,
 settings:<><circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1l2-1.5-2-3.5-2.5 1a8 8 0 0 0-1.8-1L14.2 3h-4.4L9.4 6a8 8 0 0 0-1.8 1l-2.5-1-2 3.5L5.1 11a7 7 0 0 0 0 2l-2 1.5 2 3.5 2.5-1a8 8 0 0 0 1.8 1l.4 3h4.4l.4-3a8 8 0 0 0 1.8-1l2.5 1 2-3.5-2-1.5c.1-.3.1-.7.1-1z"/></>,
 chat:<path d="M5 5h14v10H9l-4 4z"/>,
 book:<><path d="M5 4h9a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M8 8h6M8 12h6"/></>,
 cards:<><rect x="5" y="4" width="10" height="14" rx="2"/><path d="m9 8 2 2 2-2"/><path d="M15 7h2a2 2 0 0 1 2 2v10H9"/></>,
 scene:<><path d="M4 18V6h16v12z"/><path d="M4 9h16M9 9v9"/></>,
 "messages-square":<><path d="M14 9h4a3 3 0 0 1 3 3v7l-4-3h-5a3 3 0 0 1-3-3"/><path d="M3 5h10a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H7l-4 3z"/></>,
 "audio-lines":<path d="M3 10v4m4-7v10m5-14v18m5-14v10m4-7v4"/>,
 "book-open":<><path d="M12 7v14M12 7C9 4 6 4 3 5v14c3-1 6-1 9 2 3-3 6-3 9-2V5c-3-1-6-1-9 2Z"/></>,
 mic:<><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M9 21h6"/></>,
 sparkles:<><path d="m12 3 1.2 3.8L17 8l-3.8 1.2L12 13l-1.2-3.8L7 8l3.8-1.2z"/><path d="m18.5 14 .7 2.3 2.3.7-2.3.7-.7 2.3-.7-2.3-2.3-.7 2.3-.7z"/></>,
 plus:<path d="M12 5v14M5 12h14"/>,
 history:<><path d="M4 6v5h5"/><path d="M5.5 17A8 8 0 1 0 4 11"/><path d="M12 8v5l3 2"/></>,
 image:<><rect x="3.5" y="4" width="17" height="16" rx="2"/><circle cx="9" cy="9" r="1.5"/><path d="m5.5 17 4.5-4 3 2.5 2-2 3.5 3.5"/></>,
 eye:<><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="3"/></>,
 "eye-off":<><path d="M3 3l18 18M10.6 6.1A11.8 11.8 0 0 1 12 6c6.5 0 10 6 10 6a16 16 0 0 1-3 3.5M7.3 7.3C4 9 2 12 2 12s3.5 6 10 6a11 11 0 0 0 4.7-1M10.6 10.6a2 2 0 0 0 2.8 2.8"/></>
};
export function Icon({name}:{name:IconName}){return <svg viewBox="0 0 24 24" aria-hidden="true">{paths[name]}</svg>}
