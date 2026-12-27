import {grid,sum,columns} from './model.mjs'
import {rake} from './rake.mjs'
import {solve} from './core.mjs'
import {verify} from './verify.mjs'
import {panel,archive,gap} from './samples.mjs'
import assert from 'node:assert/strict'
const seed=27593
let s=seed
const int=n=>((s=(Math.imul(s,1664525)+1013904223)>>>0)>>>4)%n
function field(k,stress=false){
  const side=stress?12:2+int(6)
  const p={rows:Array(side).fill(0),cols:Array(side).fill(0),floor:[0,50,100][k%3],cap:200+int(201)}
  p.n=grid(p,()=>stress?1000+int(5500):int(5)?1+int(80):0)
  p.n[0][0]=40
  p.y=grid(p,(i,j)=>int(p.n[i][j]+1))
  const m=grid(p,(i,j)=>{
    const n=p.n[i][j],lo=Math.ceil(n*p.floor/100),hi=Math.floor(n*p.cap/100)
    return k%2?lo+int(hi-lo+1):int(2)?lo:hi
  })
  p.rows=m.map(sum)
  p.cols=columns(m)
  if(!sum(p.rows)||sum(p.rows)>1000000)return field(k,stress)
  if(!stress&&k%4===3)p.cap=100
  return p
}
function run(p){
  let t=performance.now()
  const b=rake(p)
  const baseMs=performance.now()-t
  t=performance.now()
  const z=solve(p)
  verify(p,z)
  const exactMs=performance.now()-t
  assert(Math.max(baseMs,exactMs)<2000)
  if(b.value!==null)assert(z.feasible&&z.low.value<=b.value+1e-7&&z.high.value>=b.value-1e-7)
  return {feasible:z.feasible,ipf:b.value!==null,converged:b.rawResidual<=1e-8,residual:b.residual,
    width:z.feasible?z.high.value-z.low.value:null,exactMs,baseMs}
}
const records=[],failures=[]
for(let k=0;k<200;k++){
  const p=field(k),r=run(p)
  if(r.feasible&&!r.ipf)failures.push({index:k,input:p})
  records.push(r)
}
function ms(a){
  a.sort((x,y)=>x-y)
  return {median:(a[a.length/2-1]+a[a.length/2])/2,p95:a[Math.ceil(a.length*.95)-1],max:a.at(-1)}
}
const stress=Array.from({length:50},(_,k)=>run(field(k,true)))
assert(stress.every(r=>r.feasible))
const counts={
  seed,trials:records.length,feasible:records.filter(r=>r.feasible).length,
  validClipped:records.filter(r=>r.ipf).length,
  failedAfterConvergence:records.filter(r=>r.feasible&&!r.ipf&&r.converged).length,
  undecidedFeasible:records.filter(r=>r.feasible&&!r.converged).length,
  baseline:ms(records.map(x=>x.baseMs)),exact:ms(records.map(x=>x.exactMs)),
  stress50:ms(stress.map(x=>x.exactMs)),
  samples:{panel:rake(panel),archive:rake(archive),gap:rake(gap)},
  peakKiB:process.resourceUsage().maxRSS
}
console.log(JSON.stringify({counts,records,stress,failures},null,2))
