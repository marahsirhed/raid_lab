import {useState} from 'react'
import {binary,xor} from './engine'
export function Parity() {
  const [values,setValues]=useState(['1010','1100'])
  const [hidden,setHidden]=useState<number[]>([])
  const [result,setResult]=useState(false)
  const [step,setStep]=useState(-1)
  const [delta,setDelta]=useState('')
  const nums=values.map(v=>parseInt(v,2))
  const p=xor(nums)
  const edit=(i:number,v:string)=>{
    const cleaned=v.replace(/[^01]/g,'').slice(0,4).padStart(4,'0')
    const updated=xor(nums.map((n,j)=>i===j?parseInt(cleaned,2):n))
    setDelta(binary(p,4)+' XOR '+values[i]+' XOR '+cleaned+' = '+binary(updated,4))
    setValues(values.map((n,j)=>i===j?cleaned:n));setResult(false);setStep(-1)
  }
  const recovered=xor([p,...nums.filter((_,i)=>!hidden.includes(i))])
  return <div className="parity-lab">
    <p>Each column acts independently. Toggle bits to see how even parity changes, then hide a value to test recovery.</p>
    <div className="xor-rows">{values.map((v,i)=><div className="xor-row" key={i}>
      <b>{String.fromCharCode(65+i)}</b>
      {!hidden.includes(i)?<><input aria-label={'Binary value '+(i+1)} value={v} onChange={e=>edit(i,e.target.value)}/>{[...v].map((bit,j)=><button key={j} className={step===j?'active-bit':''} aria-label={'Toggle bit '+(j+1)+' of input '+(i+1)} onClick={()=>edit(i,v.slice(0,j)+(bit==='0'?'1':'0')+v.slice(j+1))}>{bit}</button>)}</>:<span className="mono">{result&&hidden.length===1?binary(recovered,4):'????'}</span>}
      <button onClick={()=>{setResult(false);setHidden(hidden.includes(i)?hidden.filter(h=>h!==i):[...hidden,i])}}>{hidden.includes(i)?'Show':'Hide'}</button>
    </div>)}
    <div className="xor-row"><b>P</b><span className="mono parity-p">{binary(p,4)}</span></div></div>
    <div className="actions"><button onClick={()=>{setStep((step+1)%4);setResult(false)}} disabled={!!hidden.length}>{step<0?'Calculate XOR':'Next bit'}</button>
      <button onClick={()=>{setStep(-1);setResult(true)}} disabled={!hidden.length}>Recover missing</button>
      <button disabled={values.length>=5} onClick={()=>setValues([...values,'0000'])}>Add input</button>
      <button disabled={values.length<=2} onClick={()=>{setValues(values.slice(0,-1));setHidden(hidden.filter(i=>i<values.length-1));setResult(false)}}>Remove input</button></div>
    {step>=0&&<p className="note">Column {step+1} · {values.map(v=>v[step]).join(' XOR ')} = {binary(p,4)[step]}</p>}
    {result&&(hidden.length===1?<p className="note">{binary(p,4)+' XOR '+values.filter((_,i)=>!hidden.includes(i)).join(' XOR ')+' = '+binary(recovered,4)}</p>:<div className="note">
      <p>After removing the contribution of visible inputs, the XOR of the missing values must be <b>{binary(recovered,4)}</b>.</p>
      {hidden.length===2&&<div className="actions">
        {[0,1].map(candidate=><span className="mono" key={candidate}>{binary(candidate,4)} XOR {binary(recovered^candidate,4)} = {binary(recovered,4)}</span>)}
      </div>}
      <p>Both candidates pass the same XOR check. Duplicating P repeats that check. An independent Q supplies a different constraint that can distinguish candidates.</p>
    </div>)}
    {delta&&<p className="note">Parity update · {delta}</p>}
    <div className="truth" aria-label="XOR truth table">{['0 XOR 0 = 0','0 XOR 1 = 1','1 XOR 0 = 1','1 XOR 1 = 0'].map((row,i)=><button key={row} onClick={()=>{setValues([i>=2?'1111':'0000',i%2?'1111':'0000']);setHidden([]);setResult(false);setStep(0);setDelta('')}}>{row}</button>)}</div>
    <p className="note"><strong>Why recovery works.</strong> XOR parity combines all the inputs. XOR it again with the blocks you still have. Each surviving value cancels itself, leaving the missing value. Try hiding a second input to see why one parity value is no longer enough.</p>
  </div>
}
