/** Validate the actual public homepage, not the obsolete AppChrome or a loading shell.
 * The same contract is applied when rendering and immediately before publication.
 */
export function hasPublicHomeShell(html){
 if(typeof html!=="string")return false;
 return /<main\b[^>]*\bclass="voice-portal"/.test(html)&&
  /<header\b[^>]*\bclass="vp-header"/.test(html)&&
  /<h1\b[^>]*>[^<]+<\/h1>/.test(html)&&
  /<button\b[^>]*\bclass="vp-home-orb"[^>]*>/.test(html)&&
  /<nav\b[^>]*\bclass="vp-home-links"[^>]*>[\s\S]*?<a\b[^>]*\bhref="(?:\/(?:en|es|fr|de|ja|ko|pt-BR|id|th|vi|zh-CN))?\/teacher\/live\?intent=continue"[^>]*>[\s\S]*?<a\b[^>]*\bhref="(?:\/(?:en|es|fr|de|ja|ko|pt-BR|id|th|vi|zh-CN))?\/chat"[^>]*>/.test(html)&&
  !/data-choice="course"|class="vp-camera-companion"/.test(html)&&
  !/class="vp-launch-rail"|class="home-note-entry"/.test(html)&&
  /<nav\b[^>]*\bclass="global-nav"/.test(html)&&
  /<nav\b[^>]*\bclass="crew-mobile-dock"[^>]*\bdata-surface="light"/.test(html)&&
  /<section\b[^>]*\bclass="vp-home-resources"/.test(html)&&
  /<section\b[^>]*\bclass="crew-guide-hub"[^>]*>[\s\S]*?<a\b[^>]*\bhref="[^"]+"/.test(html);
}
