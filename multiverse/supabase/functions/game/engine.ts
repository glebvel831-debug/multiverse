export type Fx = { type:string; duration:number; value:number };
export type Unit = { id:number; side:number; cid:number; name:string; hp:number; max:number; atk:number; def:number; spd:number; ability:string; code:string; cooldown:number; wait:number; fx:Fx[] };
export type State = { units:Unit[]; queue:number[]; log:string[]; extra?:number };
const TYPES = ['stun','atkUp','defDown','counter','guard','extraTurn'];
const num = (v:unknown,max:number) => Math.min(max,Math.max(0,Math.round(Number(v)||0)));

// Код способности работает внутри QuickJS: без сети, файлов и секретов. Наружу выходит только список действий.
export function sandbox(qjs:any, code:string, context:unknown): any[] {
  if (code.length>4000) throw new Error('Код длиннее 4000 символов');
  const rt = qjs.newRuntime(); rt.setMemoryLimit(8<<20); rt.setMaxStackSize(256<<10);
  const end = Date.now()+100; rt.setInterruptHandler(()=>Date.now()>end);
  const vm = rt.newContext();
  const run = (src:string) => { const r = vm.evalCode(src);
    if (r.error) { const e = vm.dump(r.error); r.error.dispose(); throw new Error(e?.message ?? String(e)); }
    const v = vm.dump(r.value); r.value.dispose(); return v; };
  try {
    run(`var __a=[],__e='';const api={damage(t,v){__a.push(['damage',t.id,v])},heal(t,v){__a.push(['heal',t.id,v])},applyEffect(t,e){__a.push(['effect',t.id,e])}};
${code}
Promise.resolve(execute(${JSON.stringify(context)},api)).catch(e=>{__e=String(e)});0`);
    const jobs = rt.executePendingJobs(1000);
    if (jobs.error) { jobs.error.dispose(); throw new Error('Превышен лимит выполнения'); }
    const err = run('__e'); if (err) throw new Error(err);
    const out = run('JSON.stringify(__a.slice(0,20))');
    if (out.length>5000) throw new Error('Слишком большой результат');
    return JSON.parse(out);
  } finally { vm.dispose(); rt.dispose(); }
}
const has = (u:Unit,t:string) => u.fx.find(f=>f.type===t);
const alive = (s:State,side:number) => s.units.filter(u=>u.side===side && u.hp>0);
export const winner = (s:State) => !alive(s,1).length ? 'won' : !alive(s,0).length ? 'lost' : null;

function hit(s:State, from:Unit, to:Unit, amount:number, counter=true) {
  const g = has(to,'guard'), guard = g && s.units.find(u=>u.id===g.value && u.hp>0);
  const t = guard || to;
  const dmg = Math.max(1, amount - Math.round(Math.max(0,t.def-(has(t,'defDown')?.value??0))/2));
  t.hp = Math.max(0,t.hp-dmg); s.log.push(`${from.name} → ${t.name}: ${dmg} урона`);
  if (counter && t.hp>0 && has(t,'counter')) hit(s,t,from,Math.round(t.atk/2),false);
}
export function act(qjs:any, s:State, u:Unit, ability:boolean, targetId?:number) {
  const foes = alive(s,1-u.side), mates = alive(s,u.side);
  const target = foes.find(f=>f.id===targetId) ?? foes[0];
  const ally = [...mates].sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];
  const atk = u.atk + (has(u,'atkUp')?.value??0);
  let used = false;
  if (ability && u.code && !u.wait) try {
    const view = ({code,fx,...x}:Unit) => x;
    const list = sandbox(qjs,u.code,{ self:{...view(u),atk}, target:view(target), ally:view(ally), enemies:foes.map(view), allies:mates.map(view) });
    s.log.push(`${u.name}: «${u.ability}»`);
    for (const [kind,id,v] of list) {
      const t = s.units.find(x=>x.id===id && x.hp>0); if (!t) continue;
      if (kind==='damage' && t.side!==u.side) hit(s,u,t,num(v,200));
      if (kind==='heal' && t.side===u.side) t.hp = Math.min(t.max,t.hp+num(v,100));
      if (kind==='effect' && TYPES.includes(v?.type)) t.fx = [...t.fx.filter(f=>f.type!==v.type), { type:v.type, duration:num(v.duration,3)||1, value:v.type==='guard'?u.id:num(v.value,30) }];
    }
    u.wait = u.cooldown+1; used = true;
  } catch (e) { console.error('ability',u.cid,e); s.log.push(`${u.name}: способность дала сбой`); }
  if (!used) hit(s,u,target,atk);
}
function endTurn(u:Unit) { u.wait = Math.max(0,u.wait-1); u.fx = u.fx.filter(f=>f.type==='stun' || --f.duration>0); }
function finish(s:State, u:Unit) {
  const again = has(u,'extraTurn') && s.extra!==u.id && u.hp>0;
  u.fx = u.fx.filter(f=>f.type!=='extraTurn'); endTurn(u);
  s.extra = again ? u.id : undefined;
  if (again) { s.queue.unshift(u.id); s.log.push(`${u.name} получает ещё один ход`); }
}
// Ходит за бота и оглушённых, пока не настанет очередь игрока
export function advance(qjs:any, s:State) {
  for (let i=0; i<200 && !winner(s); i++) {
    if (!s.queue.length) s.queue = s.units.filter(u=>u.hp>0).sort((a,b)=>b.spd-a.spd).map(u=>u.id);
    const u = s.units.find(x=>x.id===s.queue[0])!;
    const stun = has(u,'stun');
    if (u.hp>0 && !stun && u.side===0) return;
    s.queue.shift();
    if (u.hp<=0) continue;
    if (stun) { s.log.push(`${u.name} пропускает ход`); if (--stun.duration<=0) u.fx = u.fx.filter(f=>f!==stun); }
    else act(qjs,s,u,true);
    finish(s,u);
  }
}
export function turn(qjs:any, s:State, ability:boolean, target:number) {
  const id = s.queue.shift(); const u = s.units.find(x=>x.id===id)!;
  act(qjs,s,u,ability,target); finish(s,u); advance(qjs,s); s.log = s.log.slice(-30);
}
