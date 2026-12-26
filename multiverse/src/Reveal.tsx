import { useState, ReactNode } from 'react';
import { motion, MotionConfig } from 'framer-motion';
import { Package } from 'lucide-react';
export default function Reveal({ rarity, index, total, onNext, children }: { rarity:string; index:number; total:number; onNext:()=>void; children:ReactNode }) {
  const [sealed,setSealed] = useState(true);
  const high = ['legendary','mythic','secret'].includes(rarity);
  return <MotionConfig reducedMotion="user">{sealed
    ? <motion.button className="pack" aria-label="Вскрыть пак" onClick={()=>setSealed(false)} animate={{ rotate:[0,-3,3,-2,0] }} transition={{ repeat:Infinity, repeatDelay:1, duration:.5 }}><Package size={72} strokeWidth={1}/><span>Вскрыть пак</span></motion.button>
    : <><p>{index+1} из {total}</p>
      <motion.div key={index} className={'reveal '+rarity} initial={{ rotateY:180, scale:high?.4:.85, opacity:0 }} animate={{ rotateY:0, scale:1, opacity:1 }} transition={{ duration:high?1.3:.45, ease:'easeOut' }}>
        {children}{high && <motion.i className="shine" initial={{ x:'-120%' }} animate={{ x:'220%' }} transition={{ delay:1, duration:.9 }}/>}
      </motion.div>
      {index+1<total && <button className="gold" onClick={onNext}>Следующая карта</button>}</>}
  </MotionConfig>;
}
