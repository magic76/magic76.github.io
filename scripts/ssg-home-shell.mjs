/** Validate the actual public homepage, not the obsolete AppChrome or a loading shell.
 * The same contract is applied when rendering and immediately before publication.
 */
export function hasPublicHomeShell(html){
 if(typeof html!=="string")return false;
 return /<main\b[^>]*\bclass="voice-portal"/.test(html)&&
  /<header\b[^>]*\bclass="vp-header"/.test(html)&&
  /<h1\b[^>]*>[^<]+<\/h1>/.test(html)&&
  html.includes('class="vp-launch-rail"')&&
  /<a\b[^>]*\bdata-choice="free"/.test(html)&&
  (/<a\b[^>]*\bdata-choice="course"/.test(html)||/<button\b[^>]*\bdata-quick-practice=/.test(html))&&
  /<nav\b[^>]*\bclass="global-nav"/.test(html)&&
  /<nav\b[^>]*\bclass="crew-mobile-dock"[^>]*\bdata-surface="dark"/.test(html)&&
  /<section\b[^>]*\bclass="vp-home-resources"/.test(html)&&
  /<section\b[^>]*\bclass="crew-guide-hub"[^>]*>[\s\S]*?<a\b[^>]*\bhref="[^"]+"/.test(html);
}
