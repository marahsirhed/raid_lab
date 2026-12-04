import {useEffect,useState} from 'react'
import {motion,useReducedMotion} from 'framer-motion'
import {ArrowRight,BookOpen,Check,ChevronLeft,ChevronRight,Copy,Cpu,Database,FlaskConical,HardDrive,Layers,Play,Server,ShieldCheck} from 'lucide-react'
import {lessons,raid,review,type Question} from './content'
import {capacity,configFor,fail,initialize,isSimulatorLevel,levels,min,read,rebuildStep,replace,status,validate,write,type RAIDLevel,type SimulatorLevel} from './engine'
import {Parity} from './Parity'
import {ArrayView} from './visuals'
export function Quiz({question,onCorrect}:{question:Question;onCorrect?:()=>void}){
  const [choice,setChoice]=useState<number>()
  return <div className="quiz"><h4>{question.prompt}</h4><div className="actions">{question.options.map((option,i)=><button key={option} aria-pressed={choice===i} className={choice===i?(i===question.answer?'right':'wrong'):''} onClick={()=>{setChoice(i);if(i===question.answer)onCorrect?.()}}>{option}</button>)}</div>{choice!==undefined&&<p role="status"><b>{choice===question.answer?'Correct.':'Try again.'}</b> {question.why}</p>}</div>
}
const activities=[
  {title:'Follow a database request',start:'Click Trace a read. Then turn on Page already in memory and try again.',watch:'The second read stops at the buffer. It can use RAM instead of reaching a disk.',tone:'blue',icon:Database},
  {title:'Lose the only copy',start:'Store Page A, then take the disk offline and try reading the page.',watch:'The database still runs, but it cannot reach the only stored copy.',tone:'rose',icon:HardDrive},
  {title:'Write to one logical volume',start:'Send one write. Select a colored block to see where it landed.',watch:'The database sees one volume. The controller places the blocks across physical disks.',tone:'violet',icon:Cpu},
  {title:'Race a single disk against four',start:'Play a transfer on one disk. Switch to four striped disks and play again.',watch:'The same eight blocks take eight rounds on one disk and two on four disks in this example.',tone:'blue',icon:Layers},
  {title:'Read from a surviving copy',start:'Write the copies. Choose a disk, take it offline, then read the remaining copy.',watch:'Both disks normally hold the same values. One surviving copy is enough to read the data.',tone:'green',icon:Copy},
  {title:'Recover a missing value with XOR',start:'Calculate XOR, then hide A and try recovering it. Repeat with both values hidden.',watch:'One missing value has a unique answer. Two missing values can produce the same parity.',tone:'amber',icon:ShieldCheck},
  {title:'Test different disk layouts',start:'Start with RAID 5 and fail Disk 1. Switch to RAID 0 and try the same failure.',watch:'RAID 5 can rebuild one missing disk using parity. RAID 0 has no recovery information.',tone:'violet',icon:HardDrive},
  {title:'Compare space and protection',start:'Change the disk count and compare the capacity bars. Then choose a layout for a workload.',watch:'Copies and parity use some space to protect against disk failure.',tone:'blue',icon:Layers},
  {title:'Choose the right recovery method',start:'Pick an incident, then select a recovery method below the diagram.',watch:'A disk failure and an accidental deletion need different recovery methods.',tone:'green',icon:ShieldCheck},
]
function StoragePath() {
  const nodes=[{label:'SQL request',detail:'Ask for a page',icon:Server},{label:'Memory buffer',detail:'Check for the page',icon:Layers},{label:'RAID controller',detail:'Route the request',icon:Cpu},{label:'Physical disks',detail:'Read or save the page',icon:HardDrive}]
  const [step,setStep]=useState(-1)
  const [job,setJob]=useState('')
  const [cache,setCache]=useState(false)
  const [playing,setPlaying]=useState(false)
  const reduced=useReducedMotion()
  const end=job==='Read'&&cache?1:3
  useEffect(()=>{
    if(!playing||step>=end)return
    const timer=window.setTimeout(()=>setStep(step+1),reduced?50:480)
    return ()=>window.clearTimeout(timer)
  },[step,end,playing,reduced])
  function start(operation:string){setJob(operation);setStep(0);setPlaying(true)}
  return <div><div className="flow-board">{nodes.map(({label,detail,icon:Icon},i)=><div key={label} className={'flow-node '+(step===i?'current':step>i?'visited':'')}>
    <Icon size={23}/><strong>{label}</strong><small>{detail}</small>{step===i&&<motion.span className="request-indicator" layoutId={reduced?undefined:'storage-request'}/>}
  </div>)}</div>
  <div className="actions lab-controls"><button className="primary" onClick={()=>start('Read')}><Play size={15}/> Trace a read</button><button onClick={()=>start('Write')}>Trace a write</button><label className="check"><input type="checkbox" checked={cache} onChange={e=>{setCache(e.target.checked);setStep(-1);setPlaying(false)}}/> Page already in memory</label></div>
  <p className="note" aria-live="polite">{step<0?'Ready to trace a request.':step<end?job+' · '+nodes[step].label:cache&&job==='Read'?'Buffer hit. The page can be read from RAM.':job==='Write'?'The page was saved to persistent storage.':'The controller retrieves the page from persistent storage.'}</p></div>
}
function SingleDisk(){
  const [stored,setStored]=useState(false)
  const [offline,setOffline]=useState(false)
  const [message,setMessage]=useState('Store a page to begin.')
  const reduced=useReducedMotion()
  return <><div className="path-nodes"><div><Server size={20}/> Database server</div><motion.div key={message} initial={reduced?false:{scale:.94,opacity:.65}} animate={{scale:1,opacity:1}} className={offline?'wrong':'current'}><HardDrive size={19}/> Disk 1 · {offline?'Failed':stored?'Page A':'Empty'}</motion.div></div><div className="actions">
  <button className="primary" disabled={offline||stored} onClick={()=>{setStored(true);setMessage('Page A written.')}}>Store Page A</button><button className="danger-action" disabled={offline||!stored} onClick={()=>{setOffline(true);setStored(false);setMessage('The disk failed. Its page is unavailable.')}}>Take the disk offline</button>
  <button disabled={!stored&&!offline} onClick={()=>setMessage(offline?'Read failed. The single disk is offline.':'Page A retrieved.')}>Try reading Page A</button><button onClick={()=>{setStored(false);setOffline(false);setMessage('Disk reset.')}}>Reset disk</button></div><p className="note" role="status">{message}</p></>
}
const preview=(level:RAIDLevel)=>write(initialize(configFor(level)),level===2?[1,0,1,1,0,0,1,0]:[10,12,3,25,18,7,34,56])
function ControllerLesson(){
  const [state,setState]=useState(()=>initialize(configFor(5)))
  const [frame,setFrame]=useState(0)
  const [detail,setDetail]=useState('')
  return <>
    <div className="actions"><button className="primary" onClick={()=>{setState(preview(5));setFrame(n=>n+1);setDetail('The controller split one logical write across four disks.')}}>Send a write</button>
      <button disabled={!state.stripes.length} onClick={()=>{setState(read(state));setFrame(n=>n+1);setDetail('The database received one logical dataset.')}}>Read logical volume</button>
      <button onClick={()=>{setState(initialize(configFor(5)));setDetail('')}}>Clear</button></div>
    <div className="diagram-scroll"><div className="lesson-array"><ArrayView state={state} frame={frame} onBlock={setDetail}/></div></div>
    <p className="note" role="status">{detail||'Select Send a write to place the blocks.'}</p>
  </>
}
function StripeLesson(){
  const [striped,setStriped]=useState(false)
  const [step,setStep]=useState(0)
  const [playing,setPlaying]=useState(false)
  const reduced=useReducedMotion()
  const rounds=striped?2:8
  const blocks=[...'ABCDEFGH']
  const blockTile=(label:string)=><motion.span key={label} layoutId={reduced?undefined:'transfer-'+label} className={'block data-'+((label.charCodeAt(0)-65)%4)}>{label}</motion.span>
  useEffect(()=>{
    if(!playing)return
    if(step===rounds){setPlaying(false);return}
    const timer=window.setTimeout(()=>setStep(step+1),reduced?55:340)
    return ()=>window.clearTimeout(timer)
  },[playing,step,rounds,reduced])
  return <><div className="actions"><button aria-pressed={!striped} onClick={()=>{setStriped(false);setPlaying(false);setStep(0)}}>One disk</button><button aria-pressed={striped} onClick={()=>{setStriped(true);setPlaying(false);setStep(0)}}>Four striped disks</button><button className="primary" disabled={playing} onClick={()=>{setStep(0);setPlaying(true)}}><Play size={15}/> Play transfer</button><button disabled={playing||step===rounds} onClick={()=>setStep(step+1)}>Advance one round</button></div>
  <div className="transfer-track" aria-hidden="true"><i style={{width:step/rounds*100+'%'}}/></div>
  <div className="stripe-source"><b>Waiting to transfer</b><div className="stripe-preview">{blocks.slice(step*(striped?4:1)).map(blockTile)}</div></div>
  <div className="path-nodes stripe-targets">{Array.from({length:striped?4:1},(_,i)=><div key={i}><b><HardDrive size={15}/> Disk {i+1}</b><div className="stripe-preview">{blocks.filter((_,j)=>!striped||j%4===i).map((x,j)=>j<step?blockTile(x):<span key={x} className="block empty" aria-hidden="true">·</span>)}</div></div>)}</div>
  <p className="note" role="status">{step} of {rounds} transfer rounds. {step===rounds?'All eight blocks arrived.':striped?'Four blocks move each round.':'One block moves each round.'}</p></>
}
function MirrorLesson(){
  const [state,setState]=useState(()=>initialize(configFor(1)))
  const [selected,setSelected]=useState(0)
  const [frame,setFrame]=useState(0)
  return <><div className="diagram-scroll"><ArrayView state={state} selected={selected} onSelect={setSelected} frame={frame}/></div><div className="actions">
    <button className="primary" disabled={status(state)!=='Healthy'} onClick={()=>{setState(write(initialize(configFor(1)),[10,12,3]));setFrame(n=>n+1)}}><Copy size={15}/> Write both copies</button><button className="danger-action" disabled={!state.stripes.length||state.disks[selected].status==='Failed'} onClick={()=>setState(fail(state,selected))}>Take Disk {selected+1} offline</button>
    <button disabled={!state.stripes.length||status(state)==='Failed'} onClick={()=>{setState(read(state));setFrame(n=>n+1)}}>Read an available copy</button><button disabled={state.disks[selected].status!=='Failed'} onClick={()=>setState(replace(state,selected))}>Replace Disk {selected+1}</button>
    <button disabled={status(state)!=='Rebuilding'} onClick={()=>setState(rebuildStep(state))}>Copy the next block</button><button onClick={()=>setState(initialize(configFor(1)))}>Reset mirrors</button></div><p className="note" role="status">{state.event.operation==='Initialize'?'Both disks are empty.':state.event.operation==='Write'?'Both disks now hold 10, 12, and 3.':state.event.detail}</p></>
}
function LevelLesson({open}:{open:(level:SimulatorLevel)=>void}){
  const [level,setLevel]=useState<RAIDLevel>(5)
  const [state,setState]=useState(()=>preview(5))
  const info=raid[level]
  return <><div className="actions">{levels.map(l=><button key={l} aria-pressed={level===l} onClick={()=>{setLevel(l);setState(preview(l))}}>RAID {l}</button>)}</div>
    <h4>RAID {level} · {info.name}</h4>
    <div className="diagram-scroll"><div key={level} style={{minWidth:state.config.count*92}}><ArrayView state={state}/></div></div>
    <div className="actions"><button className="danger-action" disabled={state.disks[0].status==='Failed'} onClick={()=>setState(fail(state,0))}>Fail disk 1</button><button disabled={status(state)==='Healthy'||status(state)==='Failed'} onClick={()=>setState(state.disks[0].status==='Failed'?replace(state,0):rebuildStep(state))}>{state.disks[0].status==='Failed'?'Replace disk':'Rebuild next stripe'}</button><button onClick={()=>setState(preview(level))}>Reset layout</button></div>
    {isSimulatorLevel(level)&&<a className="sim-link" href="#simulator" onClick={e=>{e.preventDefault();open(level)}}>Open RAID {level} in simulator <ArrowRight size={15}/></a>}
    <p role="status">{status(state)} · {status(state)==='Healthy'?info.fault:state.event.detail}</p>
    <details><summary>Layout details</summary><p>{info.description}</p><dl className="level-facts"><div><dt>Disks and capacity</dt><dd>{min[level]} minimum in this lab · {info.formula}</dd></div><div><dt>Read path</dt><dd>{info.read}</dd></div><div><dt>Write path</dt><dd>{info.write}</dd></div><div><dt>Recovery</dt><dd>{info.recovery}</dd></div><div><dt>Application</dt><dd>{info.use}</dd></div></dl></details></>
}
const cases:Question[]=[
 {prompt:'Banking transaction database with a low-latency write target',options:['RAID 0','RAID 10','RAID 4'],answer:1,why:'Mirrored pairs avoid parity updates. A small deployment may use RAID 1.'},
 {prompt:'E-commerce database with mixed reads and frequent writes',options:['RAID 10','RAID 0','RAID 2'],answer:0,why:'Mirrored pairs handle mixed traffic. Read-heavy deployments may also evaluate RAID 5 or 6.'},
 {prompt:'Read-heavy application requiring single-disk recovery and capacity efficiency',options:['RAID 0','RAID 5','RAID 1'],answer:1,why:'RAID 5 spreads reads and reserves one disk equivalent. RAID 6 adds a second failure margin.'},
 {prompt:'Large archive requiring survival of any two disk failures',options:['RAID 5','RAID 6','RAID 10'],answer:1,why:'RAID 6 covers any two disk losses. Separate backups remain important.'},
 {prompt:'Recreatable temporary high-throughput workspace',options:['RAID 0','RAID 4','RAID 1'],answer:0,why:'Striping uses all capacity and enables parallel I/O. Use a redundant level if the data cannot be recreated.'},
 {prompt:'Write-intensive database needing redundancy',options:['RAID 4','RAID 0','RAID 10'],answer:2,why:'RAID 10 avoids parity read-modify-write. A smaller workload could fit a two-disk mirror.'},
]
function Comparison(){
  const [count,setCount]=useState(4)
  const [scenario,setScenario]=useState(0)
  return <><div className="comparison-controls"><label>Number of disks<input type="range" value={count} min={2} max={12} onChange={e=>setCount(+e.target.value)}/></label><strong>{count} disks × {configFor(5).size} TB each</strong></div>
  <div className="diagram-scroll"><table><thead><tr>{['Level','Min.','Usable capacity','Fault tolerance'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{levels.map(level=>{
    const c={...configFor(level),count};const a=capacity(c);const info=raid[level]
    return <tr key={level}><th>RAID {level}</th><td>{min[level]}</td><td>{validate(c)?'Incompatible':<>{a.usable} TB · {a.efficiency.toFixed(1)}%<div className="capacity-bar comparison-bar" aria-hidden="true"><i style={{width:a.efficiency+'%'}}/></div></>}</td><td>{info.fault}</td></tr>
  })}</tbody></table></div>
  <label>Workload decision<select value={scenario} onChange={e=>setScenario(+e.target.value)}>{cases.map((c,i)=><option value={i} key={c.prompt}>{c.prompt}</option>)}</select></label><Quiz key={scenario} question={cases[scenario]}/></>
}
const incidents=[
  {label:'Disk fails',state:'One disk offline',method:'RAID rebuild',result:'RAID 5 rebuilds the missing disk from surviving blocks.'},
  {label:'Table deleted',state:'Deletion on all members',method:'Restore backup',result:'Restore an earlier backup and use retained logs for point-in-time recovery.'},
  {label:'Power lost',state:'Transaction interrupted',method:'Recover transactions',result:'The database uses its transaction log to recover committed work and roll back incomplete changes.'},
] as const
const methods=['RAID rebuild','Restore backup','Recover transactions'] as const
function RecoveryLesson(){
  const [incident,setIncident]=useState(0)
  const [choice,setChoice]=useState<(typeof methods)[number]>()
  const reduced=useReducedMotion()
  const active=incidents[incident]
  const solved=choice===active.method
  return <>
    <div className="actions">{incidents.map((item,i)=><button key={item.label} aria-pressed={i===incident} onClick={()=>{setIncident(i);setChoice(undefined)}}>{item.label}</button>)}</div>
    <div className="path-nodes"><div><Server size={19}/> Database</div><motion.div key={active.label+solved} className={solved?'right':'wrong'} initial={reduced?false:{opacity:.35,x:8}} animate={{opacity:1,x:0}}>{solved?'Recovery path selected':active.state}</motion.div></div>
    <div className="actions">{methods.map(method=><button key={method} aria-pressed={choice===method} onClick={()=>setChoice(method)}>{method}</button>)}</div>
    <p className="note" role="status">{solved?active.result:choice?'Try another recovery method for this incident.':'Which action addresses this incident?'}</p>
  </>
}
export function Learn({lesson,select,complete,mark,open}:{lesson:number;select:(n:number)=>void;complete:number[];mark:(i:number)=>void;open:(level:SimulatorLevel)=>void}){
  const [reviewIndex,setReviewIndex]=useState(0)
  const reduced=useReducedMotion()
  const current=lessons[lesson]
  const activity=activities[lesson]
  const ActivityIcon=activity?.icon
  const level=current?.level
  return <><div className="section-heading"><div><h2>Learn RAID</h2><p>Try the activity, check what happened, then answer one question.</p></div></div>
    <div className="learn-grid">
    <aside className="panel lesson-nav"><h3><BookOpen size={19}/> Lessons</h3>{lessons.map((l,i)=><button key={l.title} className={lesson===i?'active':''} aria-current={lesson===i?'step':undefined} onClick={()=>select(i)}><span>{complete.includes(i)?<Check size={16}/>:i+1}</span>{l.title}</button>)}<button className={lesson===9?'active':''} onClick={()=>select(9)}><span><Check size={16}/></span>Final review</button></aside>
    <motion.article className="panel lesson" key={lesson} initial={reduced?false:{opacity:.45,y:8}} animate={{opacity:1,y:0}} transition={{duration:reduced?0:.25}}>{current?<><div className="eyebrow">Lesson {lesson+1} of {lessons.length}</div><h3>{current.title}</h3><p>{current.text}</p>
    <section className={'lesson-interaction activity-card '+activity.tone} aria-label={activity.title}>
      <div className="activity-heading">{ActivityIcon&&<ActivityIcon size={22}/>}<h4>{activity.title}</h4></div><p className="activity-instruction">{activity.start}</p>
      {lesson===0?<StoragePath/>:lesson===1?<SingleDisk/>:lesson===2?<ControllerLesson/>:lesson===3?<StripeLesson/>:lesson===4?<MirrorLesson/>:lesson===5?<Parity/>:lesson===6?<LevelLesson open={open}/>:lesson===7?<Comparison/>:<RecoveryLesson/>}
      <details className="activity-watch"><summary>What should I notice?</summary><p>{activity.watch}</p></details>
    </section>
    <section className="knowledge-card"><h4 className="knowledge-title"><Check size={17}/> Quick check</h4><Quiz question={current.question} onCorrect={()=>mark(lesson)}/></section>
    {level!==undefined&&<a className="sim-link" href="#simulator" onClick={e=>{e.preventDefault();open(level)}}><FlaskConical size={16}/> Continue in the full simulator · RAID {level} <ArrowRight size={15}/></a>}
    </>:<><h3>Final review</h3><p>Question {reviewIndex+1} of {review.length}</p><Quiz key={reviewIndex} question={review[reviewIndex]}/><div className="actions"><button disabled={reviewIndex===0} onClick={()=>setReviewIndex(reviewIndex-1)}>Previous question</button><button disabled={reviewIndex===review.length-1} onClick={()=>setReviewIndex(reviewIndex+1)}>Next question</button></div></>}
    <div className="lesson-footer"><button disabled={lesson===0} onClick={()=>select(lesson-1)}><ChevronLeft size={17}/> Previous lesson</button><button className="primary" disabled={lesson===9} onClick={()=>select(lesson+1)}>{lesson===8?'Final review':'Next lesson'} <ChevronRight size={17}/></button></div>
    </motion.article></div>
  </>
}
