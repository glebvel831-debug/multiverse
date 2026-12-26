import { useEffect, useState } from 'react';
import { game, db } from './api';
import Manage from './Manage';
const blank = { universe_id:1, name:'', rarity:'common', hp:100, atk:20, def:10, spd:10, ability_name:'', ability_text:'', image_url:'', published:false };
const starter = 'async function execute(context, api) {\n  await api.damage(context.target, 40);\n}';
export default function Admin() {
  const [t,setT] = useState('chars');
  return <><div className="filters">{[['chars','Персонажи'],['packs','Паки'],['universes','Вселенные'],['players','Игроки']].map(([id,n])=><button key={id} aria-pressed={t===id} className={t===id?'gold':''} onClick={()=>setT(id)}>{n}</button>)}</div>
    {t==='chars' ? <Characters/> : <Manage key={t} kind={t as 'packs'}/>}</>;
}
function Characters() {
  const [chars,setChars] = useState<any[]>([]), [unis,setUnis] = useState<any[]>([]), [c,setC] = useState<any>(blank);
  const [code,setCode] = useState(starter), [cd,setCd] = useState(2), [on,setOn] = useState(true), [vers,setVers] = useState<any[]>([]), [msg,setMsg] = useState(''), [q,setQ] = useState('');
  const run = async (f:()=>Promise<void>) => { setMsg(''); try { await f(); } catch (e) { setMsg((e as Error).message); } };
  const list = () => run(async()=>{ const r = await game('list'); setChars(r.chars); setUnis(r.universes); });
  useEffect(()=>{ list(); },[]);
  const load = (v:any) => { setCode(v?.code ?? starter); setCd(v?.cooldown ?? 2); setOn(v?.enabled ?? true); };
  const select = (x:any) => run(async()=>{ setC(x); setVers([]); load(null); if (x.id) { const { versions } = await game('versions',{ cid:x.id }); setVers(versions); load(versions[0]); } });
  return <><h2>Персонажи</h2><p role="status">{msg}</p>
    <input placeholder="Поиск" value={q} onChange={e=>setQ(e.target.value)}/>
    <div className="filters"><button onClick={()=>select(blank)}>Новый</button>{chars.filter(x=>x.name.toLowerCase().includes(q.toLowerCase())).map(x=><button key={x.id} aria-pressed={c.id===x.id} onClick={()=>select(x)}>{x.name}</button>)}</div>
    <div className="form">{Object.keys(blank).map(k => <label key={k}>{k}{
      k==='universe_id' ? <select value={c[k]} onChange={e=>setC({...c,[k]:+e.target.value})}>{unis.map(u=><option key={u.id} value={u.id}>{u.name}</option>)}</select> :
      k==='published' ? <input type="checkbox" checked={c[k]} onChange={e=>setC({...c,[k]:e.target.checked})}/> :
      <input value={c[k]??''} type={typeof (blank as any)[k]==='number'?'number':'text'} onChange={e=>setC({...c,[k]:typeof (blank as any)[k]==='number'?+e.target.value:e.target.value})}/>}</label>)}</div>
    <label>Картинка (PNG, JPEG, WebP) <input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{ const file=e.target.files?.[0]; if (file) run(async()=>{
      const u = await game('upload',{ type:file.type });
      const { error } = await db!.storage.from('art').uploadToSignedUrl(u.path,u.token,file); if (error) throw error;
      setC((x:any)=>({ ...x, image_url:u.url })); setMsg('Загружено. Сохраните персонажа.'); }); }}/></label>
    <button className="gold" onClick={()=>run(async()=>{ await game('save',{ char:c }); await list(); setMsg('Персонаж сохранён. Новый выберите в списке, чтобы добавить способность.'); })}>Сохранить персонажа</button>
    {c.id && <button onClick={()=>confirm(`Удалить ${c.name}?`) && run(async()=>{ await game('deleteChar',{ cid:c.id }); setC(blank); await list(); setMsg('Удалён'); })}>Удалить персонажа</button>}
    {c.id && <><h2>Способность</h2><textarea rows={8} value={code} onChange={e=>setCode(e.target.value)} spellCheck={false}/>
      <div className="filters"><label>Перезарядка <input type="number" min={0} max={9} value={cd} onChange={e=>setCd(+e.target.value)}/></label>
        <label><input type="checkbox" checked={on} onChange={e=>setOn(e.target.checked)}/> включена</label>
        <button onClick={()=>run(async()=>setMsg('Действия: '+JSON.stringify((await game('test',{ code })).result)))}>Тестировать способность</button>
        <button onClick={()=>run(async()=>setMsg((await game('battleTest',{ cid:c.id, code })).log.join('; ')))}>Тестовый бой</button>
        <button className="gold" onClick={()=>confirm('Опубликовать способность для всех?') && run(async()=>{ await game('publish',{ cid:c.id, code, cooldown:cd, enabled:on }); await select(c); setMsg('Опубликовано'); })}>Опубликовать</button></div>
      {vers.map(v=><button key={v.id} onClick={()=>load(v)}>Версия {v.id}, {new Date(v.created_at).toLocaleString('ru')}</button>)}</>}
  </>;
}
