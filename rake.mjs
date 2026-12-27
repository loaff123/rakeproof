import {columns,grid,sum,validate} from './model.mjs'

// Deliberately simple reference. Fit row then column proportions, clip once.
export function rake(p){
  const total=validate(p)
  let m=p.n.map(row=>row.slice())
  function error(m){
    const cs=columns(m)
    return Math.max(...p.rows.map((v,i)=>Math.abs(v-sum(m[i]))),
      ...p.cols.map((v,j)=>Math.abs(v-cs[j])))
  }
  let k=0
  for(;k<1000&&error(m)>1e-8;k++){
    const rs=m.map(sum)
    m=grid(p,(i,j)=>rs[i]?m[i][j]*(p.rows[i]/rs[i]):0)
    const cs=columns(m)
    m=grid(p,(i,j)=>cs[j]?m[i][j]*(p.cols[j]/cs[j]):0)
  }
  const clipped=grid(p,(i,j)=>Math.min(p.n[i][j]*p.cap/100,Math.max(p.n[i][j]*p.floor/100,m[i][j])))
  const residual=error(clipped)
  const value=sum(grid(p,(i,j)=>p.n[i][j]?clipped[i][j]*p.y[i][j]/p.n[i][j]:0).flat())/total
  return {passes:k,rawResidual:error(m),residual,value:residual<=1e-7?value:null}
}
