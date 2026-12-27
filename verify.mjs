// No search. Check the proposed table, cut and reduced cost inequalities.
import {dense,validate,columns,sum,prices,rate} from './model.mjs'
function check(x){if(!x) throw Error('proof')}
function keys(o,s){check(o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join()===s)}
function nat(x,max){check(Number.isSafeInteger(x)&&x>=0&&x<=max)}
function indices(a,size){
  check(dense(a)&&a.length<=size)
  a.forEach((v,i)=>{nat(v,size-1);check(!i||a[i-1]<v)})
}
const B=BigInt
function primal(p,mass,scale,num,den){
  const max=1000000*scale
  check(dense(mass)&&mass.length===p.rows.length)
  mass.forEach((row,i)=>{
    check(dense(row)&&row.length===p.cols.length)
    row.forEach((x,j)=>{
      nat(x,max)
      const n=B(p.n[i][j])*B(scale)
      check(B(x)*100n>=n*B(p.floor)&&B(x)*B(den)<=n*B(num))
    })
    check(sum(row)===scale*p.rows[i])
  })
  columns(mass).forEach((x,j)=>check(x===scale*p.cols[j]))
}
function endpoint(p,z,sign){
  keys(z,'dual,fraction,mass,value')
  primal(p,z.mass,100,p.cap,100)
  const r=rate(p,z.mass)
  check(dense(z.fraction)&&z.value===r.value&&JSON.stringify(z.fraction)===JSON.stringify(r.fraction))
  const R=p.rows.length
  check(dense(z.dual)&&z.dual.length===R+p.cols.length)
  const h=z.dual.map(x=>{
    check(typeof x==='string'&&/^-?[0-9]{1,700}$/.test(x))
    return B(x)
  })
  const {c}=prices(p)
  z.mass.forEach((row,i)=>row.forEach((x,j)=>{
    const rc=B(sign)*c[i][j]+h[i]-h[R+j]
    if(x<p.cap*p.n[i][j])check(rc>=0n)
    if(x>p.floor*p.n[i][j])check(rc<=0n)
  }))
}
export function verify(p,z){
  validate(p)
  const ns=columns(p.n)
  const a=p.rows.map((v,i)=>100*v-p.floor*sum(p.n[i]))
  const b=p.cols.map((v,j)=>100*v-p.floor*ns[j])
  check(typeof z.feasible==='boolean')
  if(z.excess){
    keys(z,'excess,feasible,minimum')
    keys(z.excess,'amount,index,side')
    const {side,index,amount}=z.excess
    check(side==='left'||side==='right')
    const d=side==='left'?a:b
    nat(index,d.length-1)
    check(!z.feasible&&z.minimum===null&&d[index]<0&&amount===-d[index])
    return true
  }
  check([...a,...b].every(x=>x>=0))
  let top=p.floor,bottom=100
  if(z.binding!==null){
    keys(z.binding,'cols,count,gap,rows')
    const {rows,cols,gap,count}=z.binding
    indices(rows,a.length)
    indices(cols,b.length)
    check(gap===sum(rows.map(i=>a[i]))-sum(cols.map(j=>b[j]))&&gap>0)
    check(count===sum(rows.map(i=>sum(p.n[i].filter((_,j)=>!cols.includes(j))))))
    if(count===0){
      keys(z,'binding,feasible,minimum')
      check(!z.feasible&&z.minimum===null)
      return true
    }
    top=gap+p.floor*count
    bottom=100*count
  }
  keys(z.minimum,'den,num')
  const {num,den}=z.minimum
  nat(num,1000000000)
  nat(den,144000000)
  check(den>0&&B(num)*B(bottom)===B(den)*B(top))
  keys(z.witness,'mass,scale')
  nat(z.witness.scale,144000000)
  check(z.witness.scale>=1)
  primal(p,z.witness.mass,z.witness.scale,num,den)
  check(z.feasible===(num*100<=den*p.cap))
  if(z.feasible){
    keys(z,'binding,feasible,high,low,minimum,witness')
    endpoint(p,z.low,1)
    endpoint(p,z.high,-1)
  }else keys(z,'binding,feasible,minimum,witness')
  return true
}
