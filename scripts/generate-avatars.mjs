// Rebuild from dsh-chat/ with Node 22+; no packages needed in the app:
//   tmp=$(mktemp -d)
//   npm install --prefix "$tmp" --ignore-scripts --no-audit --no-fund @dicebear/core@11.2.0 @dicebear/styles@11.2.0 @resvg/resvg-js@2.6.2
//   curl -fsSL https://raw.githubusercontent.com/dicebear/dicebear/c8a92d0c325758ce976256cf02b4f6ab457f61ae/apps/docs/.vitepress/theme/presets/jonna-kids.json -o "$tmp/jonna-kids.json"
//   node scripts/generate-avatars.mjs "$tmp"
// Jonna Kids and Jonna by DiceBear, both CC0 1.0. Render locally, not via a CDN.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

assert(process.argv[2], 'Pass the temporary npm prefix as the first argument');
const dependency = file => import(pathToFileURL(resolve(process.argv[2], 'node_modules', file)));
const { Avatar, Style } = await dependency('@dicebear/core/lib/index.js');
const { get } = await dependency('@dicebear/styles/dist/index.js');
const { Resvg } = await dependency('@resvg/resvg-js/index.js');

async function load(name) {
  const definition = await get(name);
  assert.equal(definition.meta.license.name, 'CC0 1.0');
  return new Style(definition);
}
const kids = await load('jonna-kids');
const jonna = await load('jonna');
const backgrounds = ['#e9efff', '#fff1db', '#f2eafe', '#e3f6f1', '#ffebef', '#e6f4ff', '#f4f6db', '#f8edf7'];

function render(style, seed, backgroundColor, options = {}) {
  const svg = new Avatar(style, {
    seed: `rooms:${seed}`, size: 96, animation: false, idRandomization: false, backgroundColor, ...options,
  }).toString();
  assert(!/<(?:animate\w*|script|foreignObject|image)\b|\bhref\s*=\s*["'](?!#)|url\((?!#)/i.test(svg));
  const png = new Resvg(svg, { font: { loadSystemFonts: false } }).render().asPng();
  return `data:image/png;base64,${png.toString('base64')}`;
}

// Freeze the order and exact options from https://www.dicebear.com/styles/jonna-kids/presets/.
// The preset overrides the fallback background when it specifies one.
const source = await readFile(resolve(process.argv[2], 'jonna-kids.json'));
assert.equal(createHash('sha256').update(source).digest('hex'), 'c2ead2f35067758581ac5bc8fb84274b96028640db3eb5fb51e43f67ab8dba59');
const { presets } = JSON.parse(source);
assert.equal(presets.length, 13);
const agent = Array.from({ length: 48 }, (_, i) =>
  render(kids, i, backgrounds[i % backgrounds.length], presets[i % presets.length].options));
// Hand-picked silhouettes, facial expressions, hair, hats, clothing and glasses.
const human = [3, 1, 10, 12, 24, 17, 7, 31, 38, 40, 27, 44, 47, 21, 41, 9]
  .map((seed, i) => render(jonna, seed, backgrounds[i % backgrounds.length]));
assert.equal(new Set([...agent, ...human]).size, 64);
await writeFile(new URL('../lib/avatars.json', import.meta.url), JSON.stringify({ agent, human }, null, 2) + '\n');
