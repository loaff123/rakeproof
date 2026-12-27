export function dense(a){
  if(!Array.isArray(a)||a.length>24)return false
  for(let i=0;i<a.length;i++) if(!Object.hasOwn(a,i))return false
  return true
}
export const sum = a => a.reduce((s,x)=>s+x,0)
export const grid = (p, f) => p.rows.map((_,i)=>p.cols.map((_,j)=>f(i,j)))
export const columns = m => m[0].map((_,j)=>sum(m.map(row=>row[j])))
export function validate(p) {
  const int=(x,k)=>Number.isSafeInteger(x)&&x>=0&&x<=k
  const vector=a=>dense(a)&&a.length>=1&&a.length<=12&&a.every(x=>int(x,1000000))
  if (!p||Object.keys(p).sort().join()!=='cap,cols,floor,n,rows,y'||
      !vector(p.rows)||!vector(p.cols)) throw Error('shape')
  const total=sum(p.rows)
  if(!total||total>1000000||total!==sum(p.cols)) throw Error('totals')
  if(!int(p.cap,1000)||!int(p.floor,p.cap)) throw Error('weights')
  for(const m of [p.n,p.y]) if(!dense(m)||m.length!==p.rows.length||
    !m.every(row=>dense(row)&&row.length===p.cols.length&&row.every(x=>int(x,10000)))) throw Error('cells')
  if(p.n.some((row,i)=>row.some((v,j)=>p.y[i][j]>v))) throw Error('counts')
  return total
}
export function gcd(a,b){while(b) [a,b]=[b,a%b];return a}
export function prices(p){
  let unit=1n
  for(const n of p.n.flat()) if(n) unit=unit/gcd(unit,BigInt(n))*BigInt(n)
  return {unit,c:grid(p,(i,j)=>p.n[i][j]?unit*BigInt(p.y[i][j])/BigInt(p.n[i][j]):0n)}
}
export function rate(p,mass){
  const {unit,c}=prices(p)
  let v=0n
  mass.forEach((row,i)=>row.forEach((x,j)=>{v+=BigInt(x)*c[i][j]}))
  const d=unit*BigInt(100*sum(p.rows)),g=gcd(v,d)
  return {fraction:[String(v/g),String(d/g)],value:Number(v*10n**16n/d)/1e16}
}
