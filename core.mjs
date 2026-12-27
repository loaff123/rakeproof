import {validate,grid,sum,columns,prices,rate,gcd} from './model.mjs'

// Subtract the floor first. Residual totals are in hundredths of a person.
function residual(p){
  const left=p.rows.map((r,i)=>100*r-p.floor*sum(p.n[i]))
  const ns=columns(p.n), right=p.cols.map((v,j)=>100*v-p.floor*ns[j])
  return {left,right}
}
function transport(p,{left,right},span,den,sign=0){
  // Flow unit is 1/(100*den). Reverse arcs let a later path undo a choice.
  const R=left.length,C=right.length,S=R+C,T=S+1,V=T+1
  const adj=Array.from({length:V},()=>[])
  function edge(u,v,cap,cost=0n){
    const a={v,cap,cost},b={v:u,cap:0,cost:-cost}
    a.back=b
    b.back=a
    adj[u].push(a)
    adj[v].push(b)
    return a
  }
  left.forEach((x,i)=>edge(S,i,x*den))
  right.forEach((x,j)=>edge(R+j,T,x*den))
  const c=sign?prices(p).c:null
  const cells=grid(p,(i,j)=>edge(i,R+j,p.n[i][j]*span,sign?BigInt(sign)*c[i][j]:0n))
  let need=sum(left)*den
  while(need){
    const prev=Array(V),dist=Array(V).fill(null)
    dist[S]=0n
    for(let k=1;k<V;k++){
      let change=false
      for(let u=0;u<V;u++)if(dist[u]!==null)for(const a of adj[u])if(a.cap){
        const d=dist[u]+a.cost
        if(dist[a.v]===null||d<dist[a.v]){
          dist[a.v]=d
          prev[a.v]=a
          change=true
        }
      }
      if(!change)break
    }
    if(dist[T]===null){
      const rows=left.map((_,i)=>i).filter(i=>dist[i]!==null)
      const cols=right.map((_,j)=>j).filter(j=>dist[R+j]!==null)
      const gap=sum(rows.map(i=>left[i]))-sum(cols.map(j=>right[j]))
      const count=sum(rows.map(i=>sum(p.n[i].filter((_,j)=>!cols.includes(j)))))
      return {cut:{rows,cols,gap,count}}
    }
    let step=need
    for(let v=T;v!==S;v=prev[v].back.v)step=Math.min(step,prev[v].cap)
    for(let v=T;v!==S;v=prev[v].back.v){
      prev[v].cap-=step
      prev[v].back.cap+=step
    }
    need-=step
  }
  const mass=grid(p,(i,j)=>p.floor*den*p.n[i][j]+cells[i][j].back.cap)
  if(!sign)return {mass}
  // Shortest distances from a virtual source give feasible reduced costs.
  const h=Array(V).fill(0n)
  for(let k=0;k<V;k++){
    let change=false
    for(let u=0;u<V;u++)for(const a of adj[u])if(a.cap&&h[a.v]>h[u]+a.cost){
      h[a.v]=h[u]+a.cost
      change=true
    }
    if(!change)break
    if(k===V-1)throw Error('negative cycle')
  }
  return {...rate(p,mass),mass,dual:h.slice(0,S).map(String)}
}

function threshold(p,b){
  let span=0,den=1,binding=null
  for(;;){
    const {cut,mass}=transport(p,b,span,den)
    if(!cut){
      const a=p.floor*den+span,d=100*den,g=gcd(a,d)
      return {minimum:{num:a/g,den:d/g},binding,witness:{scale:100*den,mass}}
    }
    if(!cut.count)return {minimum:null,binding:cut}
    if(cut.gap*den<=span*cut.count)throw Error('cut did not advance')
    const g=gcd(cut.gap,cut.count)
    span=cut.gap/g
    den=cut.count/g
    binding=cut
  }
}
export function solve(p){
  validate(p)
  const b=residual(p)
  for(const side of ['left','right']){
    const index=b[side].findIndex(x=>x<0)
    if(index>=0)return {feasible:false,minimum:null,excess:{side,index,amount:-b[side][index]}}
  }
  const proof=threshold(p,b)
  const m=proof.minimum
  if(!m||m.num*100>m.den*p.cap)return {...proof,feasible:false}
  return {...proof,feasible:true,low:transport(p,b,p.cap-p.floor,1,1),
    high:transport(p,b,p.cap-p.floor,1,-1)}
}
