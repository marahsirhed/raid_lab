export const levels = [0,1,2,3,4,5,6,10] as const
export type RAIDLevel = typeof levels[number]
export const simulatorLevels = [0,1,5,10] as const
export type SimulatorLevel = typeof simulatorLevels[number]
export function isSimulatorLevel(level:RAIDLevel):level is SimulatorLevel {
  return simulatorLevels.some(supported=>supported===level)
}
export type DiskStatus = 'Healthy' | 'Failed' | 'Rebuilding'
export type ArrayStatus = DiskStatus | 'Degraded'
export type ArrayConfiguration = {level: RAIDLevel; count: number; size: number; unit: 'TB'|'GB'}
export type DataBlock = {role:'D'|'M'|'P'|'Q'|'H'; index?:number; value?:number}
export type Stripe = (DataBlock|null)[]
export type Disk = {id:number; status:DiskStatus}
export type SimulationOperation = 'Initialize'|'Write'|'Read'|'Update'|'Fail'|'Replace'|'Rebuild'|'Reset'
export type SimulationEvent = {operation:SimulationOperation; detail:string; targets:number[]}
export type ArrayState = {config:ArrayConfiguration; disks:Disk[]; layout:Stripe[]; stripes:Stripe[]; event:SimulationEvent}
export type RecoveryResult = {slot:number; block:DataBlock}[]
export const min:Record<RAIDLevel,number> = {0:2,1:2,2:7,3:3,4:3,5:3,6:4,10:4}
export const configFor = (level:RAIDLevel):ArrayConfiguration => ({level,count:level===5?4:min[level],size:2,unit:'TB'})
export const conceptual = (level:RAIDLevel) => level===2 || level===6
export const xor = (values:number[]) => values.reduce((a,b)=>a^b,0)
export const binary = (value:number,width=8) => value.toString(2).padStart(width,'0')
export const validate = ({level,count,size}:ArrayConfiguration) =>
  !levels.includes(level) || !Number.isInteger(count) || count < min[level] || count > 12 ? 'Choose a supported disk count (maximum 12).' :
  level===2 && count!==7 ? 'The RAID 2 teaching layout uses exactly seven disks.' :
  level===10 && count%2!==0 ? 'RAID 10 needs an even disk count.' :
  !Number.isFinite(size) || size<=0 ? 'Enter a positive disk capacity.' : ''
