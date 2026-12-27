import {readFileSync} from 'node:fs'
import {readTable,parse} from './import.mjs'
import {solve} from './core.mjs'
import {verify} from './verify.mjs'
import * as samples from './samples.mjs'
function read(path,table=true){
  const s=readFileSync(path)
  if(s.length>262144) throw Error('size')
  const text=s.toString('utf8')
  return table?readTable(text):parse(text)
}
try{
  const [cmd,path,file]=process.argv.slice(2)
  if(cmd==='verify'){
    verify(read(path),read(file,false))
    console.log('Verified')
  }else{
    const p=cmd==='solve'?read(path):cmd==='demo'?samples.panel:samples[cmd]
    if(!p)throw Error('usage')
    const z=solve(p)
    verify(p,z)
    console.log(JSON.stringify(z,null,2))
  }
}catch(e){
  console.error('Invalid input or proof. Use demo, archive, gap, solve input.json or verify input.json proof.json.',e.message)
  process.exitCode=1
}
