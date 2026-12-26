// SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... node scripts/backup.mjs
import { createClient } from '@supabase/supabase-js';
import { writeFileSync } from 'node:fs';
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const out = {};
for (const t of ['universes','characters','abilities','packs','profiles','user_cards','teams','pack_openings','battles','achievements']) {
  out[t] = [];
  for (let from=0;;from+=1000) {
    const { data, error } = await db.from(t).select('*').order(t==='teams'||t==='achievements'?'user_id':'id').range(from,from+999);
    if (error) throw error;
    out[t].push(...data); if (data.length<1000) break;
  }
}
const file = `backup-${new Date().toISOString().slice(0,10)}.json`;
writeFileSync(file, JSON.stringify(out)); console.log('Сохранено:', file);
