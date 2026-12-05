// Versie en updatemelding.
// APP_BUILD wordt bij het bouwen ingevuld (buildnummer van GitHub Actions; 'dev' bij lokaal of voorbeeld).
// De app vergelijkt dat met het buildnummer in de titel van de GitHub-release "laatste".
import { Capacitor } from '@capacitor/core';
import { InAppBrowser } from '@capacitor/inappbrowser';

const REPO = 'tomasr91/spellenkast';
const CHECK_KEY = 'quickplay-update-check';
const CHECK_EVERY = 3 * 3600 * 1000; // hoogstens eens per 3 uur kijken
export const DOWNLOAD_URL = `https://github.com/${REPO}/releases/download/laatste/gamehub.apk`;

export const appBuild = typeof APP_BUILD !== 'undefined' ? APP_BUILD : 'dev';
export const versionLabel = () => (appBuild === 'dev' ? 'ontwikkelversie' : appBuild === 'web' ? 'webversie' : `build ${appBuild}`);

// Geeft het buildnummer van een nieuwere versie terug, of null.
export async function checkForUpdate() {
  if (appBuild === 'dev' || !/^\d+$/.test(appBuild)) return null;
  let cached = null;
  try { cached = JSON.parse(localStorage.getItem(CHECK_KEY)); } catch (e) {}
  if (cached && Date.now() - cached.t < CHECK_EVERY) return cached.latest > Number(appBuild) ? cached.latest : null;
  try {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/tags/laatste`, { headers: { Accept: 'application/vnd.github+json' } });
    if (!res.ok) return null;
    const rel = await res.json();
    const m = String(rel.name || '').match(/build\s+(\d+)/i);
    const latest = m ? Number(m[1]) : 0;
    try { localStorage.setItem(CHECK_KEY, JSON.stringify({ t: Date.now(), latest })); } catch (e) {}
    return latest > Number(appBuild) ? latest : null;
  } catch (e) { return null; }
}

// Download openen in de gewone browser van de telefoon (die installeert de APK).
export async function openDownload() {
  if (Capacitor.isNativePlatform()) {
    try { await InAppBrowser.openInExternalBrowser({ url: DOWNLOAD_URL }); return; } catch (e) {}
  }
  window.open(DOWNLOAD_URL, '_blank');
}
