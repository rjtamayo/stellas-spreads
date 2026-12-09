# Stella's Spreads: landing page

Static site with no build step. Open `index.html` or upload the whole folder to any static host.

```
index.html        page markup (8 sections, SEO + Open Graph + JSON-LD)
css/styles.css    styles: mobile-first, breakpoints 768 / 1024 (+ fluid type up to 1440)
js/main.js        motion and interactions: pure JS, no libraries
images/           WebP (320/640 or 768/1280/1920) + PNG/JPG fallbacks
favicon.svg       placeholder favicon
```

## Replace before launch (search for `[` or `TODO`)

- [ ] `[YOUR-DOMAIN]`: canonical, og:url, og:image and JSON-LD in `<head>`
- [ ] Story: `[YEAR]`, `[CITY / PROVINCE]`, founder sentence, `[X]+ resellers`
- [ ] Why section: `[FDA LTO / CPR No.]` (or remove the span if not applicable)
- [ ] Gift box `[PRICE]`
- [ ] Testimonials: 3 real quotes, names and cities (get permission first)
- [ ] Contact: `[PHONE NUMBER]` + `tel:` link, `[EMAIL ADDRESS]` + `mailto:` link, `[BUSINESS ADDRESS]`
- [ ] Confirm the Messenger link `https://m.me/stellasspread` opens your page chat (used in 4 places: contact button, form, footer, floating button; plus `MESSENGER_URL` in `js/main.js`)
- [ ] `favicon.svg`: swap for the final brand mark
- [ ] Prices: SRP is hard-coded from the October 2026 price list. Update the product tables and the JSON-LD `lowPrice` / `highPrice` when prices change.
- [ ] Seasonal: hero and jar images use the holiday labels. After the season, swap `jar-*-holiday-*` for regular-label shots.

## Deployment

1. Upload the folder to Netlify (drag and drop), Vercel, Cloudflare Pages, GitHub Pages or any cPanel host.
2. Point your domain at it and enable HTTPS.
3. Set long cache headers for `/images`, `/css` and `/js`, e.g. `Cache-Control: public, max-age=31536000`. Rename the files when they change.
4. Optional speed boost: self-host the fonts. Download Fraunces + Poppins as WOFF2 from Google Fonts, put them in `/fonts`, and replace the Google Fonts `<link>` with `@font-face` rules.
5. Run Lighthouse (Chrome DevTools → Lighthouse) on the live URL.
