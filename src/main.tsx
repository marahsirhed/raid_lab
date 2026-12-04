import {useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {motion,useReducedMotion} from 'framer-motion'
import {BookOpen,ChevronRight,Cpu,Database,FlaskConical,HardDrive,RotateCcw} from 'lucide-react'
import {Learn} from './Learn'
import {Simulator} from './Simulator'
import {type SimulatorLevel} from './engine'
import './style.css'
type Page='home'|'learn'|'simulator'
const readPref=<T,>(key:string,fallback:T):T=>{try{return JSON.parse(localStorage.getItem('raid-lab-'+key)??'null')??fallback}catch{return fallback}}
const pageFromHash=():Page=>location.hash==='#learn'?'learn':location.hash==='#simulator'?'simulator':'home'
function HeroDiagram(){
  const [replay,setReplay]=useState(0)
  const reduced=useReducedMotion()
  const cells=[['A','B','C','P'],['D','E','P','F'],['G','P','H','I']]
  return <div className="hero-diagram" aria-label="RAID 5 example showing parity moving across four disks">
    <div className="diagram-heading"><span><Cpu size={18}/> ARRAY TOPOLOGY</span><b><i/> RAID 5</b></div>
    <div className="diagram-controller"><Database size={19}/> RAID controller</div>
    <svg viewBox="0 0 440 59" preserveAspectRatio="none" aria-hidden="true"><path d="M220 0v24M55 59V24h330v35M165 24v35m110-35v35" fill="none" stroke="#a7a9dd" strokeWidth="1.5" strokeDasharray="4 4"/><circle cx="220" cy="24" r="4" fill="#6254ee"/>
      {!reduced&&<g key={replay}>{cells.map((row,r)=>row.map((cell,d)=>{
        const x=55+d*110
        const begin=r*.58+.1
        return <circle key={r+'-'+d} r="4" opacity="0" fill={cell==='P'?'#cc6b15':'#5143db'}>
          <set attributeName="opacity" to="1" begin={begin+'s'} dur=".46s"/>
          <animateMotion begin={begin+'s'} dur=".46s" path={'M220 0 V24 H'+x+' V59'}/>
        </circle>
      }))}</g>}
    </svg>
    <div className="hero-disks">{[0,1,2,3].map(d=><div key={d}><span><HardDrive size={15}/> Disk {d+1}</span>{cells.map((row,r)=>{
      const cell=row[d];return <motion.b key={r+'-'+replay} initial={reduced?false:{opacity:.15,y:-6}} animate={{opacity:1,y:0}} transition={{duration:reduced?0:.24,delay:reduced?0:r*.58+.48}} className={cell==='P'?'parity-p':'data-'+((cell.charCodeAt(0)-65)%4)}>{cell==='P'?'P'+(r+1):cell}</motion.b>
    })}</div>)}</div>
    <div className="hero-legend"><span><i className="data-0"/> Data block</span><span><i className="parity-p"/> Rotating parity</span>{!reduced&&<button className="hero-replay" onClick={()=>setReplay(n=>n+1)}><RotateCcw size={14}/> Replay write</button>}</div>
  </div>
}
function App(){
  const [page,setPage]=useState<Page>(pageFromHash)
  const [lesson,setLesson]=useState(()=>Math.max(0,Math.min(9,readPref('lesson',0))))
  const [complete,setComplete]=useState<number[]>(()=>readPref('completed',[]))
  const [level,setLevel]=useState<SimulatorLevel>(5)
  const [run,setRun]=useState(0)
  useEffect(()=>{
    const handle=()=>{setPage(pageFromHash());window.scrollTo(0,0)}
    addEventListener('hashchange',handle)
    return ()=>removeEventListener('hashchange',handle)
  },[])
  useEffect(()=>{
    try{Object.entries({lesson,completed:complete}).forEach(([k,v])=>localStorage.setItem('raid-lab-'+k,JSON.stringify(v)))}catch{/* session continues if storage is unavailable */}
  },[lesson,complete])
  function select(i:number){setLesson(i);window.scrollTo(0,0)}
  function open(l:SimulatorLevel){setLevel(l);setRun(r=>r+1);location.hash='simulator';setPage('simulator');window.scrollTo(0,0)}
  return <>
    <a className="skip-link" href="#main" onClick={e=>{e.preventDefault();document.getElementById('main')?.focus()}}>Skip to content</a>
    <header className="site-header"><div className="nav-shell">
      <a className="brand" href="#home"><span><Database size={21}/></span> RAID Lab</a>
      <nav aria-label="Main navigation"><a className={page==='learn'?'active':''} aria-current={page==='learn'?'page':undefined} href="#learn"><BookOpen size={17}/> Learn RAID</a><a className={page==='simulator'?'active':''} aria-current={page==='simulator'?'page':undefined} href="#simulator"><FlaskConical size={17}/> RAID Simulator</a></nav>
      <div className="nav-tools"><a className="nav-progress" href="#learn" title="Completed lessons"><span><i style={{width:complete.length/9*100+'%'}}/></span>{complete.length}/9</a></div>
    </div></header>
    <main id="main" tabIndex={-1} className={'content-shell '+(page==='home'?'home':'inner')}>
    {page==='home'?<>
      <section className="hero"><div className="hero-copy"><div className="eyebrow"><span/> ADVANCED DATABASE SYSTEMS LAB</div>
        <h1>Learn RAID<br/> <em>by doing.</em></h1>
        <p>See how databases store data, how RAID spreads it across disks, and what happens when a disk fails.</p>
        <div className="actions"><a className="btn primary" href="#learn"><BookOpen size={19}/> Start Learning</a><a className="btn" href="#simulator"><FlaskConical size={19}/> Open Simulator</a></div>
      </div><HeroDiagram/></section>
      <div className="home-heading"><h2>Choose your starting point</h2><p>Build the concepts first or go straight to the array.</p></div>
      <div className="home-cards"><a className="panel feature-card" href="#learn"><div className="feature-icon"><BookOpen size={24}/></div><div><h3>Learn RAID</h3><p>Nine interactive lessons, from disk I/O to parity and recovery, with a knowledge check in every lesson.</p></div><ChevronRight className="card-chevron" size={21}/></a>
      <a className="panel feature-card" href="#simulator"><div className="feature-icon teal"><FlaskConical size={24}/></div><div><h3>RAID Simulator</h3><p>Write data, fail disks, and rebuild arrays in RAID 0, 1, 5, and 10.</p></div><ChevronRight className="card-chevron" size={21}/></a></div>
      </>:<>
      {page==='learn'?<Learn lesson={lesson} select={select} complete={complete} mark={i=>setComplete(c=>c.includes(i)?c:[...c,i])} open={open}/>:<Simulator key={run} initial={level}/>}
      </>}
    </main>
    <footer className="site-footer"><div><span><Database size={16}/> RAID Lab</span><span>Advanced Database Systems</span></div></footer>
  </>
}
createRoot(document.getElementById('root')!).render(<App/>)
