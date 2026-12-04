import {useEffect,useRef,useState} from 'react'
import {Activity,ArrowDown,BookOpen,ChevronLeft,ChevronRight,Database,FlaskConical,HardDrive,Pause,Play,ShieldCheck,Shuffle,TriangleAlert} from 'lucide-react'
import {ArrayView} from './visuals'
import {Parity} from './Parity'
import {raid} from './content'
import {capacity,commit,configFor,fail,initialize,isSimulatorLevel,min,next,previous,read,rebuildStep,replace,reset,simulatorLevels,status,timeline,update,validate,write,type ArrayState,type SimulatorLevel} from './engine'

const samples=[10,12,3,25,18,7,34,56,78,90,11,22]
const demo=(level:SimulatorLevel)=>write(initialize(configFor(level)),samples)
const recovery5=2
type WalkAction='read'|'rebuild'|'sample'|'ok'|`disk-${number}`|`fail-${number}`|`replace-${number}`
type WalkStep=readonly [action:WalkAction,instruction:string]
const walkthrough:Record<SimulatorLevel,{idea:string;steps:WalkStep[];watch:string;capacity:string;failure:string}>={
  0:{idea:'Blocks are spread across disks. Each block is stored once.',steps:[["read","Click Read Data to check that the sample reads normally."],["disk-0","Select Disk 1."],["fail-0","Click Fail Disk to take Disk 1 offline."],["ok","Click OK. The missing blocks cannot be restored."]],watch:'One failed disk makes the full array unavailable.',capacity:'Every disk stores data, so all disk space is usable.',failure:'RAID 0 stores each block once. A surviving disk cannot supply the blocks that were on the failed disk.'},
  1:{idea:'Each disk holds a complete copy of the same data.',steps:[["disk-0","Select Disk 1. Notice that Disk 2 holds matching blocks."],["fail-0","Click Fail Disk to take Disk 1 offline."],["read","Click Read Data to read from the surviving disk."],["replace-0","Click Replace Disk to install an empty replacement."],["rebuild","Click Rebuild Array to copy the data onto the new disk."]],watch:'The data stays readable while a complete copy survives.',capacity:'All disks hold the same data, so usable capacity equals one disk.',failure:'The available disks cannot supply a complete copy of the data. An empty replacement cannot restore the missing blocks.'},
  5:{idea:'Each row has data and one orange parity block (P). The parity position rotates between disks.',steps:[["disk-0","Select Disk 1. Notice the orange parity blocks across the array."],["fail-0","Click Fail Disk to take Disk 1 offline."],["read","Click Read Data. RAID 5 reconstructs missing blocks from the surviving disks."],["replace-0","Click Replace Disk to install an empty replacement."],["rebuild","Click Rebuild Array and look for the XOR calculation in What just happened?"]],watch:'One failed disk is recoverable. A second failure before rebuilding finishes can leave two missing blocks in the same row.',capacity:'Each row reserves one block for parity. Across the array that uses one disk’s worth of space.',failure:'RAID 5 needs enough surviving blocks to reconstruct each row. It cannot recover a row with two missing blocks using one parity value.'},
  10:{idea:'Disks 1 and 2 hold matching copies, as do Disks 3 and 4. Blocks are spread across those pairs.',steps:[["disk-0","Select Disk 1 in the first pair."],["fail-0","Click Fail Disk to take Disk 1 offline."],["disk-2","Select Disk 3 in the second pair."],["fail-2","Click Fail Disk to take Disk 3 offline."],["read","Click Read Data. Both pairs still have a copy."],["sample","Click Load RAID 10 sample to restart with four healthy disks."],["disk-0","Select Disk 1."],["fail-0","Click Fail Disk to take Disk 1 offline."],["disk-1","Select Disk 2, the other disk in the same pair."],["fail-1","Click Fail Disk. Pair 1 now has no surviving copy."],["ok","Click OK to finish the comparison."]],watch:'Which disks fail matters. Every pair needs a surviving copy.',capacity:'Each pair keeps two copies, so half of the total disk space is usable.',failure:'The surviving disks cannot supply the data from one of the mirror pairs. Other pairs store different blocks.'},
}
const scenarios:{title:string;level:SimulatorLevel;loses:number[];during?:boolean}[]=[
  {title:'RAID 0 · a disk fails',level:0,loses:[0]},
  {title:'RAID 1 · mirror recovery',level:1,loses:[0]},
  {title:'RAID 5 · recover one disk',level:5,loses:[0]},
  {title:'RAID 5 · lose two disks',level:5,loses:[0,1]},
  {title:'RAID 10 · different pairs',level:10,loses:[0,2]},
  {title:'RAID 10 · same pair',level:10,loses:[0,1]},
  {title:'RAID 5 · failure during rebuild',level:5,loses:[0,1],during:true},
]
export function Simulator({initial}:{initial:SimulatorLevel}) {
  const [draft,setDraft]=useState(configFor(initial))
  const [history,setHistory]=useState(()=>commit(timeline(initialize(configFor(initial))),demo(initial)))
  const [input,setInput]=useState(samples.join(', '))
  const [length,setLength]=useState(samples.length)
  const [speed,setSpeed]=useState(1)
  const [selected,setSelected]=useState(0)
  const [block,setBlock]=useState('')
  const [index,setIndex]=useState(1)
  const [value,setValue]=useState(42)
  const [mode,setMode]=useState('Free exploration')
  const [chosen,setChosen]=useState(recovery5)
  const [prediction,setPrediction]=useState('')
  const [guidedRun,setGuidedRun]=useState<{scenario:number; prediction:string}|null>(null)
  const [tab,setTab]=useState('Array workspace')
  const [playing,setPlaying]=useState(false)
  const [motion,setMotion]=useState(true)
  const [replay,setReplay]=useState(0)
  const [walkIndex,setWalkIndex]=useState<number|null>(null)
  const [walkRebuilding,setWalkRebuilding]=useState(false)
  const workspace=useRef<HTMLDivElement>(null)
  const failureDialog=useRef<HTMLDialogElement>(null)
  const wasFailed=useRef(false)
  const [failureReason,setFailureReason]=useState('')
  const state=history.current
  const health=status(state)
  const error=validate(draft)
  const changed=JSON.stringify(draft)!==JSON.stringify(state.config)
  const totals=capacity(state.config)
  const preview=changed&&!error?capacity(draft):null
  const formatted=(n:number)=>Number(n.toFixed(2))+' '+state.config.unit
  const failed=state.disks.filter(d=>d.status==='Failed').length
  const parsed=input.trim()?input.trim().split(/[\s,]+/).map(Number):[]
  const max=255
  const validInput=length>=1&&length<=32&&Number.isInteger(length)&&parsed.length===length&&parsed.every(v=>Number.isInteger(v)&&v>=0&&v<=max)
  const canStep=history.future.length>0||health==='Rebuilding'
  const selectedId=state.disks[selected]?selected:0
  const selectedDisk=state.disks[selectedId]
  const updateValid=Number.isInteger(value)&&value>=0&&value<=max&&Number.isInteger(index)&&state.layout.some(row=>row.some(b=>b?.index===index-1))
  const scenario=scenarios[chosen]
  const revealed=guidedRun?.scenario===chosen&&!history.future.length
  const guide=walkthrough[draft.level as SimulatorLevel]
  const activeGuide=walkthrough[state.config.level as SimulatorLevel]
  const walkStep=walkIndex===null?undefined:guide.steps[walkIndex]
  const walkAction=walkStep?.[0]
  const targetDiskMatch=walkAction?.match(/^(disk|fail|replace)-(\d+)$/)
  const targetDisk=targetDiskMatch?Number(targetDiskMatch[2]):undefined
  const chooseTargetDisk=targetDisk!==undefined&&(targetDiskMatch?.[1]==='disk'||selectedId!==targetDisk)
  const highlightedDisk=chooseTargetDisk?targetDisk:undefined
  const highlight=(action:WalkAction)=>walkAction===action&&!chooseTargetDisk&&!(walkRebuilding&&playing)
    ? {className:'walkthrough-target','data-walkthrough-target':true,'aria-describedby':'walkthrough-instruction'}
    : {}
  function stopWalk(){
    setWalkIndex(null)
    setWalkRebuilding(false)
  }
  function advanceWalk(action:WalkAction){
    if(walkAction===action)setWalkIndex(i=>i===null?null:i+1)
  }
  function changeLevel(level:SimulatorLevel){
    stopWalk()
    setDraft(configFor(level));setInput(samples.join(', '));setLength(samples.length);setValue(42)
  }
  function apply(operation:(a:ArrayState)=>ArrayState,action?:WalkAction){
    if(action&&walkAction===action)advanceWalk(action)
    else if(walkStep)stopWalk()
    setBlock('');setGuidedRun(null);setHistory(t=>commit(t,operation(t.current)))
  }
  function loadSample(){
    setPlaying(false)
    setSelected(0)
    const level=draft.level
    if(isSimulatorLevel(level)){
      changeLevel(level)
      apply(()=>demo(level))
      setWalkIndex(walkAction==='sample'&&walkIndex!==null?walkIndex+1:0)
    }
  }
  function launch(){
    const start=initialize(configFor(scenario.level))
    const baseline=write(start,samples)
    changeLevel(scenario.level);setSelected(0);setBlock('');setGuidedRun({scenario:chosen,prediction})
    const steps=[baseline]
    let current=baseline
    const push=(a:ArrayState)=>{if(a!==current){steps.push(a);current=a}}
    for(const [position,id] of scenario.loses.entries()){
      push(fail(current,id))
      if(scenario.during&&position===0){push(replace(current,id));push(rebuildStep(current))}
    }
    if(status(current)!=='Failed'){
      push(read(current))
      for(const id of scenario.loses)push(replace(current,id))
      while(status(current)==='Rebuilding')push(rebuildStep(current))
    }
    setHistory({past:[start],current:baseline,future:steps.slice(1)})
    setMotion(true);setPlaying(true)
  }
  useEffect(()=>{
    if(!playing)return
    if(!canStep){setPlaying(false);return}
    const timer=window.setTimeout(()=>setHistory(next),1050/speed)
    return ()=>window.clearTimeout(timer)
  },[playing,canStep,history,speed])
  useEffect(()=>{
    const failedNow=health==='Failed'
    if(failedNow&&!wasFailed.current){
      setFailureReason(activeGuide.failure)
      if(!failureDialog.current?.open)failureDialog.current?.showModal()
    }else if(!failedNow&&failureDialog.current?.open){
      failureDialog.current.close()
    }
    wasFailed.current=failedNow
  },[health,activeGuide])
  useEffect(()=>{
    if(walkAction==='rebuild'&&health==='Healthy'){
      setWalkRebuilding(false)
      setWalkIndex(i=>i===null?null:i+1)
    }
  },[walkAction,health])
  const raid5=state.config.level===5
  return <div ref={workspace}>
    <div className="section-heading"><div><h2>RAID Simulator</h2><p>Write, fail, and rebuild an array one operation at a time.</p></div>
      <div className="segmented">{['Array workspace','Parity Lab'].map(t=><button key={t} className={tab===t?'active':''} onClick={()=>setTab(t)}>{t}</button>)}</div></div>
    <dialog ref={failureDialog} className="failure-dialog" aria-labelledby="failure-title" aria-describedby="failure-description" onClose={()=>{if(health==='Failed')advanceWalk('ok')}}>
      <TriangleAlert size={28} aria-hidden="true"/><h3 id="failure-title">This array can’t be rebuilt</h3>
      <p id="failure-description">{failureReason} Use Previous Step to review the failure or load a fresh sample to try again.</p>
      <form method="dialog"><button {...highlight('ok')} className={`primary ${highlight('ok').className??''}`} autoFocus>OK</button></form>
    </dialog>
    {tab==='Parity Lab'?<section className="panel"><h3><FlaskConical/> XOR &amp; parity</h3><Parity/></section>:<>
    {raid5&&<div className="focus-banner"><div className="feature-icon"><Database size={23}/></div><div><b>RAID 5 · Distributed parity</b><p>Follow the orange P blocks as they rotate across stripes. Fail a disk, read the data, then rebuild a replacement with XOR.</p></div><button onClick={()=>{setMode('Guided');setChosen(recovery5);setPrediction('');setGuidedRun(null)}}>Try guided recovery <ArrowDown size={15}/></button></div>}
    <section className="panel walkthrough">
      <div className="walkthrough-header"><div><h3><BookOpen size={19}/> Try RAID {draft.level}</h3><p>{guide.idea}</p></div><button {...highlight('sample')} className={`outline-accent ${highlight('sample').className??''}`} onClick={loadSample}>Load RAID {draft.level} sample</button></div>
      {changed&&<p className="field-hint">Load the sample to follow these steps with the recommended disk count.</p>}
      <div className="walkthrough-current" aria-live="polite">
        {walkStep?<p id="walkthrough-instruction"><strong>Step {walkIndex!+1} of {guide.steps.length}.</strong> {walkRebuilding&&playing?'Watch the blocks return to the replacement disk.':walkRebuilding?'Click Rebuild Array to resume.':chooseTargetDisk&&targetDiskMatch?.[1]!=='disk'?`Select Disk ${targetDisk!+1} first.`:walkStep[1]}</p>
        :<p>{walkIndex===null?'Load the sample to start. The next control will be highlighted.':'Walkthrough complete. You can load the sample to try it again.'}</p>}
      </div>
      {walkStep&&<div className="actions"><button disabled={walkRebuilding&&playing} onClick={()=>{const target=workspace.current?.querySelector<HTMLElement>('[data-walkthrough-target]');target?.focus({preventScroll:true});target?.scrollIntoView({block:'nearest',inline:'nearest'})}}>Go to highlighted control</button><button onClick={stopWalk}>End walkthrough</button></div>}
      <p className="note"><strong>What to look for.</strong> {guide.watch}</p>
    </section>
    {mode==='Guided'&&<section className="panel guided"><div><h3>Guided scenario</h3><select aria-label="Scenario" disabled={playing} value={chosen} onChange={e=>{setChosen(+e.target.value);setPrediction('');setGuidedRun(null)}}>{scenarios.map((s,i)=><option key={s.title} value={i}>{s.title}</option>)}</select></div>
    <div><p>RAID {scenario.level} starts healthy. {scenario.loses.map(i=>'Disk '+(i+1)).join(' and ')} will fail{scenario.during?' with an intervening partial rebuild':''}.</p><label>Will the logical data remain accessible?<select value={prediction} onChange={e=>setPrediction(e.target.value)}><option value="">Choose a prediction</option><option value="yes">Yes</option><option value="no">No</option></select></label></div>
    <button className="primary" disabled={!prediction||playing} onClick={launch}>Run scenario</button>
    {revealed&&<p className="note" role="status">{(health!=='Failed')===(guidedRun.prediction==='yes')?'Prediction confirmed.':'Compare your prediction with the result.'} {health==='Failed'?'The logical array became inaccessible.':'The logical data remained accessible.'} {scenario.during?'The first stripe was rebuilt, but later stripes still had missing blocks when another disk failed.':raid[scenario.level].recovery}</p>}</section>}
    <div className="sim-grid">
      <section className="panel config-panel"><h3>Set up your array</h3>
        <label>RAID level<select value={draft.level} onChange={e=>{const level=simulatorLevels.find(l=>l===+e.target.value);if(level!==undefined)changeLevel(level)}}>{simulatorLevels.map(l=><option key={l} value={l}>RAID {l} · {raid[l].name}</option>)}</select></label>
        <label>Number of disks<input type="number" min={min[draft.level]} max={12} step={draft.level===10?2:1} value={draft.count||''} onChange={e=>{stopWalk();setDraft({...draft,count:+e.target.value})}}/></label>
        <div className="sim-info disk-size"><HardDrive size={19}/><div><strong>{draft.size} {draft.unit} per disk</strong><small>Standard size for every disk</small></div></div>
        <button className="primary wide" disabled={!!error} onClick={()=>{setPlaying(false);setSelected(0);apply(()=>initialize(draft))}}>Initialize Array</button>
        {(error||changed)&&<p className="field-hint">{error||'Initialize to apply the new configuration.'}</p>}
        {preview&&<div className="note">
          <b>Capacity preview</b><br/>
          {Number(preview.usable.toFixed(2))} {draft.unit} usable of {Number(preview.raw.toFixed(2))} {draft.unit} raw
          <div className="capacity-bar" role="meter" aria-label="Preview storage efficiency" aria-valuenow={preview.efficiency}><i style={{width:preview.efficiency+'%'}}/></div>
        </div>}
        <details className="sim-settings"><summary>Use your own sample data</summary>
        <label>Data blocks<input type="number" min={1} max={32} value={length||''} onChange={e=>setLength(+e.target.value)}/></label>
        <label>Data bytes (0–255)<textarea rows={3} spellCheck={false} value={input} onChange={e=>setInput(e.target.value)}/></label>
        <button className="wide" disabled={!Number.isInteger(length)||length<1||length>32} onClick={()=>setInput(Array.from({length},()=>Math.floor(Math.random()*256)).join(', '))}><Shuffle size={15}/> Generate Random Data</button>
        {!validInput&&<p className="field-hint">Enter exactly {length||'1–32'} values in the supported range.</p>}
        </details>
        <details className="sim-settings"><summary>Scenario and animation settings</summary>
        <label>Mode<select value={mode} onChange={e=>{setMode(e.target.value);setGuidedRun(null)}}><option>Free exploration</option><option>Guided</option></select></label>
        <label>Speed · {speed}×<input type="range" min=".5" max="3" step=".5" value={speed} onChange={e=>setSpeed(+e.target.value)}/></label>
        </details>
      </section>
      <section className="panel workspace">
        <div className="panel-header"><h3>Array topology</h3><span className={'status '+health.toLowerCase()}>{health}</span></div>
        <div className="diagram-scroll"><div style={{minWidth:Math.max(290,state.disks.length*97)}}><ArrayView state={state} selected={selectedId} highlightedDisk={highlightedDisk} onSelect={id=>{setSelected(id);setBlock('');advanceWalk(`disk-${id}`)}} onFail={walkStep?undefined:id=>{setSelected(id);setPlaying(false);apply(a=>fail(a,id))}} onBlock={setBlock} speed={speed} animate={motion} frame={history.past.length+replay}/></div></div>
        <p className="field-hint" aria-live="polite">{block||('Selected disk '+(selectedId+1)+' · '+selectedDisk.status+'. Select a disk or block to inspect it.'+(walkStep?'':' Double-click a disk label to fail it.'))}</p>
        <div className="sim-info operation-group"><h4>Write or read the sample</h4><div className="actions operations">
          <button className="primary" disabled={changed||!validInput||health!=='Healthy'} onClick={()=>apply(a=>write(a,parsed))}>Write Data</button>
          <button {...highlight('read')} disabled={!state.stripes.length||health==='Failed'} onClick={()=>apply(read,'read')}>Read Data</button>
        </div></div>
        <div className="sim-info operation-group"><h4>Try a disk failure</h4><div className="actions operations">
          <button {...highlight(`fail-${selectedId}`)} className={`danger-action ${highlight(`fail-${selectedId}`).className??''}`} disabled={selectedDisk.status==='Failed'} onClick={()=>{setPlaying(false);apply(a=>fail(a,selectedId),`fail-${selectedId}`)}}>Fail Disk</button>
          <button {...highlight(`replace-${selectedId}`)} disabled={selectedDisk.status!=='Failed'} onClick={()=>apply(a=>replace(a,selectedId),`replace-${selectedId}`)}>Replace Disk</button>
          <button {...highlight('rebuild')} disabled={health!=='Rebuilding'} onClick={()=>{if(walkAction==='rebuild')setWalkRebuilding(true);setMotion(true);setPlaying(true)}}>Rebuild Array</button>
          <button onClick={()=>{setPlaying(false);apply(reset)}}>Reset Simulation</button>
        </div></div>
        <p className="field-hint">{health==='Failed'?'This array cannot serve a complete logical read.':health==='Rebuilding'?'Step through each stripe, or play the rebuild. A replacement can fail before it is complete.':health==='Degraded'?'Reads are available. Replace an offline disk to rebuild.':'Writes and updates require a healthy initialized array.'}</p>
        <details className="sim-settings"><summary>Update an individual data block</summary>
          <div className="field-row update-row"><label>Block number<input type="number" min="1" value={index} onChange={e=>setIndex(+e.target.value)}/></label><label>New value<input type="number" min="0" max={max} value={value} onChange={e=>setValue(+e.target.value)}/></label><button disabled={health!=='Healthy'||!updateValid} onClick={()=>apply(a=>update(a,index-1,value))}>Update Data Block</button></div>
        </details>
        <hr/>
        <div className="actions"><button disabled={!history.past.length} onClick={()=>{stopWalk();setPlaying(false);setHistory(previous)}}><ChevronLeft size={16}/> Previous Step</button>
          <button disabled={!canStep} onClick={()=>setHistory(next)}>Next Step <ChevronRight size={16}/></button>
          <button onClick={()=>{setMotion(true);setPlaying(canStep);setReplay(n=>n+1)}}><Play size={15}/> Play Animation</button>
          <button disabled={!motion&&!playing} onClick={()=>{setMotion(false);setPlaying(false)}}><Pause size={15}/> Pause Animation</button></div>
      </section>
      <aside className="panel analysis"><h3><Activity size={18}/> Live analysis</h3>
        <p className="analysis-level">RAID {state.config.level} · {raid[state.config.level].name}</p>
        <div className="sim-info access-card"><ShieldCheck size={19}/><div><small>Can I read my data?</small><strong>{!state.stripes.length?'No data written yet':health==='Failed'?'Data unavailable':'Data is readable'}</strong><small>{failed} of {state.disks.length} disks offline</small></div></div>
        <dl className="metric-cards"><div><dt>Space for your data</dt><dd>{formatted(totals.usable)}</dd></div><div><dt>Total disk space</dt><dd>{formatted(totals.raw)}</dd></div><div><dt>Space for protection</dt><dd>{formatted(totals.overhead)}</dd></div><div><dt>Usable share</dt><dd>{totals.efficiency.toFixed(0)}%</dd></div></dl>
        <div className="capacity-bar" role="meter" aria-label="Usable storage efficiency" aria-valuenow={totals.efficiency}><i style={{width:totals.efficiency+'%'}}/></div>
        <p className="field-hint">Capacity shown before formatting.</p>
        <div className="sim-info"><strong>How many disk failures can it handle?</strong><p>{raid[state.config.level].fault}</p></div>
        <div className="sim-info event-card"><strong>What just happened?</strong><p className="event-detail" aria-live="polite">{state.event.detail}</p></div>
        <div className="sim-info"><strong>Where does the space go?</strong><p>{activeGuide.capacity}</p></div>
        {state.event.operation==='Update'&&state.config.level===5&&<p className="note">The calculation removes the old block from parity and adds the new block using XOR.</p>}
        <details><summary>Event history ({history.past.length+1})</summary><ol>{[...history.past,state].slice().reverse().map((a,i)=><li key={i}>{a.event.operation} · {a.event.detail}</li>)}</ol></details>
      </aside>
    </div></>}
  </div>
}
