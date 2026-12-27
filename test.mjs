import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {execFileSync,spawnSync} from 'node:child_process'
import {solve} from './core.mjs'
import {verify} from './verify.mjs'
import {validate,sum} from './model.mjs'
import {archive,panel,gap} from './samples.mjs'
import {rake} from './rake.mjs'
import {readTable,parse,template} from './import.mjs'
const check=p=>{
  const z=solve(p)
  assert.equal(verify(p,z),true)
  assert.equal(verify(p,parse(JSON.stringify(z))),true)
  return z
}
const one={rows:[1],cols:[1],n:[[1]],y:[[1]],floor:0,cap:100}
test('published historical figures and the unweighted rate',()=>{
  const z=check(archive)
  assert.equal(validate(archive),4526)
  assert.equal(sum(archive.y.flat()),1755)
  assert.equal(rake(archive).value,1755/4526)
  assert(z.low.value<1755/4526&&1755/4526<z.high.value)
  assert.deepEqual(z.minimum,{num:1,den:1})
})
test('known opposing tables',()=>{
  const z=check({...one,rows:[1,1],cols:[1,1],n:[[1,1],[1,1]],y:[[1,0],[0,1]]})
  assert.deepEqual([z.low.value,z.high.value],[0,1])
  assert.deepEqual(z.minimum,{num:1,den:2})
})
test('a joint bottleneck that passes individual checks',()=>{
  for(const [i,row] of gap.n.entries())assert(sum(row)*3>=gap.rows[i])
  gap.cols.forEach((v,j)=>assert(sum(gap.n.map(r=>r[j]))*3>=v))
  const z=check(gap)
  assert(!z.feasible)
  assert.deepEqual(z.binding,{rows:[0,1],cols:[0,1],count:6,gap:6000})
  assert(check({...gap,cap:1000}).feasible)
  assert.equal(rake(gap).value,null)
})
test('no finite upper bound repairs missing sample',()=>{
  const z=check({...one,n:[[0]],y:[[0]]})
  assert.equal(z.minimum,null)
  assert.equal(z.binding.count,0)
})
test('excess at the floor and fixed weights',()=>{
  assert.equal(check({...one,n:[[2]],floor:60}).excess.amount,20)
  assert.equal(check({...one,floor:100}).binding,null)
  assert.equal(check({...one,rows:[10],cols:[10],floor:1000,cap:1000}).high.value,1)
})
test('changing cap can only widen the range',()=>{
  let last
  for(let cap=100;cap<=1000;cap++){
    const z=check({...panel,cap})
    assert.equal(z.feasible,cap>=263)
    if(!z.feasible)continue
    if(last)assert(last.low.value>=z.low.value&&last.high.value<=z.high.value)
    last=z
  }
})
test('maximum total and minimum cell with unattainable slider cap',()=>{
  const z=check({...one,rows:[1000000],cols:[1000000]})
  assert.deepEqual(z.minimum,{num:1000000,den:1})
  assert(!z.feasible)
})
test('replay every sample and verify CLI input parity',()=>{
  for(const [name,p] of Object.entries({archive,panel,gap})){
    const raw=readFileSync('evidence/'+name+'.json','utf8')
    assert.deepEqual(check(p),parse(raw))
    assert.equal(execFileSync('node',['cli.mjs',name],{encoding:'utf8'}),raw)
    assert.deepEqual(readTable(readFileSync('examples/'+name+'.json','utf8')),p)
  }
  assert.equal(spawnSync('node',['cli.mjs','verify','examples/panel.csv','evidence/rejected.json']).status,1)
})
test('reject weight, margin, dimensions and cell violations',()=>{
  for(const patch of [{n:[[0]]},{cap:1001},{floor:101},{n:[[10001]]},{y:[[0.4]]},{rows:[1,1]},{rows:[2]},{cols:[]},{rows:[0],cols:[0]},{x:1},{rows:Array(13).fill(1)}])
    assert.throws(()=>solve({...one,...patch}))
  assert.throws(()=>readTable(JSON.stringify(one).replace('100','100.00000000000000001')))
})
test('reject sparse arrays even outside JSON',()=>{
  const p={...one,rows:[0,1],n:[[0],[0]],y:[[0],[0]]}
  const mass=Array(2)
  mass[0]=Array(1)
  const fake={value:0,fraction:['0','1'],mass,dual:['0','0','0']}
  assert.throws(()=>verify(p,{minimum:{num:0,den:1},binding:null,witness:{scale:100,mass},feasible:true,low:fake,high:fake}))
  assert.throws(()=>solve({...one,n:[Array(1)]}))
})
test('reject a plausible table with reversed endpoints, forged prices and a false cut',()=>{
  for(const damage of [
    z=>z.low=z.high,
    z=>z.high.dual.fill('0'),
    z=>z.low.mass[0][0]++,
    z=>z.witness.mass[0][0]++,
    z=>z.minimum.num++,
    z=>z.binding.count--,
    z=>z.high.fraction[1]='4',
    z=>z.feasible=false
  ]){
    const z=solve(panel)
    damage(z)
    assert.throws(()=>verify(panel,z))
  }
})
test('paste from a spreadsheet or export, without silently dropping rows',()=>{
  const s=template(panel)
  for(const text of [s,s.replaceAll(',','\t'),s.split('\n').reverse().slice(-1).concat(s.split('\n').slice(1).reverse()).join('\n')])assert.deepEqual(readTable(text),panel)
  for(const bad of [s+'\n'+s.split('\n')[1],s.split('\n').slice(0,-1).join('\n'),s.replace('210','209'),s.replace('52','=1+1'),s.replace('350','310')])
    assert.throws(()=>readTable(bad))
})
test('a transpose gives the same sharp fractions',()=>{
  const tr=a=>a[0].map((_,j)=>a.map(r=>r[j]))
  const other=check({...panel,n:tr(panel.n),y:tr(panel.y),rows:panel.cols,cols:panel.rows})
  const z=solve(panel)
  for(const e of ['low','high'])assert.deepEqual(z[e].fraction,other[e].fraction)
})
test('the slider can recover from a clipped IPF failure',()=>{
  const p={...panel,cap:263}
  assert(rake(p).residual>2.53)
  assert(check(p).feasible)
  assert(!check({...p,cap:262}).feasible)
})
