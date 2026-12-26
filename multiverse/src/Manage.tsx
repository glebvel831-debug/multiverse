import { useEffect, useState } from 'react';
import { game } from './api';
const RAR = '{"common":60,"uncommon":25,"rare":10,"epic":5}';
const BLANK:Record<string,any> = {
  packs:{ name:'', cost:100, size:3, weights:RAR, enabled:false, universe_id:'', character_ids:'', starts_at:'', ends_at:'' },
  universes:{ name:'', description:'', image_url:'', enabled:true } };
export default function Manage({ kind }: { kind:'packs'|'universes'|'players' }) {
  const [rows,setRows] = useState<any[]>([]), [f,setF] = useState<any>(), [info,setInfo] = useState<any>(), [msg,setMsg] = useState('');
  const run = async (fn:()=>Promise<void>) => { setMsg(''); try { await fn(); } catch (e) { setMsg((e as Error).message); } };
  const load = () => run(async()=>setRows((await game('rows',{ kind })).rows));
  useEffect(()=>{ load(); },[]);
  if (kind==='players') return <><p role="status">{msg}</p>{rows.map(p => <section key={p.id}><b>{p.email}</b> <small>{p.coins} монет{p.blocked && ', заблокирован'}</small>
    <div className="filters"><button onClick={()=>run(async()=>setInfo({ id:p.id, ...await game('player',{ id:p.id }) }))}>Коллекция и история</button>
      <button onClick={()=>confirm(`${p.blocked?'Разблокировать':'Заблокировать'} ${p.email}?`) && run(async()=>{ await game('block',{ id:p.id, blocked:!p.blocked }); await load(); })}>{p.blocked?'Разблокировать':'Заблокировать'}</button></div>
    {info?.id===p.id && <><p>Карты: {info.cards.map((c:any)=>`${c.characters.name} (ур. ${c.level})`).join(', ') || 'нет'}</p>
      <p>Паки: {info.openings.map((o:any)=>`${o.pack_name}, ${new Date(o.created_at).toLocaleString('ru')}`).join('; ') || 'нет'}</p>
      <p>Бои: {info.battles.map((b:any)=>b.status).join(', ') || 'нет'}</p></>}</section>)}</>;
  return <><p role="status">{msg}</p><div className="filters"><button onClick={()=>setF(BLANK[kind])}>Новая запись</button>
    {rows.map(r => <button key={r.id} onClick={()=>setF({ ...r, weights:JSON.stringify(r.weights), character_ids:r.character_ids?.join(',') ?? '' })}>{r.name}</button>)}</div>
    {f && <><div className="form">{Object.keys(BLANK[kind]).map(k => <label key={k}>{k}{typeof BLANK[kind][k]==='boolean'
      ? <input type="checkbox" checked={f[k]} onChange={e=>setF({...f,[k]:e.target.checked})}/>
      : <input value={f[k] ?? ''} onChange={e=>setF({...f,[k]:e.target.value})}/>}</label>)}</div>
      {kind==='packs' && <p>Пустые universe_id и character_ids: без ограничений. ID персонажей через запятую. Даты события в виде 2027-01-01T00:00Z.</p>}
      <button className="gold" onClick={()=>run(async()=>{ const row = Object.fromEntries(['id',...Object.keys(BLANK[kind])].filter(k=>f[k]!==undefined).map(k=>[k,f[k]])); await game('saveRow',{ kind, row }); setF(undefined); await load(); setMsg('Сохранено'); })}>Сохранить</button>
      {kind==='packs' && f.id && <button onClick={()=>confirm('Удалить пак?') && run(async()=>{ await game('deletePack',{ id:f.id }); setF(undefined); await load(); })}>Удалить</button>}</>}
  </>;
}
