// Wekelijkse back-up: haalt alle tabellen op uit Supabase en schrijft ze als JSON naar de map backup/.
// Gebruik: node scripts/backup.mjs <doelmap>
import { mkdirSync, writeFileSync } from 'node:fs';

const URL = process.env.SUPABASE_URL || 'https://kzioyxkstqxspjuugwdc.supabase.co';
const KEY = 'sb_publishable_1iqQx5Aopd4v2GY_Aes_5A_fAPwmy-3'; // openbare sleutel, staat ook in de app
const dir = process.argv[2] || 'backup';
const TABLES = { scores: 'group_code,player,game,day', group_games: 'group_code,game_key', game_max: 'game' };

async function all(table, order) {
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const res = await fetch(`${URL}/rest/v1/${table}?select=*&order=${order}`, {
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, Range: `${from}-${from + 999}`, 'Range-Unit': 'items' }
    });
    if (!res.ok) throw new Error(`${table}: ${res.status} ${await res.text()}`);
    const page = await res.json();
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}

mkdirSync(dir, { recursive: true });
for (const [t, order] of Object.entries(TABLES)) {
  const rows = await all(t, order);
  writeFileSync(`${dir}/${t}.json`, JSON.stringify(rows, null, 1) + '\n');
  console.log(`${t}: ${rows.length} rijen`);
}
