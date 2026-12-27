import {solve} from './core.mjs'
import {verify} from './verify.mjs'
self.onmessage=({data:{p,start}})=>{
  const curve=[]
  for(let i=0;i<=24;i++){
    const cap=Math.round(start+(1000-start)*i/24)
    if(curve.at(-1)?.cap===cap)continue
    const x={...p,cap},z=solve(x)
    verify(x,z)
    curve.push({cap,l:z.low.value,h:z.high.value})
  }
  self.postMessage(curve)
}
