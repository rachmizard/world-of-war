// Puts fonts, battlefield pictures and squad positions into template.html, giving one file that opens anywhere: node build.mjs
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
const here = new URL('.', import.meta.url).pathname, read = f => readFileSync(here + f), b64 = f => read(f).toString('base64');
const fonts = readdirSync(here + 'fonts').map(f => { const [fam, w] = f.replace('.woff2', '').split('-'); return `@font-face{font-family:"${fam === 'stencil' ? 'Saira Stencil One' : 'Saira Semi Condensed'}";font-weight:${w};src:url(data:font/woff2;base64,${b64('fonts/' + f)}) format("woff2")}`; }).join('\n');
const field = existsSync(here + 'field.json') ? read('field.json').toString() : 'null', bg = Object.fromEntries(['laptop', 'upright', 'sideways'].filter(s => existsSync(here + `bg-${s}.jpg`)).map(s => [s, `data:image/jpeg;base64,${b64(`bg-${s}.jpg`)}`]));
writeFileSync(here + 'index.html', read('template.html').toString().replace('/*FONTS*/', () => fonts).replace('/*DATA*/null', () => field).replace('/*BG*/{}', () => JSON.stringify(bg)));
