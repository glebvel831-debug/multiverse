import { readFileSync, existsSync } from 'node:fs';
const env = { ...process.env };
if (existsSync('.env')) for (const l of readFileSync('.env','utf8').split('\n')) { const m = l.match(/^(\w+)=(.*)$/); if (m) env[m[1]] ||= m[2].trim(); }
const url = env.VITE_SUPABASE_URL ?? '', key = env.VITE_SUPABASE_ANON_KEY ?? '';
let role = '';
try { role = JSON.parse(Buffer.from(key.split('.')[1],'base64url').toString()).role; } catch {}
const bad = [];
if (!/^https:\/\/.+/.test(url)) bad.push('VITE_SUPABASE_URL должен начинаться с https://');
if (!key) bad.push('Не задан VITE_SUPABASE_ANON_KEY');
if (key.startsWith('sb_secret_') || role==='service_role') bad.push('ОПАСНО: в VITE_SUPABASE_ANON_KEY секретный ключ. Замените на anon / publishable и перевыпустите секретный.');
console.log(bad.join('\n') || 'Настройки выглядят правильно'); process.exit(bad.length ? 1 : 0);
