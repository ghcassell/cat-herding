// Bundles everything (code, styles, fonts) into one self-contained dist/index.html.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import http from 'node:http';
import os from 'node:os';

const once = async () => {
  const r = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', target: 'chrome69', write: false, outdir: 'out', loader: { '.woff2': 'dataurl' }, legalComments: 'none', logLevel: 'warning' });
  const js = r.outputFiles.find(f => f.path.endsWith('.js')).text.replaceAll('</script', '<\\/script'), css = r.outputFiles.find(f => f.path.endsWith('.css'))?.text || '';
  mkdirSync('dist', { recursive: true });
  const html = readFileSync('src/index.html', 'utf8').replace('/*CSS*/', () => css).replace('/*JS*/', () => js); writeFileSync('dist/index.html', html);
  console.log(`dist/index.html  ${(html.length / 1024).toFixed(0)} KB, no other files needed`);
};
await once();
if (process.argv.includes('--serve')) {
  const port = +process.env.PORT || 8080;
  http.createServer((_, res) => { res.setHeader('content-type', 'text/html; charset=utf-8'); res.end(readFileSync('dist/index.html')); }).listen(port, () => {
    console.log(`\n  This computer:  http://localhost:${port}`);
    for (const a of Object.values(os.networkInterfaces()).flat()) if (a.family === 'IPv4' && !a.internal) console.log(`  TV / phone:     http://${a.address}:${port}`);
  });
}
