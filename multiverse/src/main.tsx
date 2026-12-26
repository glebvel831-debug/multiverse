import { StrictMode, useEffect, useState, FormEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { Session } from '@supabase/supabase-js';
import { Package, Layers, History, LogOut, Coins, Shield, Swords, User, Wrench, X } from 'lucide-react';
import './styles.css';
import { db, game } from './api';
import Battle from './Battle';
import Admin from './Admin';
import Profile from './Profile';
import Reveal from './Reveal';
import { Anchor, Axe, Crown, Crosshair, Feather, Flame, Orbit, Skull, Sword, Ghost } from 'lucide-react';
const EMBLEMS = [Anchor,Axe,Crosshair,Feather,Flame,Orbit,Skull,Sword,Crown,Ghost];

type Char = { id:number; name:string; rarity:string; hp:number; atk:number; def:number; spd:number; ability_name:string; ability_text:string; image_url:string|null; universes:{name:string} };
type Own = { id:number; level:number; xp:number; characters:Char };
type Pack = { id:number; name:string; cost:number; size:number; weights:Record<string,number> };
type Opening = { id:number; pack_name:string; character_ids:number[]; created_at:string };
const RAR = ['common','uncommon','rare','epic','legendary','mythic','secret'];

function Card({ c, extra, onClick }: { c:Char; extra?:string; onClick?:()=>void }) {
  const Emblem = EMBLEMS[c.id % EMBLEMS.length] ?? Shield;
  return <button className={'card ' + c.rarity} onClick={onClick}>
    <div className="art">{c.image_url ? <img src={c.image_url} alt=""/> : <span className="emblem" style={{ ['--a' as string]:`${c.id*47%180}deg` }}><Emblem size={56} strokeWidth={1}/></span>}</div>
    <b>{c.name}</b><small>{c.universes.name}</small><span className="gems" aria-label={c.rarity}>{'◆'.repeat(RAR.indexOf(c.rarity)+1)}</span>
    <dl>{([['HP',c.hp],['ATK',c.atk],['DEF',c.def],['SPD',c.spd]] as const).map(([k,v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    {extra && <em>{extra}</em>}
  </button>;
}

function Auth() {
  const [reg,setReg] = useState(false), [msg,setMsg] = useState(''), [busy,setBusy] = useState(false);
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault(); setBusy(true);
    const f = new FormData(e.currentTarget);
    const cred = { email:String(f.get('email')), password:String(f.get('password')) };
    const { data, error } = reg ? await db!.auth.signUp(cred) : await db!.auth.signInWithPassword(cred);
    setMsg(error ? error.message : reg && !data.session ? 'Подтвердите почту по ссылке из письма.' : ''); setBusy(false);
  }
  return <form className="auth" onSubmit={submit}><h1>Multiverse</h1>
    <input name="email" type="email" placeholder="Почта" required/>
    <input name="password" type="password" placeholder="Пароль (от 6 символов)" minLength={6} required/>
    <button className="gold" disabled={busy}>{reg ? 'Создать аккаунт' : 'Войти'}</button>
    <button type="button" onClick={()=>setReg(!reg)}>{reg ? 'У меня есть аккаунт' : 'Регистрация'}</button>
    {import.meta.env.VITE_GOOGLE_AUTH==='true' && <button type="button" onClick={async()=>{ const { error } = await db!.auth.signInWithOAuth({ provider:'google', options:{ redirectTo:location.origin } }); if (error) setMsg(error.message); }}>Войти через Google</button>}
    <p role="status">{msg}</p></form>;
}

function Game({ session }: { session:Session }) {
  const [tab,setTab] = useState('packs'), [coins,setCoins] = useState<number>(), [packs,setPacks] = useState<Pack[]>([]);
  const [cards,setCards] = useState<Own[]>([]), [chars,setChars] = useState<Char[]>([]), [hist,setHist] = useState<Opening[]>([]);
  const [err,setErr] = useState(''), [busy,setBusy] = useState(false), [drop,setDrop] = useState<Char[]>([]), [shown,setShown] = useState(1);
  const [admin,setAdmin] = useState(false);
  const [fights,setFights] = useState<{id:number;status:string;created_at:string}[]>([]);
  const [view,setView] = useState<Own>(), [q,setQ] = useState(''), [rar,setRar] = useState(''), [uni,setUni] = useState(''), [sort,setSort] = useState('rarity');

  async function load() {
    const [p,k,c,all,h] = await Promise.all([
      db!.from('profiles').select('coins').eq('id',session.user.id).single(),
      db!.from('packs').select('*').order('cost'),
      db!.from('user_cards').select('id,level,xp,characters(*,universes(name))').order('id').limit(1000),
      db!.from('characters').select('*,universes(name)'),
      db!.from('pack_openings').select('*').order('id',{ascending:false}).limit(50)]);
    db!.from('battles').select('id,status,created_at').order('id',{ascending:false}).limit(50).then(r=>setFights(r.data ?? []));
    const e = p.error || k.error || c.error || all.error || h.error;
    if (e) return setErr(e.message);
    setCoins(p.data!.coins); setPacks(k.data!); setCards(c.data as unknown as Own[]); setChars(all.data as Char[]); setHist(h.data!);
  }
  useEffect(()=>{ load(); game('me').then(r=>setAdmin(r.admin)).catch(()=>{}); },[]);

  async function open(id:number) {
    setBusy(true); setErr('');
    const { data, error } = await db!.rpc('open_pack',{ p_pack:id });
    if (error) setErr(error.message);
    else {
      const res = await db!.from('characters').select('*,universes(name)').in('id',data);
      if (res.error) setErr('Карты сохранены в коллекции, но показать их не удалось.');
      else { setDrop((data as number[]).map(i => (res.data as Char[]).find(c=>c.id===i)!)); setShown(1); }
      await load();
    }
    setBusy(false);
  }
  async function daily() {
    setErr(''); const { error } = await db!.rpc('claim_daily');
    if (error) setErr(error.message); else load();
  }

  async function upgrade(o:Own) {
    setErr(''); const { error } = await db!.rpc('upgrade_card',{ p_card:o.id });
    if (error) setErr(error.message); else { setView(undefined); await load(); }
  }
  // одна плитка на персонажа, со счётчиком копий
  const owned = [...new Map([...cards].sort((a,b)=>a.level-b.level).map(o=>[o.characters.id,o])).values()]
    .filter(({characters:c}) => c.name.toLowerCase().includes(q.toLowerCase()) && (!rar||c.rarity===rar) && (!uni||c.universes.name===uni))
    .sort((a,b) => { const x=a.characters, y=b.characters;
      return sort==='rarity' ? RAR.indexOf(y.rarity)-RAR.indexOf(x.rarity) : y[sort as 'hp']-x[sort as 'hp']; });

  return <div className="shell">
    <nav>{([['packs','Паки',Package],['cards','Коллекция',Layers],['battle','Бой',Swords],['history','История',History],['profile','Профиль',User],...(admin?[['admin','Админ',Wrench] as const]:[])] as const).map(([id,label,I]) =>
      <button key={id} aria-current={tab===id} onClick={()=>setTab(id)}><I size={20}/>{label}</button>)}
      <button onClick={()=>db!.auth.signOut()}><LogOut size={20}/>Выйти</button></nav>
    <main>
      <header><span><Coins size={18}/> {coins ?? '…'}</span><button onClick={daily}>Получить 200 монет за день</button></header>
      {err && <p className="err" role="alert">{err}</p>}
      {tab==='packs' && <div className="list">{packs.map(p => { const sum = Object.values(p.weights).reduce((a,b)=>a+b,0);
        return <section key={p.id}><h2>{p.name}</h2><p>{p.size} карты. {Object.entries(p.weights).map(([r,w])=>`${r} ${+(w/sum*100).toFixed(2)}%`).join(', ')}</p>
          <button className="gold" disabled={busy || (coins??0)<p.cost} onClick={()=>open(p.id)}>Открыть за {p.cost}</button></section>; })}</div>}
      {tab==='cards' && <><div className="filters">
        <input placeholder="Поиск по имени" value={q} onChange={e=>setQ(e.target.value)}/>
        <select value={rar} onChange={e=>setRar(e.target.value)}><option value="">Все редкости</option>{RAR.map(r=><option key={r}>{r}</option>)}</select>
        <select value={uni} onChange={e=>setUni(e.target.value)}><option value="">Все вселенные</option>{[...new Set(cards.map(o=>o.characters.universes.name))].map(u=><option key={u}>{u}</option>)}</select>
        <select value={sort} onChange={e=>setSort(e.target.value)}><option value="rarity">По редкости</option><option value="hp">По HP</option><option value="atk">По атаке</option><option value="def">По защите</option><option value="spd">По скорости</option></select></div>
        {!owned.length && <p>{cards.length ? 'Ничего не найдено.' : 'Коллекция пуста. Откройте первый пак.'}</p>}
        <div className="grid">{owned.map(o => <Card key={o.id} c={o.characters} extra={`Уровень ${o.level}, копий: ${cards.filter(x=>x.characters.id===o.characters.id).length}`} onClick={()=>setView(o)}/>)}</div></>}
      {tab==='battle' && <Battle cards={cards} onReward={load}/>}
      {tab==='admin' && admin && <Admin/>}
      {tab==='profile' && <Profile id={session.user.id} cards={cards.length}/>}
      {tab==='history' && <section><h2>Бои</h2>{fights.length ? fights.map(f=><p key={f.id}>{new Date(f.created_at).toLocaleString('ru')}: {({won:'победа',lost:'поражение',left:'прерван',active:'не окончен'} as Record<string,string>)[f.status]}</p>) : <p>Боёв пока нет.</p>}</section>}
      {tab==='history' && (hist.length ? hist.map(h => <section key={h.id}><b>{h.pack_name}</b> <small>{new Date(h.created_at).toLocaleString('ru')}</small>
        <p>{h.character_ids.map(i=>chars.find(c=>c.id===i)?.name ?? 'Скрытая карта').join(', ')}</p></section>) : <p>Вы ещё не открывали паки.</p>)}
    </main>
    {(view || drop.length>0) && <div className="modal" role="dialog">
      <button aria-label="Закрыть" onClick={()=>{setView(undefined);setDrop([])}}><X/></button>
      {view ? <><Card c={view.characters}/><h2>{view.characters.ability_name}</h2><p>{view.characters.ability_text}</p>
        {err && <p className="err">{err}</p>}<p>Уровень {view.level}. В бою каждый уровень даёт +5% к характеристикам.</p>
        {view.level<10 && <button className="gold" onClick={()=>upgrade(view)}>Улучшить за {view.level*100}</button>}</> :
        <Reveal rarity={drop[shown-1].rarity} index={shown-1} total={drop.length} onNext={()=>setShown(shown+1)}><Card c={drop[shown-1]}/></Reveal>}
    </div>}
  </div>;
}

function App() {
  const [s,setS] = useState<Session|null>();
  useEffect(()=>{ if (!db) return; const { data } = db.auth.onAuthStateChange((_e,x)=>setS(x)); return ()=>data.subscription.unsubscribe(); },[]);
  if (!db) return <p className="auth">Задайте VITE_SUPABASE_URL и VITE_SUPABASE_ANON_KEY (см. DEPLOY.md).</p>;
  return s ? <Game key={s.user.id} session={s}/> : s===null ? <Auth/> : <p className="auth">Загрузка…</p>;
}
createRoot(document.getElementById('root')!).render(<StrictMode><App/></StrictMode>);
