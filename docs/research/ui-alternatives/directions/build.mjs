// Assembles a review page from directions/shell.html + kit CSS + critique + one set of option fragments.
// Usage: node directions/build.mjs [five|today]   (default: five)
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

const SETS = {
  five: {
    pattern: /^d\d\.html$/, count: 5, out: 'dist-directions',
    title: 'خمسة اتجاهات لذكرى',
    lede: 'كل اتجاه إعادة ترتيب للتطبيق والموقع كاملين: أين يقع كل شيء، وما اسمه، وكيف يصل إليه المستخدم. اختر اتجاهًا من الشريط، وجرّب النموذجين باللمس: التبويبات والأزرار والصفوف تعمل. وإن ضغطت مكانًا لا يستجيب، تظهر لك الأماكن التي تستجيب.',
  },
  today: {
    pattern: /^t\d\.html$/, count: 2, out: 'dist-today',
    title: 'الرئيسية وعاداتي',
    lede: 'خياران لما يهمّ المستخدم أولًا: يومه. في كليهما «الأبواب» صفحة مستقلة، وكل تفاصيل الصلوات والعادات والتوبة في صفحة إدارة واحدة. اختر خيارًا من الشريط وجرّبه باللمس؛ وإن ضغطت مكانًا لا يستجيب، تظهر لك الأماكن التي تستجيب.',
  },
};
const set = SETS[process.argv[2] || 'five'];
if (!set) throw new Error(`unknown set: ${process.argv[2]}`);

const fragments = readdirSync(HERE).filter((f) => set.pattern.test(f)).sort();
if (fragments.length !== set.count) throw new Error(`expected ${set.count} fragments, found ${fragments.length}`);
const directions = fragments.map((f) => {
  const html = readFileSync(join(HERE, f), 'utf8');
  if (!/<section class="dir" id="[a-z]\d"[^>]*data-name="[^"]+"[^>]*data-solves="[^"]*"/.test(html)) throw new Error(`${f}: missing section.dir with id, data-name and data-solves`);
  return html;
}).join('\n');

const kitCss = read('kit/mock.css') + '\n' + read('directions/proto.css');
const page = read('directions/shell.html')
  .replaceAll('<!--TITLE-->', () => set.title)
  .replace('<!--LEDE-->', () => set.lede)
  .replace('/*KIT-CSS*/', () => kitCss)
  .replace('<!--DIRECTIONS-->', () => directions)
  .replace('<!--CRITIQUE-->', () => read('directions/critique.html'))
  .replace('<!--ICONS-->', () => read('kit/icons.svg'));

mkdirSync(join(ROOT, set.out), { recursive: true });
writeFileSync(join(ROOT, set.out, 'index.html'), page);
console.log(`wrote ${set.out}/index.html: ${fragments.length} options, ${Math.round(page.length / 1024)} KB`);
