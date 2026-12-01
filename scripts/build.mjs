// Builds the static site into dist/, laid out exactly as it is served:
//   dist/poker-odds-calculator/index.html      English page
//   dist/zh/poker-odds-calculator/index.html   Chinese page
//   dist/calc/…                                scripts, styles, fonts, images, and holdem-core itself
// No bundler: src/ is copied as is, and holdem-core's ES module build is copied from node_modules
// (the exact version in package-lock.json), with a banner and without the source-map comment.
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'src');
const out = join(root, process.argv[2] || 'dist');

const corePkg = JSON.parse(readFileSync(join(root, 'node_modules/holdem-core/package.json'), 'utf8'));
const wanted = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).devDependencies['holdem-core'];
if (corePkg.version !== wanted) {
  console.error(`holdem-core ${corePkg.version} is installed, but package.json asks for ${wanted}. Run npm ci.`);
  process.exit(1);
}

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
cpSync(src, out, { recursive: true, filter: (p) => !p.endsWith('.DS_Store') });

const core = readFileSync(join(root, 'node_modules/holdem-core/dist/index.js'), 'utf8').replace(/\n\/\/# sourceMappingURL=.*\s*$/, '\n');
writeFileSync(join(out, 'calc/holdem-core.js'), `/*! holdem-core ${corePkg.version} | MIT | https://github.com/HoldemForge/holdem-core */\n${core}`);

console.log(`Built ${out} with holdem-core ${corePkg.version}`);
