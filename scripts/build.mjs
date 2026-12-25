// Bundelt de app. Gebruik: node scripts/build.mjs [--demo]
// APP_BUILD (buildnummer van GitHub Actions) wordt in de app gezet voor versie en updatemelding.
import { build } from 'esbuild';
import { mkdirSync, copyFileSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';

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
  // omschrijving voor de voorbeeldpagina (niet in de app zelf)
  const about = 'Voorbeeld van Quickplay, een app die korte dagelijkse webspelletjes verzamelt en scores van twee spelers bijhoudt: spellenlijst met dagscore, top 5 per spel en onderlinge stand. Met voorbeeldgegevens. Opent met het nieuwjaarsthema: kort vuurwerk, een slinger met sterren en een glitterhoed; via Instellingen ook kerst of een gewone dag.';
  const html = readFileSync('www/index.html', 'utf8').replace('</title>', `</title>\n<meta name="claude:search" content="${about}">`);
  writeFileSync('preview/index.html', html);
  mkdirSync('preview/fonts', { recursive: true });
  for (const f of readdirSync('www/fonts')) copyFileSync(`www/fonts/${f}`, `preview/fonts/${f}`);
}
console.log(`gebouwd: ${out}/app.js (build ${appBuild}${demo ? ', voorbeeld' : ''})`);
