/* =========================================================================
   Build single-file versions of the landing page for the portfolio site.

   Run:  node scripts/build-portfolio.js

   Outputs (in /portfolio):
   1. stellas-spreads-single.html
      One self-contained HTML file: CSS, JS and images (as WebP data URIs) are all inline,
      plus a floating "Back to homepage" button. Open it directly or upload it as a page.
   2. stellas-spreads-wordpress-embed.html
      Paste into a WordPress "Custom HTML" block. Same approach as the Pabili Po embed:
      the page is packed into a data attribute, loaded into a full-width iframe, and the
      back button floats above it.

   No dependencies: Node's fs/path only.
   ========================================================================= */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'portfolio');
const HOME_URL = 'https://gghub.sbs/';
const MAX_W = 1280; // largest image width kept for the single-file build

const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
let html = read('index.html');
const css = read('css/styles.css');
const js = read('js/main.js');

/* ---- 1. Inline CSS + JS ---- */
const extraCss = `
/* Portfolio build: lift the Messenger button above the Back to homepage button */
.fab { bottom: 84px; }`;
html = html.replace('<link rel="stylesheet" href="css/styles.css">', () => `<style>\n${css}\n${extraCss}\n</style>`);
html = html.replace('<script src="js/main.js" defer></script>', () => `<script>\n${js}\n</script>`);

/* ---- 2. Drop file-path-only head links (preload, touch icon); inline the favicon ---- */
html = html.replace(/\s*<!-- Preload the LCP hero image -->\s*<link rel="preload"[^>]*>/, '');
html = html.replace(/\s*<link rel="apple-touch-icon"[^>]*>/, '');
const favicon = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(ROOT, 'favicon.svg')).toString('base64');
html = html.replace('href="favicon.svg"', `href="${favicon}"`);

/* ---- 3. Collapse each <picture> to one WebP <img> (keeps the picture's class) ---- */
html = html.replace(/<picture([^>]*)>([\s\S]*?)<\/picture>/g, (m, attrs, inner) => {
  const srcset = (inner.match(/<source[^>]*srcset="([^"]+)"/) || [])[1];
  let best = null;
  if (srcset) {
    const cands = srcset.split(',').map((s) => {
      const [url, w] = s.trim().split(/\s+/);
      return { url, w: w ? parseInt(w, 10) : 0 };
    });
    const ok = cands.filter((c) => !c.w || c.w <= MAX_W).sort((a, b) => b.w - a.w);
    best = (ok[0] || cands.sort((a, b) => a.w - b.w)[0]).url;
  }
  let img = inner.match(/<img[\s\S]*?>/)[0];
  if (best) img = img.replace(/src="[^"]+"/, `src="${best}"`);
  return `<picture${attrs}>${img}</picture>`;
});

/* ---- 4. Collect local images and build data URIs ---- */
const assets = {};
const mime = { '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
for (const [, p] of html.matchAll(/(?:src|href)="(images\/[^"]+)"/g)) {
  if (assets[p]) continue;
  const file = path.join(ROOT, p);
  assets[p] = `data:${mime[path.extname(p)]};base64,` + fs.readFileSync(file).toString('base64');
}

/* ---- 5. Floating "Back to homepage" button (same pattern as the Pabili Po page) ---- */
const homeButton = `<style>.ss-home{position:fixed;right:max(20px,env(safe-area-inset-right));bottom:max(20px,env(safe-area-inset-bottom));z-index:2147483000;display:inline-flex;align-items:center;gap:10px;padding:12px 20px 12px 14px;border-radius:999px;background:rgba(70,26,30,.94);color:#fff6e8!important;font:600 15px/1.2 "Poppins",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;text-decoration:none!important;box-shadow:0 10px 30px rgba(70,26,30,.35),0 0 0 1px rgba(255,246,232,.16);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);transition:transform .2s ease,background .2s ease,color .2s ease}.ss-home:hover{background:#e39a2d;color:#2a1215!important;transform:translateY(-2px)}.ss-home:focus-visible{outline:3px solid #e39a2d;outline-offset:3px}.ss-home svg{width:20px;height:20px;flex:none}@media (max-width:600px){.ss-home{padding:11px 16px 11px 12px;font-size:14px}}@media (prefers-reduced-motion:reduce){.ss-home{transition:none}.ss-home:hover{transform:none}}</style><a class="ss-home" href="${HOME_URL}" target="_top" aria-label="Back to the gghub.sbs homepage"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg><span>Back to homepage</span></a>`;

fs.mkdirSync(OUT, { recursive: true });

/* ---- Output 1: standalone single file ---- */
let single = html;
for (const [p, uri] of Object.entries(assets)) single = single.split(`"${p}"`).join(`"${uri}"`);
single = single.replace('</body>', `  <!-- Portfolio: floating back button -->\n  ${homeButton}\n</body>`);
fs.writeFileSync(path.join(OUT, 'stellas-spreads-single.html'), single);

/* ---- Output 2: WordPress Custom HTML embed (iframe + packed payload) ---- */
const payload = Buffer.from(JSON.stringify({ h: html, a: assets }), 'utf8').toString('base64');
const embed =
  `<div class="ss-embed" style="position:relative;width:100%;padding:0;line-height:0;">` +
  `<iframe id="ss-embed-frame" title="Stella's Spreads landing page" style="display:block;width:100%;height:100vh;height:100dvh;border:0;margin:0;background:#fff6e8;"></iframe>` +
  `<span id="ss-embed-data" hidden data-p="${payload}"></span></div>` +
  `<script>(function(){var f=document.getElementById("ss-embed-frame");if(!f)return;var b=atob(document.getElementById("ss-embed-data").getAttribute("data-p"));var u=new Uint8Array(b.length);for(var i=0;i!==b.length;i++){u[i]=b.charCodeAt(i);}var d=JSON.parse(new TextDecoder("utf-8").decode(u));var h=d.h;Object.keys(d.a).forEach(function(k){h=h.split('"'+k+'"').join('"'+d.a[k]+'"');});f.src=URL.createObjectURL(new Blob([h],{type:"text/html"}));var w=f.parentNode;function fit(){w.style.width="auto";w.style.marginLeft="0";w.style.marginRight="0";var l=w.getBoundingClientRect().left;w.style.width=document.documentElement.clientWidth+"px";w.style.maxWidth="none";w.style.marginLeft=(-l)+"px";}fit();window.addEventListener("resize",fit);window.addEventListener("load",fit);})();</script>` +
  homeButton;
fs.writeFileSync(path.join(OUT, 'stellas-spreads-wordpress-embed.html'), embed);

const kb = (f) => Math.round(fs.statSync(path.join(OUT, f)).size / 1024) + ' KB';
console.log(`images inlined: ${Object.keys(assets).length}`);
console.log('portfolio/stellas-spreads-single.html          ' + kb('stellas-spreads-single.html'));
console.log('portfolio/stellas-spreads-wordpress-embed.html ' + kb('stellas-spreads-wordpress-embed.html'));
