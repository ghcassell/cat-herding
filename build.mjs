// Bundles everything (code, styles, fonts) into one self-contained dist/index.html.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import http from 'node:http';
import os from 'node:os';

const once = async () => {
  const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'chrome69', write: false, outdir: 'out', loader: { '.woff2': 'dataurl' }, legalComments: 'none', logLevel: 'warning' });
  const js = r.outputFiles.find(f => f.path.endsWith('.js')).text.replaceAll('</script', '<\\/script'), css = r.outputFiles.find(f => f.path.endsWith('.css'))?.text || '';
  mkdirSync('dist', { recursive: true });
  const html = readFileSync('src/index.html', 'utf8').replace('/*CSS*/', () => css).replace('/*JS*/', () => js); writeFileSync('dist/index.html', html);
  // icon-180.png is icon.svg rendered at 180x180 for iPhones; re-export it when the SVG changes.
  for (const f of ['manifest.webmanifest', 'icon.svg', 'icon-180.png']) copyFileSync('src/' + f, 'dist/' + f);
  writeFileSync('dist/sw.js', readFileSync('src/sw.js', 'utf8').replace('/*V*/', () => Date.now().toString(36)));
  console.log(`dist/index.html  ${(html.length / 1024).toFixed(0)} KB, PWA extras alongside; index.html still works alone`);
};
await once();
if (process.argv.includes('--serve')) {
  const port = +process.env.PORT || 8080;
  http.createServer((req, res) => { const f = { '/manifest.webmanifest': ['manifest.webmanifest', 'application/manifest+json'], '/icon.svg': ['icon.svg', 'image/svg+xml'], '/icon-180.png': ['icon-180.png', 'image/png'], '/sw.js': ['sw.js', 'text/javascript'] }[req.url.split('?')[0]] || ['index.html', 'text/html; charset=utf-8']; res.setHeader('content-type', f[1]); res.end(readFileSync('dist/' + f[0])); }).listen(port, () => {
    console.log(`\n  This computer:  http://localhost:${port}`);
    for (const a of Object.values(os.networkInterfaces()).flat()) if (a.family === 'IPv4' && !a.internal) console.log(`  TV / phone:     http://${a.address}:${port}`);
  });
}
