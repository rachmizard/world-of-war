import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const read = (name) => readFileSync(new URL(name, import.meta.url));
const base64 = (name) => read(name).toString('base64');
const FAMILIES = { stencil: 'Saira Stencil One', semi: 'Saira Semi Condensed' };

const fonts = readdirSync(new URL('fonts', import.meta.url))
  .map((file) => {
    const [family, weight] = file.replace('.woff2', '').split('-');
    return `@font-face{font-family:"${FAMILIES[family]}";font-weight:${weight};src:url(data:font/woff2;base64,${base64(`fonts/${file}`)}) format("woff2")}`;
  })
  .join('\n');
const pictures = Object.fromEntries(
  readdirSync(new URL('.', import.meta.url))
    .filter((file) => file.endsWith('.jpg'))
    .map((file) => [file.replace('.jpg', ''), `data:image/jpeg;base64,${base64(file)}`]),
);
const page = read('template.html')
  .toString()
  .replace('/*FONTS*/', () => fonts)
  .replace('/*STYLE*/', () => read('hud.css').toString())
  .replace('/*FIELD*/ null', () => read('field.json').toString())
  .replace('/*PICTURES*/ null', () => JSON.stringify(pictures))
  .replace('/*SCRIPT*/', () => read('hud.js').toString());
writeFileSync(new URL('index.html', import.meta.url), page);
