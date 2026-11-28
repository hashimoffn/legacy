import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = dirname(__dirname);
const distDir = join(rootDir, 'dist');

mkdirSync(distDir, { recursive: true });

console.log('1/4 TypeScript yoxlanilir...');
execFileSync(
  process.execPath,
  [join(rootDir, 'node_modules', 'typescript', 'bin', 'tsc'), '-b'],
  { cwd: rootDir, stdio: 'inherit' }
);

console.log('2/4 JavaScript paketi yigilir...');
await esbuild.build({
  entryPoints: [join(rootDir, 'src', 'main.tsx')],
  bundle: true,
  format: 'iife',
  platform: 'browser',
  target: ['es2020'],
  jsx: 'automatic',
  minify: true,
  define: {
    'process.env.NODE_ENV': '"production"'
  },
  loader: {
    '.css': 'empty'
  },
  outfile: join(distDir, 'family-legacy.js')
});

console.log('3/4 Tailwind CSS yigilir...');
execFileSync(
  process.execPath,
  [
    join(rootDir, 'node_modules', 'tailwindcss', 'lib', 'cli.js'),
    '-i',
    join(rootDir, 'src', 'index.css'),
    '-o',
    join(distDir, 'family-legacy.css'),
    '--minify'
  ],
  { cwd: rootDir, stdio: 'inherit' }
);

console.log('4/4 index.html ve dist/index.html yenilenir...');

const faviconSvg = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none"><rect width="64" height="64" rx="16" fill="#0D0F15"/><circle cx="32" cy="32" r="24" stroke="#D6B66D" stroke-opacity="0.35" stroke-width="1.5"/><path d="M32 48V24M32 45C28 49 23 51 19 51M32 45C36 49 41 51 45 51M32 35C25 34 20 29 19 22M32 35C39 34 44 29 45 22M32 28C28 25 25 20 25 15M32 28C36 25 39 20 39 15" stroke="#D6B66D" stroke-width="2" stroke-linecap="round"/><circle cx="32" cy="13" r="3" fill="#F0DDA9"/><circle cx="19" cy="22" r="2.5" fill="#F0DDA9"/><circle cx="45" cy="22" r="2.5" fill="#F0DDA9"/></svg>`
);

const makeHtml = (cssHref, jsSrc) => `<!doctype html>
<html lang="az" class="dark">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
    <title>LEGACY — Rəqəmsal Nəsil Arxivi</title>
    <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,${faviconSvg}" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link
      href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=Plus+Jakarta+Sans:wght@300;400;500;600;700&display=swap"
      rel="stylesheet"
    />
    <link rel="stylesheet" href="${cssHref}" />
  </head>
  <body class="bg-[#08090D] text-[#F5F5F5] antialiased selection:bg-[#D6B66D]/30 selection:text-[#F0DDA9]">
    <div id="root"></div>
    <script defer src="${jsSrc}"></script>
  </body>
</html>
`;

const stamp = Date.now();

writeFileSync(
  join(rootDir, 'index.html'),
  makeHtml(`./dist/family-legacy.css?v=${stamp}`, `./dist/family-legacy.js?v=${stamp}`),
  'utf8'
);

writeFileSync(
  join(distDir, 'index.html'),
  makeHtml(`./family-legacy.css?v=${stamp}`, `./family-legacy.js?v=${stamp}`),
  'utf8'
);

const jsSizeKb = (statSync(join(distDir, 'family-legacy.js')).size / 1024).toFixed(1);
const cssSizeKb = (statSync(join(distDir, 'family-legacy.css')).size / 1024).toFixed(1);
console.log(`Hazirdir! JS: ${jsSizeKb} KB, CSS: ${cssSizeKb} KB`);
