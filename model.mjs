export const day=86400000, start=Date.UTC(2026,11,14)
export const iso=t=>new Date(t).toISOString().slice(0,10)
export const today=()=>Date.parse(iso(Date.now()+8*3600000))
export const current=()=>Math.min(51,Math.max(0,Math.floor((today()-start)/(7*day))))
export const dateOf=r=>Date.parse(r[0].slice(0,10))
export const sum=rides=>Math.round(rides.reduce((s,r)=>s+r[1],0)/60)
export function dedup(rows){
 const out=[]
 const score=r=>10*(r[6]==='FIT')+2*!!r[2]+!!r[5]
 for(const r of [...rows].sort((a,b)=>score(b)-score(a))){
  if(out.some(b=>Math.abs(Date.parse(b[0])-Date.parse(r[0]))<Math.min(900,b[1]*.4,r[1]*.4)*1000&&Math.abs(b[1]-r[1])<Math.max(120,r[1]*.25)))continue
  out.push(r)
 }
 return out.sort((a,b)=>b[0].localeCompare(a[0]))
}
export async function cloud(key){
 const from=iso(today()-90*day)
 async function get(name){
  const res=await fetch('https://intervals.icu/api/v1/athlete/0/'+name+'?oldest='+from+'&newest='+iso(today())+'&limit=500',{headers:{Authorization:'Basic '+btoa('API_KEY:'+key)},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(25000)})
  if(!res.ok)throw Error('Intervals.icu 请求失败 '+res.status)
  return res.json()
 }
 const [rows,h]=await Promise.all([get('activities'),get('wellness').catch(()=>null)])
 const indoor=a=>/virtual|indoor|trainer|zwift|mywhoosh|rouvy|ve200/i.test([a.type,a.source,a.device_name,a.name].join(' '))
 const a=rows.filter(r=>/ride/i.test(r.type)&&r.start_date_local&&r.moving_time).sort((a,b)=>b.start_date_local.localeCompare(a.start_date_local))
 const last=(k,i)=>a.find(x=>x[k]&&(i===undefined||indoor(x)===i))?.[k]
 return {ftp:last('icu_ftp',false),trainer:last('icu_ftp',true),weight:last('icu_weight'),sync:iso(today()),rides:a.map(r=>[r.start_date_local.slice(0,19),r.moving_time,r.icu_average_watts,r.icu_weighted_avg_watts,r.average_heartrate,r.icu_distance||r.distance,indoor(r)?'台':'路']),health:h?.map(x=>[x.id,x.sleepSecs/60,x.restingHR,x.hrv]).filter(x=>x.slice(1).some(Boolean))||[]}
}
export function recovery(rows){
 const alerts=[],metrics=[]
 for(let i=1;i<=3;i++){
  const cur=rows.filter(r=>r[i]>0&&Date.parse(r[0])<=today()&&today()-Date.parse(r[0])<=28*day).sort((a,b)=>b[0].localeCompare(a[0]))
  const past=cur.slice(1).map(r=>r[i]).sort((a,b)=>a-b)
  const med=(past[Math.floor((past.length-1)/2)]+past[Math.floor(past.length/2)])/2
  const fresh=cur.length&&today()-Date.parse(cur[0][0])<=day
  if(fresh&&past.length>=7&&(i===2?cur[0][i]>med*1.1:cur[0][i]<med*.8))alerts.push(['','睡眠偏短','静息心率偏高','HRV 偏低'][i])
  metrics.push(fresh?cur[0][i]:null)
 }
 return {alerts,metrics}
}
export function plan(w,{ftp:F,trainer:I,rides,health},mode=0,feel=0){
 const mon=start+w*7*day, p=w%4,b=Math.floor(w/4), now=w===current(),easy=p===3||w>=48
 const sat=rides.filter(r=>dateOf(r)===mon+5*day)
 const hard=sat.some(r=>r[1]>=1800&&((r[3]||r[2])>=.85*F||r[4]>=150))
 const recent=rides.filter(r=>dateOf(r)>=mon-21*day&&dateOf(r)<mon)
 const low=now&&rides.length>0&&!recent.some(r=>r[1]>=4500)
 const alerts=now?recovery(health).alerts:[]
 const soft=feel===1||alerts.length>=2||low,rest=feel===2,base=easy||soft||w<2
 let mins=easy||soft?90:Math.min(180,90+15*Math.min(b,5)+15*p)
 if(now&&rides.length)mins=Math.min(mins,Math.max(90,15+Math.floor(Math.max(0,...recent.map(r=>r[1]))/900)*15))
 function build(index,title,desc,ftp,total,work=[],intensity=[.60,.72]){
  const blocks=[]
  function add(m,lo,hi,name){if(m>0)blocks.push({m,lo:Math.round(lo*ftp),hi:Math.round(hi*ftp),name})}
  if(total&&!rest){
   const warm=index===1?15:index===0?10:5,cool=index===1?10:5
   add(warm,.45,.58,'渐进热身')
   if(work.length){
    const [n,len,lo,hi,gap]=work
    for(let i=0;i<n;i++){
     if(i)add(gap,.5,.6,'组间恢复')
     add(len,lo,hi,'第 '+(i+1)+' 组')
    }
   }
   add(total-cool-blocks.reduce((s,x)=>s+x.m,0),...intensity,index===2?'轻松转腿':'稳定骑行')
   add(cool,.4,.5,'放松')
  }
  return {title:blocks.length?title:'完全休息',desc:blocks.length?desc:'不补课，可以散步或做舒缓拉伸。',blocks,total:rest?0:total,ftp,date:iso(mon+[1,5,6][index]*day)}
 }
 const quality=!base&&mode!==0,group=!base&&mode===0
 const t=build(0,!quality?'有氧耐力':b<6?'甜点区间歇':'阈值间歇',quality?'保持坐姿，最后一组仍能控制踏频。':'能完整说话，保持轻快踏频，留力周末。',I,60,quality?[b<3?2:3,b<3?8+p*2:8+p,b<6?.86:.93,b<6?.92:.98,4]:[],[.59,.70])
 const s=build(1,group?(b>=9?'跟队轮换':'节奏长骑'):mode===2?'室内耐力':'户外耐力',group?'若跟队已接近阈值，取消额外间歇并缩至 90 分钟。不要为守均速追车。'+(b>=9?'短领骑 15–30 秒，回队充分恢复。':''):'以能交谈为准，避开快组。比上次顺利完成的长骑最多多骑 15 分钟。',mode===2?I:F,mins,group&&b<9?[p===2?3:2,b<3?8:12,.78,.87,5]:[])
 const light=mode===0||easy||soft
 const u=build(2,'主动恢复','只走平路，不冲坡，双腿沉重就停。',F,hard||feel===1||alerts.length>=2?0:light?30:45+10*p,[],light?[.45,.55]:[.55,.65])
 return {days:[t,s,u],mon,easy,notes:[rest?'全周休息':easy?'减量周':base?'恢复节奏':group?'周六质量课':'周二质量课',low?'近三周未见 75 分钟长骑，保守起步':'',...alerts,hard?'周六强度较高，周日休息':''].filter(Boolean).join(' · ')}
}
