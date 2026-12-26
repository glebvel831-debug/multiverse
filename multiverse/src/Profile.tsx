import { useEffect, useState } from 'react';
import { db } from './api';
export default function Profile({ id, cards }: { id:string; cards:number }) {
  const [p,setP] = useState<any>(), [a,setA] = useState<any[]>([]), [wins,setWins] = useState(0), [name,setName] = useState(''), [msg,setMsg] = useState('');
  async function load() {
    const c = await db!.rpc('check_achievements');
    const [pr,ac,w] = await Promise.all([db!.from('profiles').select('nickname,xp').eq('id',id).single(), db!.from('achievements').select('*'),
      db!.from('battles').select('id',{ count:'exact', head:true }).eq('status','won')]);
    const e = c.error || pr.error || ac.error || w.error;
    if (e) return setMsg(e.message);
    setP(pr.data); setName(pr.data!.nickname ?? ''); setA(ac.data!); setWins(w.count ?? 0);
  }
  useEffect(()=>{ load(); },[]);
  if (!p) return <p>{msg || 'Загрузка…'}</p>;
  return <><h2>{p.nickname ?? 'Без никнейма'}</h2><p>Уровень {1+Math.floor(p.xp/100)}, опыт {p.xp%100}/100. Карт: {cards}. Побед: {wins}.</p>
    <div className="filters"><input value={name} maxLength={20} placeholder="Никнейм, 3–20 символов" onChange={e=>setName(e.target.value)}/>
      <button className="gold" disabled={name.trim().length<3} onClick={async()=>{ const { error } = await db!.rpc('set_nickname',{ p_name:name }); setMsg(error?.message ?? 'Никнейм сохранён'); if (!error) load(); }}>Сохранить</button></div>
    <p role="status">{msg}</p><h2>Достижения</h2>{a.length ? a.map(x=><p key={x.code}>{x.code}</p>) : <p>Откройте пак, чтобы получить первое.</p>}</>;
}
