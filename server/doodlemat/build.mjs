// Packs src/ into one file, public/index.html, which also opens with a double-click.
// Run: npm run build
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const js = (await build({
  entryPoints: ['src/app.js'], bundle: true, minify: true, format: 'iife', target: 'es2022', write: false, legalComments: 'none',
  alias: { 'socket.io-client': './node_modules/socket.io/client-dist/socket.io.esm.min.js' }
})).outputFiles[0].text;
const font = readFileSync('node_modules/@fontsource/jua/files/jua-latin-400-normal.woff2').toString('base64');
const css = `@font-face{font-family:Jua;font-display:swap;src:url(data:font/woff2;base64,${font}) format("woff2")}\n` + readFileSync('src/style.css', 'utf8');
const html = readFileSync('src/index.html', 'utf8')
  .replace('<!-- css -->', () => `<style>\n${css}</style>`)
  .replace('<!-- js -->', () => `<script>${js.replace(/<\/script/gi, '<\\/script').replace(/\/\/# sourceMappingURL.*/g, '')}</script>`);
mkdirSync('public', { recursive: true });
writeFileSync('public/index.html', html);
console.log(`Built public/index.html (${Math.round(html.length / 1024)} KB)`);
