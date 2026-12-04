import {motion,useReducedMotion} from 'framer-motion'
import {Copy,Cpu,Database,HardDrive} from 'lucide-react'
import {binary,conceptual,type ArrayState} from './engine'
export function ArrayView({state,selected,highlightedDisk,onSelect,onFail,onBlock,speed=1,animate=true,frame=0}:{state:ArrayState;selected?:number;highlightedDisk?:number;onSelect?:(id:number)=>void;onFail?:(id:number)=>void;onBlock?:(detail:string)=>void;speed?:number;animate?:boolean;frame?:number}) {
  const reduced=useReducedMotion()
  const {disks,stripes,layout,event}=state
  return <div className="array-view">
    <div className="topology-node"><Database size={19}/> Database server</div><div className="stem"/>
    <div className="topology-node controller"><Cpu size={19}/> RAID controller</div>
    <svg className="wires" viewBox="0 0 1000 70" preserveAspectRatio="none" aria-hidden="true">
      {disks.map(d=>{
        const x=(d.id+0.5)*1000/disks.length
        const path='M500 0 V28 H'+x+' V70'
        return <g key={d.id}><path d={path} fill="none" stroke="var(--line-strong)" strokeWidth="2" vectorEffect="non-scaling-stroke"/>
          {animate&&!reduced&&event.targets.includes(d.id)&&['Write','Read','Update','Rebuild'].includes(event.operation)&&<circle key={frame+event.operation+event.detail} r="5" fill="var(--accent)" opacity="0"><set attributeName="opacity" to="1" dur={Math.max(.2,1/speed)+'s'}/><animateMotion dur={Math.max(.2,1/speed)+'s'} path={event.operation==='Read'?'M'+x+' 70 V28 H500 V0':path}/></circle>}</g>
      })}
    </svg>
    <div className="disk-grid" style={{gridTemplateColumns:'repeat('+disks.length+', minmax(88px, 1fr))'}}>
      {disks.map(d=><div key={d.id} className={'disk '+d.status.toLowerCase()+(selected===d.id?' selected':'')}>
        <button className={highlightedDisk===d.id?'disk-title walkthrough-target':'disk-title'} data-walkthrough-target={highlightedDisk===d.id?true:undefined} aria-describedby={highlightedDisk===d.id?'walkthrough-instruction':undefined} onClick={()=>onSelect?.(d.id)} onDoubleClick={()=>onFail?.(d.id)} disabled={!onSelect} aria-pressed={onSelect?selected===d.id:undefined}><HardDrive size={16}/> Disk {d.id+1}</button>
        <div className="disk-meta">{state.config.size} {state.config.unit} · {d.status}{state.config.level===10?' · Pair '+(Math.floor(d.id/2)+1):state.config.level===2?' · '+([0,1,3].includes(d.id)?'Check':'Data'):''}</div>
        <div className="disk-blocks">
          {(stripes.length?stripes:[Array(disks.length).fill(null)]).map((row,i)=>{
            const block=row[d.id];const intended=layout[i]?.[d.id]
            const label=block?.index!==undefined?String.fromCharCode(65+block.index%26)+(block.index>=26?Math.floor(block.index/26)+1:''):block?.role|| (intended?'Missing':'Empty')
            const role=block?.role
            const detail='Disk '+(d.id+1)+' · Stripe '+(i+1)+' · '+label+(block?.value!==undefined?' · '+block.value+' ('+binary(block.value,state.config.level===2?1:8)+')':block?' · symbolic':'')
            return <motion.button key={i} className={'block '+(role==='P'?'parity-p':role==='Q'||role==='H'?'parity-q':block?'data-'+((block.index??0)%4):intended?'missing':'empty')}
              title={detail} disabled={!onBlock} onClick={()=>onBlock?.(detail)} initial={animate&&!reduced&&block?{opacity:.55,y:-5}:false} animate={{opacity:1,y:0}} transition={{duration:.24/speed}}>
              {role==='M'&&<Copy size={12}/>} {label}{block?.value!==undefined&&<small>{block.value}</small>}
            </motion.button>
          })}
        </div>
      </div>)}
    </div>
    <div className="legend">
      <span><i className="data-0"/> Data</span>
      {[1,10].includes(state.config.level)&&<span><Copy size={14}/> Mirror</span>}
      {[3,4,5,6].includes(state.config.level)&&<span><i className="parity-p"/> P parity</span>}
      {state.config.level===2&&<span><i className="parity-q"/> Check bits</span>}
      {state.config.level===6&&<span><i className="parity-q"/> Q parity</span>}
    </div>
    {conceptual(state.config.level)&&<p className="note">Conceptual recovery. Parity and reconstructed values are symbolic.</p>}
  </div>
}
