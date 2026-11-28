// Bundelt de app. Gebruik: node scripts/build.mjs [--demo]
// APP_BUILD (buildnummer van GitHub Actions) wordt in de app gezet voor versie en updatemelding.
import { build } from 'esbuild';
import { mkdirSync, copyFileSync, readdirSync } from 'node:fs';

const demo = process.argv.includes('--demo');
const out = demo ? 'preview' : 'www';
const appBuild = process.env.APP_BUILD || 'dev';

await build({
  entryPoints: ['src/main.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  outfile: `${out}/app.js`,
  define: { DEMO: String(demo), APP_BUILD: JSON.stringify(appBuild) }
});

if (demo) {
  copyFileSync('www/index.html', 'preview/index.html');
  mkdirSync('preview/fonts', { recursive: true });
  for (const f of readdirSync('www/fonts')) copyFileSync(`www/fonts/${f}`, `preview/fonts/${f}`);
}
console.log(`gebouwd: ${out}/app.js (build ${appBuild}${demo ? ', voorbeeld' : ''})`);