export function capacity({level,count,size}:ArrayConfiguration) {
  const usableDisks = level===0?count:level===1?1:level===2?4:level===6?count-2:level===10?count/2:count-1
  const guaranteed = level===0?0:level===1?count-1:level===6?2:1
  return {raw:count*size, usable:usableDisks*size, overhead:(count-usableDisks)*size, efficiency:100*usableDisks/count, guaranteed}
}
export function event(state:ArrayState, operation:SimulationOperation, detail:string, targets:number[]=[]):ArrayState {
  return {...state,event:{operation,detail,targets}}
}
export function initialize(config:ArrayConfiguration):ArrayState {
  if (validate(config)) throw new Error(validate(config))
  return {config,disks:Array.from({length:config.count},(_,id)=>({id,status:'Healthy'})),layout:[],stripes:[],event:{operation:'Initialize',detail:'Array initialized. Write sample data to inspect the layout.',targets:[]}}
}
export function write(state:ArrayState, data:number[]):ArrayState {
  const {level,count}=state.config
  if (state.disks.some(d=>d.status!=='Healthy') || !data.length || data.some(v=>!Number.isInteger(v)||v<0||v>(level===2?1:255))) return state
  const width=capacity({...state.config,size:1}).usable
  const stripes:Stripe[]=[]
  for(let offset=0;offset<data.length;offset+=width){
    const row:Stripe=Array.from({length:count},()=>null)
    const stripe=stripes.length
    const values=data.slice(offset,offset+width)
    const block=(i:number,role:DataBlock['role']='D'):DataBlock|null => i<values.length ? {role,index:offset+i,value:values[i]} : null
    if(level===1) row.forEach((_,i)=>row[i]=block(0,i?'M':'D'))
    else if(level===10) row.forEach((_,i)=>row[i]=block(Math.floor(i/2),i%2?'M':'D'))
    else if(level===2){
      [0,1,3].forEach(i=>row[i]={role:'H'})
      ;[2,4,5,6].forEach((slot,i)=>row[slot]=block(i))
    } else if(level===0) row.forEach((_,i)=>row[i]=block(i))
    else {
      const p=level>=5?count-1-stripe%count:count-1
      const q=level===6?(p+count-1)%count:-1
      let next=0
      row.forEach((_,i)=>row[i]=i===p?{role:'P',value:level===6?undefined:xor(values)}:i===q?{role:'Q'}:block(next++))
    }
    stripes.push(row)
  }
  const layout=stripes.map(row=>row.map(b=>b && {role:b.role,index:b.index}))
  return event({...state,stripes,layout},'Write',conceptual(level)?'Data placed with symbolic recovery blocks.':'Data placed in stripes. Parity levels compute XOR over each full stripe (empty slots are zero).',state.disks.map(d=>d.id))
}
export function recover(state:ArrayState, stripe:number):RecoveryResult|null {
  const {level}=state.config
  const row=state.stripes[stripe].map((b,i)=>state.disks[i].status==='Failed'?null:b)
  const layout=state.layout[stripe]
  const missing=layout.flatMap((b,slot)=>b&&!row[slot]?[{slot,block:b}]:[])
  if (!missing.length) return []
  if (level===0) return null
  if (level===1||level===10) {
    const copies=missing.map(({slot,block})=>({slot,block:{...block,value:row.find(b=>b?.index===block.index)?.value}}))
    return copies.some(b=>b.block.value===undefined)?null:copies
  }
  if (missing.length>capacity(state.config).guaranteed) return null
  if (conceptual(level)) return missing
  return [{slot:missing[0].slot,block:{...missing[0].block,value:xor(row.flatMap(b=>b?.value===undefined?[]:[b.value]))}}]
}
export function status(state:ArrayState):ArrayStatus {
  const unavailable=state.disks.filter(d=>d.status!=='Healthy')
  if (!unavailable.length) return 'Healthy'
  const {level,count}=state.config
  const emptyLoss=level===10?state.disks.some((d,i)=>i%2===0&&d.status!=='Healthy'&&state.disks[i+1].status!=='Healthy'):unavailable.length>capacity(state.config).guaranteed
  const offline=state.disks.filter(d=>d.status==='Failed')
  const exceedsTolerance=level===10
    ? offline.some(d=>d.id%2===0&&state.disks[d.id+1].status==='Failed')
    : offline.length>capacity(state.config).guaranteed
  const failed=level===0 || exceedsTolerance || (state.stripes.length===0?emptyLoss:state.stripes.some((_,i)=>recover(state,i)===null))
  return failed?'Failed':unavailable.some(d=>d.status==='Rebuilding')?'Rebuilding':'Degraded'
}
export function fail(state:ArrayState,id:number):ArrayState {
  if (!state.disks[id] || state.disks[id].status==='Failed') return state
  return event({...state,disks:state.disks.map(d=>d.id===id?{...d,status:'Failed'}:d),stripes:state.stripes.map(row=>row.map((b,i)=>i===id?null:b))},'Fail','Disk '+(id+1)+' is offline. Its stored blocks are unavailable.',[id])
}
export function replace(state:ArrayState,id:number):ArrayState {
  if (state.disks[id]?.status!=='Failed') return state
  return event({...state,disks:state.disks.map(d=>d.id===id?{...d,status:'Rebuilding'}:d)},'Replace','An empty replacement for disk '+(id+1)+' is ready for rebuilding.',[id])
}
export function rebuildStep(state:ArrayState):ArrayState {
  const targets=state.disks.filter(d=>d.status==='Rebuilding').map(d=>d.id)
  if (!targets.length || status(state)==='Failed') return state
  const i=state.layout.findIndex((row,s)=>targets.some(id=>row[id]&&!state.stripes[s][id]))
  const recovered=i<0?[]:recover(state,i)
  if (!recovered) return state
  const stripes=state.stripes.map((row,s)=>s===i?row.map((b,id)=>targets.includes(id)?recovered.find(r=>r.slot===id)?.block??b:b):row)
  const disks=state.disks.map(d=>d.status==='Rebuilding'&&state.layout.every((row,s)=>!row[d.id]||stripes[s][d.id])?{...d,status:'Healthy' as const}:d)
  const calculations=recovered.filter(r=>targets.includes(r.slot)).map(r=>{
    const {level}=state.config
    const sources=i<0?[]:state.stripes[i].flatMap((b,id)=>b?.value!==undefined&&state.disks[id].status!=='Failed'?[binary(b.value)]:[])
    const equation=[3,4,5].includes(level)&&sources.length?sources.join(' XOR ')+' = ':''
    return 'Disk '+(r.slot+1)+' = '+equation+(r.block.value===undefined?'symbolic block':binary(r.block.value))
  })
  return event({...state,stripes,disks},'Rebuild',i<0?'Replacement is ready.':'Stripe '+(i+1)+' restored: '+calculations.join(', '),targets)
}
export function read(state:ArrayState):ArrayState {
  if(status(state)==='Failed'||!state.stripes.length) return state
  const values=new Map<number,number|undefined>()
  state.stripes.forEach((row,i)=>{
    [...row,...(recover(state,i)??[]).map(r=>r.block)].forEach(b=>{if(b?.index!==undefined && (!values.has(b.index)||b.value!==undefined))values.set(b.index,b.value)})
  })
  const result=[...values].sort(([a],[b])=>a-b).map(([,value])=>value??'symbolic')
  return event(state,'Read','Logical read: '+result.join(', '),state.disks.filter(d=>d.status!=='Failed').map(d=>d.id))
}
export function update(state:ArrayState,index:number,value:number):ArrayState {
  if(status(state)!=='Healthy'||!Number.isInteger(value)||value<0||value>(state.config.level===2?1:255))return state
  const stripe=state.stripes.findIndex(row=>row.some(b=>b?.index===index))
  if(stripe<0)return state
  const row=state.stripes[stripe]
  const old=row.find(b=>b?.index===index)?.value
  const parity=row.find(b=>b?.role==='P')?.value
  const next=old!==undefined&&parity!==undefined?xor([parity,old,value]):undefined
  const targets=row.flatMap((b,i)=>b&&(b.index===index||(b.role==='P'&&next!==undefined))?[i]:[])
  const stripes=state.stripes.map((cells,i)=>i!==stripe?cells:cells.map(b=>b?.index===index?{...b,value}:b?.role==='P'&&next!==undefined?{...b,value:next}:b))
  return event({...state,stripes},'Update',next===undefined?'Updated block '+(index+1)+'.':'P new = '+[parity!,old!,value].map(x=>binary(x)).join(' XOR ')+' = '+binary(next),targets)
}
export type Timeline={past:ArrayState[]; current:ArrayState; future:ArrayState[]}
export const timeline=(current:ArrayState):Timeline=>({past:[],current,future:[]})
export const commit=(t:Timeline,current:ArrayState):Timeline=>current===t.current?t:{past:[...t.past,t.current],current,future:[]}
export const previous=(t:Timeline):Timeline=>t.past.length?{past:t.past.slice(0,-1),current:t.past.at(-1)!,future:[t.current,...t.future]}:t
export const next=(t:Timeline):Timeline=>t.future.length?{past:[...t.past,t.current],current:t.future[0],future:t.future.slice(1)}:commit(t,rebuildStep(t.current))
export const reset=(state:ArrayState)=>event(initialize(state.config),'Reset','The array is empty and all disks are healthy.')
