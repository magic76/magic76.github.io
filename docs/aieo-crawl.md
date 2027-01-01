# Koolo AI search discovery
Canonical: https://koolo.app. Keep existing sitemap, reciprocal zh-Hant/en hreflang, public HTML and private/preview noindex unchanged.
 
## Build-time readability
- The existing React SSG renderer resolves and rerenders nested learning suspense boundaries so lesson and theater content is present inline without script-driven segment replacement.
- Public home/learn/teacher base-locale pages include a no-JavaScript reading alternative, and published interactive lesson landings have a text answer and examples; the interactive quiz remains unchanged. Only real lesson slugs enter the sitemap. Private routes and unpublished languages retain noindex.
- `npm run build:cloudflare` then `npm run test:cloudflare` validates generated HTML, not source templates alone.

## Crawler verification
- Run `node --test tests/aieo-crawl.test.mjs` and `node scripts/check-live-aieo.mjs` after deployment. The latter checks synthetic UA HTTP responses, not verified crawler identities or robots rule evaluation.
- Check the actual production robots.txt for each search agent; the current repository wildcard Allow policy already permits them. Check Cloudflare managed robots, AI Crawl Control, bot/security events and WAF for genuine Googlebot, bingbot, OAI-SearchBot and PerplexityBot access. Never bypass WAF on User-Agent alone; use verified identities/published IP guidance, limited to public GETs. Keep API/admin/auth protections.
- OAI-SearchBot is search; GPTBot is a separate training decision. Do not silently change training policy. No AI-specific schema required. The build emits a curated llms.txt from real canonical sitemap entries as an optional reading index, not a claimed ranking control.
- Use Google Search Console URL Inspection and Bing Webmaster Tools for real indexing. Keep evidence and date; a 200 probe is not proof of inclusion.
- Existing brand identity is Koolo / 酷囉 at koolo.app; Zoe is the AI friend, not a separate company. Cite current product policy in copy; avoid claims of unlimited free use or mandatory BYOK.

Official references:
- https://developers.google.com/search/docs/fundamentals/ai-optimization-guide
- https://developers.openai.com/api/docs/bots
- https://help.openai.com/en/articles/9237897-searching-the-web-with-chatgpt
