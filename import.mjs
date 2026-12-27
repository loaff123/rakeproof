import {validate} from './model.mjs'

export function parse(s){
  return JSON.parse(s,(_,v,ctx)=>{
    if(typeof v==='number'&&ctx?.source!==undefined&&Number.isInteger(v)&&!/^\d+$/.test(ctx.source)) throw Error('integer')
    return v
  })
}
// A complete rectangle prevents silent missing data.
export const header='row,col,row_target,col_target,n,yes,floor_x100,cap_x100'
export function readTable(s){
  if(s.length>65536)throw Error('shape')
  s=s.trim()
  if(s.startsWith('{')){
    const p=parse(s)
    validate(p)
    return p
  }
  const [h,...lines]=s.split(/\r?\n/)
  const sep=h.includes('\t')?'\t':','
  if(h.split(sep).join(',')!==header||!lines.length||lines.length>144)throw Error('header')
  const rows=new Map(),cols=new Map(),cells=new Map()
  let cap,floor
  function set(map,k,v){
    if(map.has(k)&&map.get(k)!==v)throw Error('repeat')
    map.set(k,v)
  }
  for(const line of lines){
    const a=line.split(sep).map(x=>x.trim())
    if(a.length!==8||a.some(x=>!/^\d{1,7}$/.test(x)))throw Error('header')
    const [i,j,r,c,n,y,l,u]=a.map(Number)
    if(i<1||j<1||i>12||j>12||cells.has(i+','+j))throw Error('rectangle')
    if(cells.size&&(floor!==l||cap!==u))throw Error('repeat')
    floor=l
    cap=u
    set(rows,i,r)
    set(cols,j,c)
    cells.set(i+','+j,[n,y])
  }
  const margins=m=>Array.from({length:m.size},(_,i)=>m.get(i+1))
  const p={rows:margins(rows),cols:margins(cols),cap,floor}
  function matrix(k){
    return p.rows.map((_,i)=>p.cols.map((_,j)=>{
      const v=cells.get([i+1,j+1].join())
      if(!v)throw Error('rectangle')
      return v[k]
    }))
  }
  p.n=matrix(0)
  p.y=matrix(1)
  validate(p)
  return p
}
export function template(p){
  validate(p)
  return [header,...p.n.flatMap((row,i)=>row.map((n,j)=>
    [i+1,j+1,p.rows[i],p.cols[j],n,p.y[i][j],p.floor,p.cap].join(',')))].join('\n')
}
