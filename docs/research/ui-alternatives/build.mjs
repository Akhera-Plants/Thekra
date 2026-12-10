// Assembles the review page from kit/ and screens/*.html into dist/index.html, and converts the current-state
// screenshots (PNG, kept outside the repo) into compressed JPEGs under dist/shots/.
//   node build.mjs                 → full page
//   node build.mjs --only s05      → one screen (for checking a fragment while writing it)
//   SHOTS_DIR=/path node build.mjs → where the raw PNG screenshots live
import { readFileSync, writeFileSync, readdirSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const SHOTS_DIR = process.env.SHOTS_DIR;
const OUT = join(ROOT, 'dist');
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
const ALT_LETTER = { a: 'أ', b: 'ب', c: 'ج' };

const read = (p) => readFileSync(join(ROOT, p), 'utf8');
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** data-shots="web/home-d|ويب ١٤٤٠;app/home-m|التطبيق" → a strip of thumbnails; each id is a PNG path under SHOTS_DIR. */
function shotStrip(spec, title) {
  if (!spec) return '';
  const items = spec.split(';').map((x) => x.trim()).filter(Boolean).map((x) => x.split('|'));
  const figs = items.map(([id, label]) => {
    const thumb = convert(id, false);
    const full = convert(id, true);
    if (!thumb) return `<figure class="shot"><figcaption>${esc(label)}: لم تُلتقط صورة</figcaption></figure>`;
    return `<figure class="shot"><button type="button" data-full="${full}"><img src="${thumb}" alt="${esc(title + ' — ' + label)}" loading="lazy"></button><figcaption>${esc(label)}</figcaption></figure>`;
  });
  return `<div class="shots" role="list" aria-label="الصور الحالية">${figs.join('')}</div>`;
}

function convert(id, full) {
  const name = `${id.replace(/\//g, '_')}${full ? '-full' : ''}.jpg`;
  if (existsSync(join(OUT, 'shots', name))) return `shots/${name}`;
  if (!SHOTS_DIR) return null;
  const src = join(SHOTS_DIR, `${id}${full ? '-full' : ''}.png`);
  const fallback = join(SHOTS_DIR, `${id}.png`);
  const from = existsSync(src) ? src : existsSync(fallback) ? fallback : null;
  if (!from) return null;
  const dest = join(OUT, 'shots', name);
  if (!existsSync(dest)) {
    mkdirSync(join(OUT, 'shots'), { recursive: true });
    const tmp = dest + '.png';
    execFileSync('sips', ['-s', 'format', 'png', from, '--out', tmp], { stdio: 'ignore' });
    // App captures come from the Expo development build, whose dev-only warning toast covers the bottom bar: cut it.
    if (id.startsWith('app/') && !full) {
      const h0 = Number(execFileSync('sips', ['-g', 'pixelHeight', tmp]).toString().match(/pixelHeight: (\d+)/)[1]);
      const w0 = Number(execFileSync('sips', ['-g', 'pixelWidth', tmp]).toString().match(/pixelWidth: (\d+)/)[1]);
      execFileSync('sips', ['--cropToHeightWidth', String(h0 - 150), String(w0), '--cropOffset', '0', '0', tmp], { stdio: 'ignore' });
    }
    const h = Number(execFileSync('sips', ['-g', 'pixelHeight', tmp]).toString().match(/pixelHeight: (\d+)/)[1]);
    const w = Number(execFileSync('sips', ['-g', 'pixelWidth', tmp]).toString().match(/pixelWidth: (\d+)/)[1]);
    const targetW = full ? Math.min(w, w > 1000 ? 1440 : 750) : Math.min(w, w > 1000 ? 1200 : 560);
    const maxH = full ? 9000 : 100000;
    if (h * (targetW / w) > maxH) execFileSync('sips', ['--cropToHeightWidth', String(Math.round(maxH * (w / targetW))), String(w), '--cropOffset', '0', '0', tmp], { stdio: 'ignore' });
    execFileSync('sips', ['--resampleWidth', String(targetW), '-s', 'format', 'jpeg', '-s', 'formatOptions', full ? '62' : '70', tmp, '--out', dest], { stdio: 'ignore' });
    execFileSync('rm', ['-f', tmp]);
  }
  return `shots/${name}`;
}

function pickForm(id, alts) {
  const opts = alts.map(({ key, name }) =>
    `<label class="opt"><input type="radio" name="pick-${id}" value="${key}">البديل ${ALT_LETTER[key]}: ${esc(name)}</label>`).join('');
  return `<form class="pick" aria-labelledby="pick-${id}-l">
  <fieldset><legend id="pick-${id}-l">اختيارك لهذه الشاشة</legend>${opts}<label class="opt"><input type="radio" name="pick-${id}" value="none">لا شيء منها</label></fieldset>
  <label class="note-l" for="note-${id}">ملاحظة (اختيارية): ما الذي تريد أخذه من بديل آخر، أو ما لا يعجبك
    <textarea id="note-${id}" name="note"></textarea></label>
  <div class="row"><button class="save" type="submit" disabled>احفظ اختياري</button><span class="status" role="status"></span></div>
</form>`;
}

function assemble(html, index) {
  const id = html.match(/<section[^>]*\bid="([^"]+)"/)[1];
  const title = html.match(/data-title="([^"]+)"/)[1];
  const shots = html.match(/data-shots="([^"]*)"/)?.[1];
  const alts = [...html.matchAll(/<article class="alt" data-key="([abc])" data-name="([^"]+)"/g)].map((m) => ({ key: m[1], name: m[2] }));
  if (alts.length !== 3) throw new Error(`${id}: expected 3 alternatives, found ${alts.length}`);
  let out = html
    .replace('<!--SHOTS-->', shotStrip(shots, title))
    .replace('<!--NUM-->', `<span class="num">الشاشة ${index + 1}</span>`)
    .replace(/<article class="alt" data-key="([abc])"/g, (m, k) => `${m} aria-label="البديل ${ALT_LETTER[k]}"`)
    .replace(/<span class="key"><\/span>/g, '');
  out = out.replace(/(<article class="alt" data-key="([abc])"[^>]*>)/g, (m, open, k) => `${open}<span class="key">البديل ${ALT_LETTER[k]}</span>`);
  // Label each frame for the viewer dialog.
  // A div with role=button, not a <button>: the mocks contain buttons of their own, and nested buttons break parsing.
  out = out.replace(/<div class="frame (phone|web)">/g, (m, kind) => `<div class="frame ${kind}" role="button" tabindex="0" aria-label="${esc(title)} — ${kind === 'phone' ? 'جوال' : 'ويب'} (تكبير)">`);
  out = out.replace('<!--PICK-->', pickForm(id, alts));
  return { id, title, out };
}

const files = readdirSync(join(ROOT, 'screens')).filter((f) => /^s\d+.*\.html$/.test(f)).sort();
const parts = files.map((f, i) => assemble(read(join('screens', f)), i)).filter((p) => !only || p.id === only);
mkdirSync(OUT, { recursive: true });
const toc = parts.map((p) => `<li><a href="#${p.id}"><span>${esc(p.title)}</span><span class="st"></span></a></li>`).join('');
const findings = existsSync(join(ROOT, 'screens', 'findings.html')) && !only ? read('screens/findings.html') : '';
const page = read('kit/shell.html')
  .replace('{{MOCKCSS}}', read('kit/mock.css'))
  .replace('{{ICONS}}', read('kit/icons.svg'))
  .replace('{{TOC}}', toc)
  .replace('{{COUNT}}', String(parts.length))
  .replace('{{FINDINGS}}', findings)
  .replace('{{SCREENS}}', parts.map((p) => p.out).join('\n'));
const name = only ? `preview-${only}.html` : 'index.html';
writeFileSync(join(OUT, name), page);
console.log(`wrote dist/${name}: ${parts.length} screens, ${(page.length / 1024).toFixed(0)} KB`);
