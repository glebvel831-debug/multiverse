import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { game } from './api';
export default function Battle({ cards, onReward }: { cards:{ id:number; characters:{ id:number; name:string } }[]; onReward:()=>void }) {
  const [pick,setPick] = useState<number[]>([]), [b,setB] = useState<any>(), [target,setTarget] = useState(0), [err,setErr] = useState(''), [busy,setBusy] = useState(false);
  useEffect(()=>{ game('resume').then(r=>{ if (r.battle) setB(r.battle); }).catch(e=>setErr(e.message)); },[]);
  async function call(action:string, body:object) {
    setBusy(true); setErr('');
    try { const r = await game(action,body); setB(r); if (r.reward) onReward(); } catch (e) { setErr((e as Error).message); }
    setBusy(false);
  }
  const unique = [...new Map([...cards].sort((a:any,b:any)=>a.level-b.level).map(c=>[c.characters.id,c])).values()];
  if (!b) return <><h2>Команда из трёх</h2>{err && <p className="err">{err}</p>}
    <div className="filters">{unique.map(c => <button key={c.id} aria-pressed={pick.includes(c.id)} className={pick.includes(c.id)?'gold':''}
      onClick={()=>setPick(p => p.includes(c.id) ? p.filter(x=>x!==c.id) : [...p,c.id].slice(-3))}>{c.characters.name}</button>)}</div>
    {unique.length<3 && <p>Нужно минимум три разных персонажа. Откройте паки.</p>}
    <div className="filters"><button className="gold" disabled={busy||pick.length!==3} onClick={()=>call('start',{ cards:pick })}>Бой с ботом</button>
    <button disabled={busy||pick.length!==3} onClick={()=>call('start',{ cards:pick, pvp:true })}>Бой с командой игрока</button></div></>;
  const me = b.state.units.find((u:any)=>u.id===b.state.queue[0]);
  return <>{err && <p className="err">{err}</p>}
    {[1,0].map(side => <div className="grid" key={side}>{b.state.units.filter((u:any)=>u.side===side).map((u:any) =>
      <motion.button key={u.id+':'+u.hp} initial={false} animate={u.hp<u.max ? { x:[0,-7,7,-3,0] } : {}} className={'unit'+(me?.id===u.id?' now':'')+(target===u.id?' aim':'')} disabled={u.hp<=0||side===0} onClick={()=>setTarget(u.id)}>
        <b>{u.name}</b><progress max={u.max} value={u.hp}/><small>{u.hp}/{u.max} {u.fx.map((f:any)=>f.type).join(', ')}</small></motion.button>)}</div>)}
    {b.status==='active' && me ? <div className="filters"><span>Ходит {me.name}. Цель выбирается нажатием на врага.</span>
      <button disabled={busy} onClick={()=>call('turn',{ id:b.id, ability:false, target })}>Атаковать</button>
      <button className="gold" disabled={busy||me.wait>0} onClick={()=>call('turn',{ id:b.id, ability:true, target })}>{me.ability}{me.wait>0 && ` (через ${me.wait})`}</button></div>
      : <><h2>{b.status==='won' ? `Победа! Награда: ${b.reward} монет` : 'Поражение'}</h2><button onClick={()=>setB(undefined)}>Новый бой</button></>}
    <ul>{[...b.state.log].reverse().map((l:string,i:number)=><li key={i}>{l}</li>)}</ul></>;
}
