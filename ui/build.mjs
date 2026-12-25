import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(__dirname, 'styles.css'), 'utf8');

const buildResult = await Bun.build({
  entrypoints: [join(__dirname, 'main.js')],
  bundle: true,
  minify: true,
  target: 'browser',
  format: 'esm',
});

if (!buildResult.success) {
  for (const log of buildResult.logs) console.error(log);
  process.exit(1);
}

const js = await buildResult.outputs[0].text();

const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Flutter Manager</title>
  <style>
${css}
  </style>
</head>
<body>
  <div id="app"></div>
  <script type="module">
${js}
  </script>
</body>
</html>
`;

const outPath = join(__dirname, '..', 'server', 'app.html');
writeFileSync(outPath, html, 'utf8');
console.log(`Built ${outPath} (${(Buffer.byteLength(html) / 1024).toFixed(1)} KB)`);
