// Back-up vanuit de app: alles van je groep als JSON-bestand, daarna het deelmenu
// (opslaan in Drive/Bestanden, mailen, ...). In de browser: gewoon downloaden.
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { loadBackup, dayStr } from './scores.js';

export async function makeBackup(profile) {
  const data = await loadBackup(profile.group);
  const json = JSON.stringify({ app: 'Quickplay', made: new Date().toISOString(), group: profile.group, ...data }, null, 1);
  const name = `quickplay-backup-${dayStr()}.json`;
  if (Capacitor.isNativePlatform()) {
    const { uri } = await Filesystem.writeFile({ path: name, data: json, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: 'Quickplay back-up', files: [uri] });
  } else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  return data.scores.length;
}
