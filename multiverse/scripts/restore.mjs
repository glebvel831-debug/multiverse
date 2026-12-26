// Восстанавливает записи из копии в ТОТ ЖЕ проект Supabase: node scripts/restore.mjs файл.json --yes
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
const [file, yes] = process.argv.slice(2);
if (!file || yes!=='--yes') { console.log('Запуск: node scripts/restore.mjs файл.json --yes (перезапишет записи с теми же ID)'); process.exit(1); }
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
const data = JSON.parse(readFileSync(file,'utf8'));
// profiles повторяется в конце: вставка истории паков добавляет опыт
for (const t of ['universes','characters','abilities','packs','profiles','user_cards','teams','pack_openings','battles','achievements','profiles']) {
  const onConflict = t==='teams' ? 'user_id' : t==='achievements' ? 'user_id,code' : 'id';
  for (let i=0;i<(data[t]?.length??0);i+=500) {
    const { error } = await db.from(t).upsert(data[t].slice(i,i+500),{ onConflict });
    if (error) { console.error(t, error.message); process.exit(1); }
  }
  console.log('Готово:', t);
}
