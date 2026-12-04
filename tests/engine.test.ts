import {describe,it,expect} from 'vitest'
import {binary,capacity,commit,configFor,fail,initialize,levels,next,previous,read,rebuildStep,replace,reset,status,timeline,update,validate,write,xor,type RAIDLevel} from '../src/engine'
let seed=507
const data=Array.from({length:19},()=>{
  seed=(Math.imul(seed,1664525)+1013904223)>>>0
  return seed>>>24
})
const loaded=(level:RAIDLevel,count=configFor(level).count)=>write(initialize({...configFor(level),count}),level===2?[1,0,0,1,0,1,1,0]:data)
describe('configuration and capacity',()=>{
  it.each(levels)('validates RAID %s limits',level=>{
    const c=configFor(level)
    expect(validate(c)).toBe('')
    expect(validate({...c,count:1})).toBeTruthy()
    expect(validate({...c,size:0})).toBeTruthy()
    expect(capacity(c).usable+capacity(c).overhead).toBe(capacity(c).raw)
  })
  it('enforces mirror pairs and teaching layout',()=>{
    expect(validate({...configFor(10),count:5})).toBeTruthy()
    expect(validate({...configFor(2),count:8})).toBeTruthy()
    expect(capacity(configFor(5)).usable).toBe(6)
    expect(capacity(configFor(2)).usable).toBe(8)
    expect(capacity(configFor(6)).guaranteed).toBe(2)
  })
})
describe('data and recovery',()=>{
  it('uses actual XOR',()=>expect(binary(xor([10,12]),4)).toBe('0110'))
  it('fails RAID 0 for every single failure',()=>{
    const a=loaded(0)
    for(const d of a.disks)expect(status(fail(a,d.id))).toBe('Failed')
  })
  it.each([1,3,4,5,10] as const)('rebuilds every single failure for RAID %s',level=>{
    const a=loaded(level)
    for(const d of a.disks){
      let b=replace(fail(a,d.id),d.id)
      expect(b.stripes.every(row=>row[d.id]===null)).toBe(true)
      expect(read(b).event.detail).toBe(read(a).event.detail)
      while(status(b)==='Rebuilding') b=rebuildStep(b)
      expect(b.stripes).toEqual(a.stripes)
    }
  })
  it('rotates RAID 5 parity and updates it via XOR',()=>{
    const a=loaded(5)
    expect(a.stripes.slice(0,4).map(r=>r.findIndex(b=>b?.role==='P'))).toEqual([3,2,1,0])
    const b=update(a,0,255)
    expect(b.stripes[0][3]?.value).toBe(xor([255,data[1],data[2]]))
    expect(status(fail(fail(b,0),1))).toBe('Failed')
  })
  it('matches a known RAID 5 stripe and recovery vector',()=>{
    const a=write(initialize(configFor(5)),[10,12,3])
    expect(a.stripes[0][3]?.value).toBe(5)
    const b=update(a,0,42)
    expect(b.stripes[0][3]?.value).toBe(37)
    const rebuilt=rebuildStep(replace(fail(b,0),0))
    expect(rebuilt.stripes[0][0]?.value).toBe(42)
  })
  it('models RAID 2 recovery using symbolic Hamming positions',()=>{
    const a=loaded(2)
    expect(a.stripes[0].map(b=>b?.role)).toEqual(['H','H','D','H','D','D','D'])
    const b=rebuildStep(replace(fail(a,2),2))
    expect(b.stripes[0][2]?.value).toBeUndefined()
    expect(status(rebuildStep(b))).toBe('Healthy')
    expect(status(fail(fail(a,0),1))).toBe('Failed')
  })
  it('models RAID 6 symbolic rotation and all pairs of failures',()=>{
    const a=loaded(6,6)
    expect(a.stripes.slice(0,2).map(r=>r.map(b=>b?.role))).toEqual([['D','D','D','D','Q','P'],['D','D','D','Q','P','D']])
    for(let i=0;i<6;i++)for(let j=i+1;j<6;j++){
      let b=fail(fail(a,i),j)
      expect(status(b)).toBe('Degraded')
      b=replace(replace(b,i),j)
      while(status(b)==='Rebuilding') b=rebuildStep(b)
      expect(status(b)).toBe('Healthy')
      expect(b.layout).toEqual(a.layout)
    }
    expect(status(fail(fail(fail(a,0),1),2))).toBe('Failed')
  })
  it('distinguishes different and same mirror pairs',()=>{
    const a=loaded(10)
    expect(status(fail(fail(a,0),2))).toBe('Degraded')
    expect(status(fail(fail(a,0),1))).toBe('Failed')
  })
  it('uses already rebuilt blocks but detects remaining unrecoverable stripes',()=>{
    const a=loaded(5)
    const b=rebuildStep(replace(fail(a,0),0))
    expect(b.stripes[0][0]).toEqual(a.stripes[0][0])
    expect(b.stripes[1][0]).toBeNull()
    expect(status(fail(b,1))).toBe('Failed')
  })
  it('restores actual snapshots and resets storage',()=>{
    const a=loaded(5)
    const b=fail(a,1)
    const t=commit(timeline(a),b)
    expect(previous(t).current).toBe(a)
    expect(next(previous(t)).current).toBe(b)
    expect(reset(b).stripes).toEqual([])
    expect(status(reset(b))).toBe('Healthy')
  })
})
