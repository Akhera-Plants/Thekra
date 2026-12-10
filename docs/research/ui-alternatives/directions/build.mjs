// Assembles the five-directions page: directions/shell.html + kit CSS + critique + d1..d5 fragments
// → dist-directions/index.html. Usage: node directions/build.mjs
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const OUT = join(ROOT, 'dist-directions');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

const fragments = readdirSync(HERE).filter((f) => /^d\d\.html$/.test(f)).sort();
if (fragments.length !== 5) throw new Error(`expected 5 direction fragments, found ${fragments.length}`);
const directions = fragments.map((f) => {
  const html = readFileSync(join(HERE, f), 'utf8');
  if (!/<section class="dir" id="d\d"[^>]*data-name="[^"]+"[^>]*data-solves="[^"]*"/.test(html)) throw new Error(`${f}: missing section.dir with id, data-name and data-solves`);
  return html;
}).join('\n');

const kitCss = read('kit/mock.css') + '\n' + read('directions/proto.css');
const page = read('directions/shell.html')
  .replace('/*KIT-CSS*/', () => kitCss)
  .replace('<!--DIRECTIONS-->', () => directions)
  .replace('<!--CRITIQUE-->', () => read('directions/critique.html'))
  .replace('<!--ICONS-->', () => read('kit/icons.svg'));

mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'index.html'), page);
console.log(`wrote dist-directions/index.html: ${fragments.length} directions, ${Math.round(page.length / 1024)} KB`);
