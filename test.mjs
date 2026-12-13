import {plan,recovery,iso,today,day,dedup} from './model.mjs'
import assert from 'node:assert/strict'
const D={ftp:160,trainer:145,rides:[],health:[]}
for(let w=0;w<52;w++)for(let mode=0;mode<3;mode++)for(let feel=0;feel<3;feel++){
 const {days:[a,b,c]}=plan(w,D,mode,feel)
 if(feel!==2){
  assert.equal(a.total,60);assert(b.total>=90&&b.total<=180)
  assert(c.total<=65&&c.blocks.every(x=>x.hi<=D.ftp*.65))
  if(mode===0)assert(a.blocks.every(x=>x.hi<=D.trainer*.71))
 }
 for(const d of [a,b,c])assert.equal(d.total,d.blocks.reduce((a,x)=>a+x.m,0))
}
const r=['2027-01-23T12:04:00',6000,145,148,150,50000,'路']
assert.equal(plan(5,{...D,rides:[r]}).days[2].total,0)
assert.equal(dedup([r,r]).length,1)
const h=Array.from({length:10},(_,i)=>[iso(today()-i*day),i?440:240,i?60:75,50])
assert.equal(recovery(h).alerts.length,2)
assert.equal(recovery(h.slice(2)).alerts.length,0)
console.log('468 weekly scenarios and recovery checks passed')
