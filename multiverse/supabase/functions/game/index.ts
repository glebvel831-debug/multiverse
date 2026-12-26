import { createClient } from 'npm:@supabase/supabase-js@2.45.4';
import { newQuickJSWASMModuleFromVariant } from 'npm:quickjs-emscripten-core@0.31.0';
import variant from 'npm:@jitl/quickjs-singlefile-mjs-release-sync@0.31.0';
import { sandbox, act, advance, turn, winner, State } from './engine.ts';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
const qjs = await newQuickJSWASMModuleFromVariant(variant);
const headers = { 'Access-Control-Allow-Origin':'*', 'Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type', 'Content-Type':'application/json' };
const ok = <T,>(r:{data:T; error:any}) => { if (r.error) throw new Error(r.error.message); return r.data; };
const abilityOf = async (cid:number) => ok(await db.from('abilities').select('*').eq('character_id',cid).order('id',{ascending:false}).limit(1))![0];
const dummy = { id:2, hp:100, max:100, atk:20, def:10, spd:10 };
const test = (code:string) => sandbox(qjs,code,{ self:{...dummy,id:1}, ally:{...dummy,id:1}, target:dummy, enemies:[dummy], allies:[{...dummy,id:1}] });
const safe = (s:State) => ({ ...s, units:s.units.map(({code,...u})=>u) });

