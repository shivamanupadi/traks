/**
 * Regenerate every logo and icon from the Traks mark, for both web apps: the
 * dashboard (this package) and traks.dev (apps/home/web). SVGs, favicons and
 * the iOS touch icon all come from the geometry below, so change it here and
 * re-run rather than editing the files in public/.
 *
 * The mark: ink shapes with a sky track running through it
 * and out both sides, separated by an even gap.
 *
 * The share image (og.png) is not made here: it shows a real dashboard, so it
 * is captured from one and committed as a picture.
 *
 * Run: yarn generate:logos  (from apps/platform/web)
 */
import sharp from 'sharp';
import pngToIco from 'png-to-ico';
import path from 'node:path';
import { copyFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUB = f => path.join(HERE, '../public', f);
const HOME = f => path.join(HERE, '../../../home/web/public', f);

const INK = '#18181B';
const INK_DARK = '#FAFAFA'; // the ink shapes on dark grounds
const SKY = '#86C5F4'; // --primary in src/styles/index.css
const TILE = '#FFFFFF'; // ground behind raster icons, legible on any tab colour

const SHAPE =
  'M14.5 16V11.5a5.5 5.5 0 0 1 11 0V16ZM38.5 16V11.5a5.5 5.5 0 0 1 11 0V16ZM14.5 33H25.5V40.5a6.5 6.5 0 0 0 13 0V33H49.5V40.5a17.5 17.5 0 0 1-35 0Z';

/** The mark on a 64 grid. `ink` is an attribute, so it can be a class too. */
const mark = (ink, track = SKY) => `
  <path d="${SHAPE}" ${ink}/>
  <rect x="4" y="19.5" width="56" height="10" rx="5" fill="${track}"/>`;

const svg = body =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none">${body}\n</svg>\n`;

/** favicon.svg follows the browser's colour scheme. */
const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <style>
    .i { fill: ${INK} }
    @media (prefers-color-scheme: dark) { .i { fill: ${INK_DARK} } }
  </style>${mark('class="i"')}
</svg>
`;

/** Rounded tile for tab icons. */
const tile = svg(`
  <rect width="64" height="64" rx="13" fill="${TILE}"/>
  <g transform="translate(5.6,7.4) scale(0.825)">${mark(`fill="${INK}"`)}</g>`);

/** Full-bleed sky square for iOS, which applies its own corners. */
const touch = svg(`
  <rect width="64" height="64" fill="${SKY}"/>
  <g transform="translate(14.4,15.3) scale(0.55)">${mark(`fill="${INK}"`, TILE)}</g>`);

const written = [];
const save = async (file, data) => {
  await writeFile(PUB(file), data);
  written.push(file);
};
const raster = async (src, size, file) =>
  save(file, await sharp(Buffer.from(src), { density: 600 }).resize(size, size).png().toBuffer());

await save('logo.svg', svg(mark(`fill="${INK}"`)));
await save('logo-dark.svg', svg(mark(`fill="${INK_DARK}"`)));
await save('logo-mono.svg', svg(mark('fill="currentColor"', 'currentColor')));
await save('favicon.svg', faviconSvg);

await raster(tile, 16, 'favicon-16x16.png');
await raster(tile, 32, 'favicon-32x32.png');
await raster(tile, 48, 'favicon-48x48.png');
await raster(tile, 96, 'favicon.png');
await raster(touch, 180, 'apple-touch-icon.png');
await save(
  'favicon.ico',
  await pngToIco(['favicon-16x16.png', 'favicon-32x32.png', 'favicon-48x48.png'].map(PUB))
);

for (const f of written) await copyFile(PUB(f), HOME(f));
console.log(`${written.length} files written to both apps:\n  ${written.join('\n  ')}`);
