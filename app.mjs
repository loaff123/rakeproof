import {readTable,template,parse} from './import.mjs'
import {solve} from './core.mjs'
import {verify} from './verify.mjs'
import {sum,grid} from './model.mjs'
import {rake} from './rake.mjs'
import {panel,archive,gap} from './samples.mjs'
const $=id=>document.getElementById(id)
const cases={panel,gap,archive}
let zh=false,key='panel',p=structuredClone(panel),z,mode='diff',cell=[0,0],worker,curve=[]
const t=(en,cn)=>zh?cn:en
const label=(id,a,b)=>$(id).textContent=t(a,b)
const percent=x=>(x*100).toFixed(2)+'%'
const fmt=x=>String(+x.toFixed(4))
const weight=x=>(x/100).toFixed(2)+'×'
const at=i=>String.fromCharCode(65+i)
const col=j=>'C'+(j+1)
const rc=(i,j)=>at(i)+' · '+col(j)
const minTick=()=>z.minimum?Math.ceil(z.minimum.num*100/z.minimum.den):Infinity
const custom=()=>key==='custom'
function labels(){
  document.documentElement.lang=zh?'zh-Hans':'en'
  document.title=t('RakeProof · Survey weight audit','RakeProof · 调查权重审计')
  const names={
    panel:t('Community panel · simulated','社区调查 · 模拟'),
    gap:t('Sparse sample · simulated','稀疏样本 · 模拟'),
    archive:t('Berkeley 1973 · public counts','伯克利 1973 · 公开计数'),
    custom:t('Your table','自定义表格')
  }
  $('case').replaceChildren(...Object.keys(cases).map(k=>new Option(names[k],k)))
  $('case').value=key
  label('lang','简体中文','English')
  label('tag','Survey weight audit','调查权重审计')
  label('caseLabel','Dataset','案例')
  label('edit','Edit data','编辑数据')
  label('export','↓ Input JSON','↓ 输入 JSON')
  label('curveTitle','Range by weight cap','不同上限下的范围')
  label('unit','25 points max','最多 25 点')
  label('capLabel','Weight cap','权重上限')
  label('matrixTitle','Inside the table','单元格明细')
  label('low','Lower end','下界权重')
  label('high','Upper end','上界权重')
  label('diff','Weight shift','权重变化')
  label('sample','Yes / n','是 / 样本')
  label('proofLabel','02  /  Constraint check','02  /  约束检验')
  label('baselineTitle','Rake, then clip','迭代配平后截断')
  label('proof','↓ Proof JSON','↓ 证明 JSON')
  label('csv','↓ Cells CSV','↓ 明细 CSV')
  label('help','Read the model and its limits','模型说明与适用边界')
  label('template','↓ Input CSV','↓ 输入 CSV')
  label('audit','Verify proof','验证证明')
  label('dialogTitle','Edit aggregate counts','编辑汇总计数')
  label('close','Cancel','取消')
  label('apply','Check & use table','校验并应用')
  label('format','Paste aggregate JSON or the complete Input CSV (commas or tabs). rows and cols are target totals, n is sample size and y is the yes count in each cell. Set floor and cap in hundredths (350 means 3.5). Use integers and no personal data.','粘贴汇总 JSON 或完整的输入 CSV（逗号或制表符分隔）。rows 和 cols 是行列目标，n 是各格样本数，y 是其中回答“是”的人数。floor 和 cap 以百分之一为单位（350 代表 3.5）。只用整数，不要输入个人资料。')
  $('json').setAttribute('aria-label',t('Paste data','粘贴数据'))
  $('matrix').setAttribute('aria-label',t('Inspect cells','检查单元格'))
  $('notes').replaceChildren(...[
    t('Each person in a cell receives the same continuous weight. The two target margins are fixed. Empty cells stay empty. Changing a cap never changes the floor. The line connects sampled caps. Each slider result is solved separately.','同一格内每人使用相同的连续权重。两组边际总数固定，空格保持为空。改变上限不会改变下限。折线连接抽样点，滑块所在值单独精确求解。'),
    t('These are attainable extremes, not sampling confidence limits. Choosing weights because of the outcome can bias an estimate. Use this to test sensitivity, never to pick a preferred result. Values on screen are rounded. The proof contains exact fractions.','这里显示可达到的极值，并非抽样置信区间。按结果选权重会引入偏差，请仅用于敏感性检查。界面数字有舍入，证明文件含精确分数。'),
    t('Panel and sparse examples are fictional. The panel asks about support for extended hours. Berkeley uses public UCBAdmissions counts for six departments A–F. C1 and C2 follow the source categories male and female. Only the margins are fixed for this exercise. The recorded admission share is known.','社区延长开放时间调查与稀疏案例均为模拟。伯克利案例使用 UCBAdmissions 六系公开录取计数，A–F 为院系，C1、C2 分别沿用原表男、女分类。练习仅固定行列总数，历史录取率已知。')
  ].map(s=>{const el=document.createElement('p');el.textContent=s;return el}))
  label('foot','Runs in this tab. Download your input before closing or refreshing. MIT licence.','在当前标签页内计算。关闭或刷新前请下载输入。MIT 许可。')
}
function plot(){
  const el=$('chart')
  const say=(a,b)=>el.textContent=t(a,b)
  if(minTick()>1000)return say('No feasible cap within this slider.','在滑块范围内没有可行上限。')
  if(!curve)return say('Curve unavailable. The current cap was checked separately.','曲线不可用。当前上限已单独验证。')
  if(!curve.length)return say('Calculating the curve…','正在计算曲线…')
  if(curve.length===1){
    const one=curve[0], interval=percent(one.l)+' – '+percent(one.h)
    return say('Only 10× is feasible on the slider. '+interval,'滑块内仅 10× 可行。'+interval)
  }
  const x=c=>46+314*(c-p.floor)/Math.max(1,1000-p.floor)
  const a=curve.at(-1)
  const low=Math.max(0,Math.floor(100*a.l-2)),high=Math.min(100,Math.ceil(100*a.h+2))
  const y=v=>12+112*(high-v*100)/(high-low)
  const path=field=>curve.map(d=>x(d.cap)+','+y(d[field]))
  const line=(a,b,c,d,color='#567274')=>'<line x1="'+a+'" y1="'+b+'" x2="'+c+'" y2="'+d+'" stroke="'+color+'"/>'
  const txt=(a,b,s)=>'<text x="'+a+'" y="'+b+'" fill="#deeeeb" font-size="13">'+s+'</text>'
  const dot=(v,c)=>'<circle cx="'+x(c)+'" cy="'+y(v)+'" r="4" fill="#e1ff84"/>'
  let svg=''
  for(const v of [low,(low+high)/2,high])svg+=line(46,y(v/100),360,y(v/100))+txt(0,y(v/100)+4,v+'%')
  svg+='<polygon points="'+path('l').concat(path('h').reverse()).join(' ')+'" fill="#50d0ae" opacity=".27"/>'
  for(const f of ['l','h'])svg+='<polyline fill="none" stroke="#8ff1d1" stroke-width="2.2" points="'+path(f).join(' ')+'"/>'

  svg+=line(x(p.cap),6,x(p.cap),130,'#e1ff84')
  if(z.feasible)svg+=dot(z.low.value,p.cap)+dot(z.high.value,p.cap)
  svg+=txt(43,147,weight(p.floor))+txt(321,147,'10×')
  el.innerHTML='<svg role="img" aria-label="'+t('Feasible rate range versus cap. At ten ','可行范围随上限变化。上限为十时 ')+percent(a.l)+' – '+percent(a.h)+'" viewBox="0 0 374 155">'+svg+'</svg>'
}
function sweep(){
  worker?.terminate()
  worker=null
  curve=[]
  if(minTick()>1000)return
  try{
    const w=new Worker('./curve.mjs',{type:'module'})
    worker=w
    w.onmessage=e=>{if(w===worker){curve=e.data;plot();w.terminate()}}
    w.onerror=e=>{e.preventDefault();if(w===worker){curve=null;plot();w.terminate()}}
    w.postMessage({p,start:minTick()})
  }catch{curve=null}
}
function inspect(i,j){
  cell=[i,j]
  const n=p.n[i][j]
  let s=rc(i,j)+'  ·  '+p.y[i][j]+' / '+n
  if(n){
    s+=' ('+percent(p.y[i][j]/n)+')'
    if(z.feasible){
      const l=z.low.mass[i][j]/100,h=z.high.mass[i][j]/100
      s+=t('  ·  Weight ','  ·  权重 ')+fmt(l/n)+' → '+fmt(h/n)+t('  ·  Weighted count ','  ·  加权人数 ')+fmt(l)+' → '+fmt(h)
    }
  }else s+=t('  ·  Empty cells carry no mass.','  ·  空格不能分配权重。')
  $('detail').textContent=s
  for(const b of $('matrix').querySelectorAll('button')){
    const active=b.dataset.key===cell.join()
    b.classList.toggle('selected',active)
    b.setAttribute('aria-pressed',active)
  }
}
function matrix(){
  const feasible=z.feasible
  if(!feasible)mode='sample'
  for(const id of ['low','high','diff','sample']){
    $(id).setAttribute('aria-pressed',id===mode)
    $(id).disabled=!feasible&&id!=='sample'
  }
  label('status',feasible?'Proof checked':'Conflict checked',feasible?'证明已验证':'冲突已验证')
  const table=document.createElement('table')
  const row=table.insertRow()
  function th(row,value){
    const h=document.createElement('th')
    h.textContent=value
    row.append(h)
  }
  th(row,'')
  p.cols.forEach((v,j)=>th(row,col(j)))
  th(row,'Σ')
  p.rows.forEach((v,i)=>{
    const tr=table.insertRow()
    th(tr,at(i))
    p.cols.forEach((_,j)=>{
      const b=document.createElement('button')
      const n=p.n[i][j]
      let s='—',tint='#eff2ee'
      if(mode==='sample'){
        s=p.y[i][j]+' / '+n
        if(z.binding&&z.binding.rows.includes(i)&&!z.binding.cols.includes(j))tint='#fee4bb'
      }else if(n){
        const v=(mode==='diff'?z.high.mass[i][j]-z.low.mass[i][j]:z[mode].mass[i][j])/(100*n)
        s=(mode==='diff'&&v>0?'+':'')+v.toFixed(2)
        const alpha=.07+.38*Math.min(1,Math.abs(v)*100/Math.max(1,p.cap))
        tint='rgba('+(v<0?'227,128,49':'31,173,149')+','+alpha+')'
      }
      b.style.backgroundColor=tint
      b.textContent=s
      b.dataset.key=[i,j].join()
      b.setAttribute('aria-label',rc(i,j)+' '+s)
      b.onclick=()=>inspect(i,j)
      tr.insertCell().append(b)
    })
    th(tr,v)
  })
  const last=table.insertRow()
  th(last,'Σ')
  p.cols.forEach(x=>th(last,x))
  th(last,sum(p.rows))
  $('matrix').replaceChildren(table)
  const note=mode==='diff'?t('Upper minus lower weight.','上界权重减下界权重。'):mode==='sample'?t('Gold marks cells crossing the limiting cut.','金色表示跨越约束割的格子。'):t('Weight per respondent.','每份样本的权重。')
  $('hint').textContent=note+t(' Σ shows targets. Select a cell for details.',' Σ 表示目标总数。选择格子查看详情。')
  inspect(...cell)
}
function explain(){
  const m=z.minimum,d=z.binding,b=rake(p)
  const value=m?fmt(m.num/m.den)+'×':''
  label('cutTitle',m?'Minimum cap ≈ '+value:'No upper cap can fix this',m?'最低上限 ≈ '+value:'仅放宽上限无法配平')
  if(z.excess){
    const e=z.excess
    $('cut').textContent=(e.side==='left'?at(e.index):col(e.index))+t(' exceeds its target at the floor by ',' 在下限时已超出目标 ')+fmt(e.amount/100)+t('. Lower the floor or review the margins.','。请降低下限或检查目标。')
  }else if(!d)label('cut','The floor alone meets all margins.','下限已经满足全部边际总数。')
  else{
    const r=d.rows.map(at).join(', '),outside=p.cols.map((_,j)=>j).filter(j=>!d.cols.includes(j)).map(col).join(', ')
    const gap=fmt(d.gap/100)
    const deficit=Math.max(0,d.gap-d.count*(p.cap-p.floor))/100
    $('cut').textContent=t('After the floor, '+r+' must allocate at least '+gap+' more weighted people to '+outside+'. Only '+d.count+' observations can carry that amount.',
    '分配下限后，行 '+r+' 还须向 '+outside+' 分配至少 '+gap+' 人的权重，只有 '+d.count+' 份样本可承担。')+
      (m?t(' Exact cap ',' 精确下界 ')+m.num+'/'+m.den+'.':'')+
      (deficit?t(' Short by ',' 当前缺口 ')+fmt(deficit)+'.':'')
  }
  $('baseline').textContent=b.value!==null?t('The clipped estimate is '+percent(b.value)+'. Both margins hold to 0.0000001. This is one possible choice.','截断后估计为 '+percent(b.value)+'，两组边际误差不超过千万分之一。这只是其中一种选择。'):
    t('Largest target miss after clipping is '+b.residual.toPrecision(4)+'. A failed fit alone cannot establish impossibility.','截断后最大边际偏差为 '+b.residual.toPrecision(4)+'。拟合失败本身无法证明无解。')
}
function render(){
  z=solve(p)
  verify(p,z)
  const count=sum(p.n.flat()),raw=count?percent(sum(p.y.flat())/count):'—'
  label('context',key==='archive'?'01  /  Historical replay · UCBAdmissions':custom()?'01  /  Custom counts':'01  /  Simulated fieldwork',
    key==='archive'?'01  /  历史回放 · UCBAdmissions':custom()?'01  /  自定义计数':'01  /  模拟调查')
  label('question',key==='panel'?'How much support for longer hours?':key==='archive'?'What do the margins tell us?':'How far can the yes share move?',
    key==='panel'?'多少人支持延长开放时间？':key==='archive'?'只用边际总数能推断什么？':'“是”的占比能变化多少？')
  $('cap').min=p.floor
  $('cap').value=p.cap
  $('capValue').value=weight(p.cap)
  $('cap').setAttribute('aria-valuetext',weight(p.cap))
  label('floor','Floor '+weight(p.floor),'下限 '+weight(p.floor))
  $('fit').disabled=minTick()>1000
  label('fit',minTick()<=1000?'Try '+weight(minTick()):'Review inputs',minTick()<=1000?'试用 '+weight(minTick()):'请检查输入')
  $('facts').replaceChildren(...[[t('Sample','样本'),count],[t('Target','目标'),sum(p.rows)],[t('Unweighted','未加权'),raw]].map(([s,v])=>{
    const el=document.createElement('span'),num=document.createElement('b')
    num.textContent=v
    el.append(num,s)
    return el
  }))
  if(z.feasible){
    $('result').textContent=percent(z.low.value)+' – '+percent(z.high.value)
    const pp=((z.high.value-z.low.value)*100).toFixed(2)
    label('take','The same margins allow a spread of '+pp+' percentage points. This measures sensitivity to weights, not sampling uncertainty.',
      '边际总数相同，结果仍可相差 '+pp+' 个百分点。这里衡量权重敏感性，并非抽样不确定性。')
  }else{
    label('result','No feasible weights','没有可行权重')
    label('take','The constraints conflict. See the checked inequality below before changing the survey design.','当前约束存在冲突。调整调查设计前，请查看下方已验证的不等式。')
  }
  plot()
  matrix()
  explain()
}
function load(k){
  key=k
  p=structuredClone(cases[k])
  cell=[0,0]
  mode='diff'
  labels()
  curve=[]
  render()
  sweep()
}
$('case').onchange=e=>load(e.target.value)
$('lang').onclick=()=>{zh=!zh;labels();render()}
$('cap').oninput=e=>{p.cap=Number(e.target.value);if(custom())cases.custom.cap=p.cap;render()}
$('fit').onclick=()=>{p.cap=minTick();if(custom())cases.custom.cap=p.cap;render()}
for(const m of ['low','high','diff','sample'])$(m).onclick=()=>{mode=m;matrix()}
let audit=false
const modal=document.querySelector('dialog')
$('json').oninput=()=>{$('error').textContent='';$('error').className=''}
$('audit').onclick=()=>{
  audit=true
  label('dialogTitle','Verify against current inputs','按当前输入验证')
  label('format','Paste a proof JSON. This checks the mathematics against your current table and bounds. It cannot authenticate a file.','粘贴证明 JSON。验证器会根据当前表格和上下限核查数学结论，无法验证文件身份。')
  label('apply','Check proof','检查证明')
  $('error').textContent=''
  $('json').value=''
  modal.showModal()
  $('json').focus()
}
$('edit').onclick=()=>{
  audit=false
  labels()
  $('error').textContent=''
  $('json').value=JSON.stringify(p,null,2).replace(/\[\s+([0-9,\s]+)\]/g,(_,a)=>'['+a.replace(/\s/g,'')+']')
  modal.showModal()
  $('json').focus()
}
$('close').onclick=()=>modal.close()
$('apply').onclick=()=>{
  try{
    if(audit){
      if($('json').value.length>262144)throw Error('size')
      verify(p,parse($('json').value))
      label('error','Valid for the current table and bounds.','与当前表格和约束一致。')
      $('error').className='success'
      return
    }
    const x=readTable($('json').value)
    verify(x,solve(x))
    cases.custom=x
    load('custom')
    modal.close()
    $('edit').focus()
  }catch(e){
    $('error').className=''
    if(audit){
      label('error','Proof rejected. Check the data, cap and certificate.','证明被拒绝，请检查数据、上限和证书。')
      return
    }
    const messages={
      header:['Use the Input CSV header and eight integers per line.','请使用输入 CSV 表头和每行八个整数。'],
      rectangle:['Include each cell once, indexed from 1.','行列从 1 开始，每格恰好一次。'],
      repeat:['Targets and weight limits must agree across rows.','各记录的目标与权重限制必须一致。'],
      totals:['Both margins must total the same number from 1 to 1,000,000.','行列合计必须相同，介于 1 和 1,000,000。'],
      weights:['Use 0 ≤ floor ≤ cap ≤ 1000.','需要 0 ≤ floor ≤ cap ≤ 1000。'],
      counts:['Yes count exceeds sample size.','回答“是”的人数超过样本。'],
      cells:['Match the grid to the margins. Use 0 to 10,000 per cell.','格子须对应行列数，每格 0 到 10,000。']
    }
    label('error',...(messages[e.message]||['Check JSON, the six fields and 1–12 categories per axis.','检查 JSON、六个字段与每轴 1–12 个类别。']))
  }
}
function save(name,s,type='application/json'){
  const a=document.createElement('a')
  a.download='rakeproof-'+name
  a.href=URL.createObjectURL(new Blob([s+'\n'],{type}))
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
$('template').onclick=()=>save('input.csv',template(p),'text/csv')
$('export').onclick=()=>save('input.json',JSON.stringify(p,null,2))
$('proof').onclick=()=>save('proof.json',JSON.stringify(z,null,2))
$('csv').onclick=()=>{
  const lines=grid(p,(i,j)=>{
    const n=p.n[i][j],r=[at(i),col(j),p.rows[i],p.cols[j],n,p.y[i][j],p.floor,p.cap,z.feasible]
    for(const e of ['low','high']){
      const m=z[e]?.mass[i][j]
      r.push(m??'',n&&z.feasible?m/(100*n):'')
    }
    return r.join(',')
  })
  save('cells.csv',['row,column,row_target,col_target,n,yes,floor_x100,cap_x100,feasible,low_mass_x100,low_weight,high_mass_x100,high_weight',...lines.flat()].join('\r\n'),'text/csv')
}
load('panel')