async function unit(c:any, id:number, side:number, level=1) {
  const up = (n:number) => Math.round(n*(1+(level-1)*0.05));
  const a = await abilityOf(c.id);
  return { id, side, cid:c.id, name:c.name, hp:up(c.hp), max:up(c.hp), atk:up(c.atk), def:up(c.def), spd:up(c.spd), ability:c.ability_name, code:a?.enabled?a.code:'', cooldown:a?.cooldown??0, wait:0, fx:[] };
}
async function handle(user:any, b:any) {
  const admin = !!user.email_confirmed_at && (Deno.env.get('ADMIN_EMAILS')??'').toLowerCase().split(',').map(x=>x.trim()).includes(user.email.toLowerCase());
  if (b.action==='me') return { admin };
  if (b.action==='start' || b.action==='turn') {
    if ((ok(await db.from('profiles').select('blocked').eq('id',user.id).single()) as any).blocked) throw new Error('Аккаунт заблокирован');
  }
  if (b.action==='resume') {
    const [row] = ok(await db.from('battles').select('*').eq('user_id',user.id).eq('status','active').order('id',{ascending:false}).limit(1)) as any[];
    return { battle: row ? { id:row.id, status:row.status, state:safe(row.state), reward:0 } : null };
  }
  if (b.action==='start') {
    const ids = [...new Set((b.cards??[]) as number[])];
    const mine = ok(await db.from('user_cards').select('id,level,characters(*)').eq('user_id',user.id).in('id',ids))!;
    if (ids.length!==3 || mine.length!==3 || new Set(mine.map((m:any)=>m.characters.id)).size!==3) throw new Error('Нужны три разных персонажа из вашей коллекции');
    let foes:any[] = [], rival = 'бот';
    if (b.pvp) {
      const others = ok(await db.from('teams').select('*').neq('user_id',user.id).limit(100))!.sort(()=>Math.random()-.5);
      for (const t of others) {
        const cs = ok(await db.from('user_cards').select('level,characters(*)').eq('user_id',t.user_id).in('id',t.card_ids))!;
        if (cs.length!==3) continue;
        foes = await Promise.all(cs.map((m:any,i:number)=>unit(m.characters,i+4,1,m.level)));
        rival = (ok(await db.from('profiles').select('nickname').eq('id',t.user_id).single()) as any).nickname ?? 'игрок без имени';
        break;
      }
      if (!foes.length) throw new Error('Пока нет команд других игроков');
    }
    const pool = ok(await db.from('characters').select('*').eq('published',true).in('rarity',['common','uncommon','rare','epic']))!.sort(()=>Math.random()-.5).slice(0,3);
    if (!b.pvp && pool.length<3) throw new Error('Мало персонажей для соперника');
    const units = await Promise.all([...mine.map((m:any,i:number)=>unit(m.characters,i+1,0,m.level)), ...(b.pvp ? [] : pool.map((c,i)=>unit(c,i+4,1)))]);
    units.push(...foes);
    const s:State = { units, queue:[], log:[`Соперник: ${rival}`] }; advance(qjs,s);
    ok(await db.from('teams').upsert({ user_id:user.id, card_ids:ids }));
    ok(await db.from('battles').update({ status:'left' }).eq('user_id',user.id).eq('status','active'));
    const row:any = ok(await db.from('battles').insert({ user_id:user.id, state:s, status:winner(s)??'active' }).select().single());
    return { id:row.id, status:row.status, state:safe(s), reward:0 };
  }
  if (b.action==='turn') {
    const row:any = ok(await db.from('battles').select('*').eq('id',b.id).eq('user_id',user.id).eq('status','active').single());
    const s:State = row.state; turn(qjs,s,!!b.ability,b.target);
    const status = winner(s) ?? 'active';
    const saved = ok(await db.from('battles').update({ state:s, status, version:row.version+1 }).eq('id',row.id).eq('version',row.version).select('id'))!;
    if (!saved.length) throw new Error('Этот ход уже обработан');
    const reward = status==='won' ? ok(await db.rpc('reward',{ p_user:user.id })) : 0;
    return { id:row.id, status, state:safe(s), reward };
  }
  if (!admin) throw new Error('Нет доступа');
  if (b.action==='list') return { chars:ok(await db.from('characters').select('*').order('id')), universes:ok(await db.from('universes').select('*')) };
  if (b.action==='deleteChar') { const r = await db.from('characters').delete().eq('id',b.cid); if (r.error?.code==='23503') throw new Error('Карта есть у игроков: снимите «published», чтобы скрыть'); ok(r); return {}; }
  if (b.action==='save') { const { id, ...c } = b.char; ok(await (id ? db.from('characters').update(c).eq('id',id) : db.from('characters').insert(c))); return {}; }
  if (b.action==='versions') return { versions:ok(await db.from('abilities').select('*').eq('character_id',b.cid).order('id',{ascending:false}).limit(20)) };
  if (b.action==='test') return { result:test(b.code) };
  if (b.action==='battleTest') {
    const c = ok(await db.from('characters').select('*').eq('id',b.cid).single());
    const me = { ...await unit(c,1,0), code:b.code, wait:0 };
    const s:State = { units:[me, { ...await unit(c,2,1), name:'Манекен', code:'', hp:500, max:500 }], queue:[], log:[] };
    test(b.code); act(qjs,s,me,true); return { log:s.log };
  }
  if (b.action==='publish') { test(b.code); ok(await db.from('abilities').insert({ character_id:b.cid, code:b.code, cooldown:b.cooldown, enabled:b.enabled })); return {}; }
  const table = b.kind==='packs' ? 'packs' : 'universes';
  if (b.action==='rows') {
    if (b.kind!=='players') return { rows:ok(await db.from(table).select('*').order('id')) };
    const { data, error } = await db.auth.admin.listUsers({ perPage:200 }); if (error) throw error;
    const profiles = ok(await db.from('profiles').select('*'))!;
    return { rows:data.users.map(u=>({ ...profiles.find((p:any)=>p.id===u.id), id:u.id, email:u.email })) };
  }
  if (b.action==='saveRow') {
    const { id, ...row } = b.row;
    if (table==='packs') {
      row.weights = JSON.parse(row.weights);
      const w = Object.entries(row.weights), names = ['common','uncommon','rare','epic','legendary','mythic','secret'];
      if (!w.every(([k,v])=>names.includes(k) && typeof v==='number' && v>=0) || !w.some(([,v])=>(v as number)>0)) throw new Error('Неверные вероятности');
      row.universe_id = Number(row.universe_id) || null;
      row.character_ids = row.character_ids ? String(row.character_ids).split(',').map(Number) : null;
      row.starts_at ||= null; row.ends_at ||= null;
    }
    ok(await (id ? db.from(table).update(row).eq('id',id) : db.from(table).insert(row))); return {};
  }
  if (b.action==='deletePack') { ok(await db.from('packs').delete().eq('id',b.id)); return {}; }
  if (b.action==='player') {
    const of = async (t:string, cols:string) => ok(await db.from(t).select(cols).eq('user_id',b.id).order('id',{ascending:false}).limit(50));
    return { cards:await of('user_cards','level,characters(name)'), openings:await of('pack_openings','pack_name,created_at'), battles:await of('battles','status') };
  }
  if (b.action==='block') { ok(await db.from('profiles').update({ blocked:!!b.blocked }).eq('id',b.id)); return {}; }
  if (b.action==='upload') {
    const ext = ({ 'image/png':'png', 'image/jpeg':'jpg', 'image/webp':'webp' } as Record<string,string>)[b.type];
    if (!ext) throw new Error('Только PNG, JPEG или WebP');
    const path = `${crypto.randomUUID()}.${ext}`;
    const signed = ok(await db.storage.from('art').createSignedUploadUrl(path))!;
    return { path, token:signed.token, url:db.storage.from('art').getPublicUrl(path).data.publicUrl };
  }
  throw new Error('Неизвестное действие');
}
Deno.serve(async req => {
  if (req.method==='OPTIONS') return new Response('ok',{ headers });
  try {
    const { data } = await db.auth.getUser(req.headers.get('Authorization')?.replace('Bearer ','') ?? '');
    if (!data.user) throw new Error('Войдите в аккаунт');
    return new Response(JSON.stringify(await handle(data.user, await req.json())),{ headers });
  } catch (e) { console.error(e); return new Response(JSON.stringify({ error:(e as Error).message }),{ headers }); }
});
