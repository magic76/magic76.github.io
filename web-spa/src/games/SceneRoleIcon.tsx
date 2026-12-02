/** Compact, local vector portraits. No external asset or icon dependency. */
export function SceneRoleIcon({game,index}:{game:"crazy-court"|"nonsense";index:number}){
 const props={fill:"none",stroke:"currentColor",strokeWidth:1.7,strokeLinecap:"round" as const,strokeLinejoin:"round" as const};
 return <svg className="role-scene-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false" {...props}>
  {game==="crazy-court"?(index===0?<>
   <path d="m13.4 3.5 7.1 7.1-2.8 2.8-7.1-7.1zM7.9 9 15 16.1M9.5 10.6 3 17.1a1.5 1.5 0 0 0 2.1 2.1l6.5-6.5M11 20.5h10M13 18h6l1 2.5"/>
   <path d="m12 4.9-3.5 3.5 5.1 5.1 3.5-3.5"/>
  </>:index===1?<>
   <path d="M4 5h6l2 2h8a1.5 1.5 0 0 1 1.5 1.5V19a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 19V6.5A1.5 1.5 0 0 1 4 5z"/>
   <path d="M7 12h10M7 15.5h7M7 18h4"/>
  </>:<>
   <path d="M12 3v17M7 21h10M4 7h16M12 5l-6 2m6-2 6 2M3 14l3-7 3 7M15 14l3-7 3 7"/>
   <path d="M3 14h6a3 3 0 0 1-6 0Zm12 0h6a3 3 0 0 1-6 0Z"/>
  </>):index===0?<>
   <rect x="9" y="2.5" width="6" height="12" rx="3"/>
   <path d="M5.5 10.5V12a6.5 6.5 0 0 0 13 0v-1.5M12 18.5V22M8.5 22h7M11 6h2M11 9h2"/>
  </>:<>
   <rect x="3" y="6" width="12" height="12" rx="2"/>
   <path d="m15 10 6-3v10l-6-3M6 6l2-3h5M6.5 10h2"/>
   <circle cx="10" cy="13" r="2.2"/>
  </>}
 </svg>;
}
