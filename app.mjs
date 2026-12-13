import {derive,load,saved,remember,forget,tab as session} from './access.mjs?v=5'
let keys=null,trusted=false,loading=true
import {start,day,today,iso,current,dateOf,plan,cloud,recovery,dedup,sum} from './model.mjs'
const $=id=>document.getElementById(id), modal=$('modal'), colors=['#68baff','#ff592d','#56dab0'], R=Math.round
const demo={ftp:160,trainer:145,weight:75,rides:[],health:[]}
let data=demo, source='示例',week=current(),sessions,tab=0,interval,controller=0
let params={},imports=[],apple=[]
const fmt=t=>iso(t).slice(5).replace('-','.'), pad=x=>String(x).padStart(2,'0')
function popup(html){
 modal.classList.remove('focus')
 clearInterval(interval)
 $('body').innerHTML=html+'<div id="message" role="status"></div>'
 modal.showModal(); modal.scrollTop=0
}
modal.querySelector('.close').onclick=()=>modal.close()
modal.onclose=()=>{modal.classList.remove('focus');clearInterval(interval);$('body').replaceChildren()}
const graph=d=>'<div class="graph">'+d.blocks.map((x,j)=>'<i style="--j:'+j+';flex:'+x.m+';height:'+Math.min(100,100*(x.lo+x.hi)/2/d.ftp)+'%"></i>').join('')+'</div>'
function view(){
 const map=new Map(data.health.map(x=>[x[0],x]))
 for(const row of apple){
  const prev=map.get(row[0])||[]
  map.set(row[0],row.map((v,i)=>v||prev[i]))
 }
 return {...demo,...Object.fromEntries(Object.entries(data).filter(([,v])=>v)),...params,rides:dedup([...imports,...data.rides]),health:[...map.values()]}
}
function render(){
 const D=view(),F=D.ftp,W=D.weight
 $('sync').querySelector('span').textContent=source==='示例'?'解锁数据':source
 $('trust').hidden=!keys
 $('trust').textContent=trusted?'已记住 ✓':'记住此设备'
 const locked=source==='示例'&&!Object.keys(params).length
 const stamp=data.updated?new Date(data.updated+28800000).toISOString().slice(5,16).replace('T',' '):data.sync||''
 $('numbers').hidden=locked
 $('numbers').style.display=locked?'none':'flex'
 $('numbers').innerHTML=[['功率体重比',(F/W).toFixed(2),'W/kg'],['户外 FTP',F,'W'],['目标功率',Math.ceil(W*3),'W']].map(([l,x,u])=>'<div><small>'+l+'</small><b>'+x+'</b><span>'+u+'</span></div>').join('')
 $('edit').textContent=loading?'正在检查个人数据…':locked?'尚未解锁 · 查看我的数据 ↗':source+' · '+stamp+'  调整参数 ↗'
 $('edit').classList.toggle('locked',locked)
 $('edit').disabled=loading
 const state=$('healthState')
 const newest=D.rides[0]?.[0].slice(0,10)
 const stale=data.updated&&Date.now()-data.updated>14*3600000
 const warning=data.local?'本机副本':data.fallback?'基础快照 · 云端读取失败':data.missingBase?'仅有云端摘要':stale?'更新延迟':source
 state.style.setProperty('--signal',locked?'#999':data.local||data.fallback||data.missingBase||stale?'#ffb354':'#56dab0')
 const activity=D.rides.length+' 条骑行'+(newest?' · 最近 '+newest.slice(5).replace('-','.'):'')
 state.textContent=loading?'正在核对数据…':locked&&!imports.length?'私人数据已锁定 · 首次使用请解锁':(data.local||data.fallback||data.missingBase||stale?warning+' · ':'')+activity
 const {days,mon,notes}=plan(week,D,$('mode').selectedIndex,$('feel').selectedIndex)
 sessions=days
 $('wk').textContent='W'+pad(week+1)+' / 52'
 $('range').textContent=fmt(mon)+' — '+fmt(mon+6*day)
 $('prev').disabled=!week;$('next').disabled=week===51
 const total=days.reduce((a,d)=>a+d.total,0)
 $('status').innerHTML=(locked?'<em>示例计划　</em>':'')+'<b>'+days.filter(d=>d.total).length+' 节课 · '+(total>=60?Math.floor(total/60)+' 小时 ':'')+(total%60||!total?total%60+' 分':'')+'</b>　'+notes
 $('cards').innerHTML=days.map((d,i)=>{
  const peak=Math.max(0,...d.blocks.map(x=>x.hi))
  const done=D.rides.filter(r=>r[0].startsWith(d.date))
  return '<article style="--n:'+i+';--c:'+colors[i]+'"><div class="flex"><span class="day">'+['周二晚','周六','周日'][i]+'　<small>'+d.date.slice(5).replace('-','.')+'</small></span><span class="tag">'+(!d.total?'REST':i===0||i===1&&$('mode').selectedIndex===2?'INDOOR':'OUTDOOR')+'</span></div><div class="flex work"><h3>'+d.title+'</h3><div><b>'+d.total+'</b><small>MIN</small></div></div><small>'+(peak?'计划上限 '+peak+' W':'放松双腿，充分恢复')+(done.length?'　已骑 '+sum(done)+' 分':'')+'</small>'+graph(d)+'<button class="open flex">查看训练详情<span>↗</span></button></article>'
 }).join('')
 document.querySelectorAll('article').forEach((a,i)=>a.onclick=()=>work(i))
 $('note').textContent=(data.fallback?'云端暂不可用，显示基础快照。':data.missingBase?'基础快照不可用，当前仅显示云端数据。':'')+'其他日期休息。周六若已骑到接近阈值，请重新同步记录或选择「腿沉」，周日不补课。'
 if(tab===1)analysis(D)
 if(tab===2)year()
}
function work(i){
 const d=sessions[i]
 popup('<div style="--c:'+colors[i]+'"><div class="tag">'+d.date+' / '+d.total+' MIN</div><h3>'+d.title+'</h3><p>'+d.desc+'</p>'+(d.total?graph(d)+'<div id="cue"></div>'+d.blocks.map((x,j)=>'<div id="b'+j+'" class="step flex"><span>'+x.name+'</span><b>'+x.lo+'–'+x.hi+' W</b><span>'+x.m+' 分</span></div>').join('')+'<div class="flex"><button id="run" class="primary">开始计时</button><button id="focus" class="secondary">沉浸模式</button><button id="reset" class="secondary">重置</button></div><p>仅供室内或出发前使用。关闭窗口会停止计时。</p>':'')+'</div>')
 if(!d.total)return
 let elapsed=0,run=0
 function tick(){
  let left=Math.floor((elapsed+(run?Date.now()-run:0))/1000),cue=''
  const progress=Math.min(100,100*left/(d.total*60))
  d.blocks.forEach((x,j)=>{
   const here=left>=0&&left<x.m*60
   $('b'+j).classList.toggle('active',here)
   left-=x.m*60
   if(here){
    const next=d.blocks[j+1]
    cue='<div class="phase">'+x.name+'　/　'+(j+1)+' OF '+d.blocks.length+'</div><div class="clock">'+pad(Math.floor(-left/60))+':'+pad(-left%60)+'</div><div class="watts">'+x.lo+'–'+x.hi+' W</div><div class="meter"><i style="width:'+progress+'%"></i></div><small>'+(next?'下一段　'+next.name+' · '+next.m+' 分 · '+next.lo+'–'+next.hi+' W':'最后一段')+'</small>'
   }
  })
  $('cue').innerHTML=cue||'训练完成'
  if(!cue){clearInterval(interval);$('run').disabled=true}
 }
 $('focus').onclick=()=>{
  const active=modal.classList.toggle('focus')
  $('focus').textContent=active?'返回分段':'沉浸模式'
  modal.scrollTop=0
  tick()
 }
 $('reset').onclick=()=>work(i)
 $('run').onclick=()=>{
  if(run){elapsed+=Date.now()-run;run=0;clearInterval(interval);$('run').textContent='继续'}
  else{run=Date.now();$('run').textContent='暂停';tick();interval=setInterval(tick,500);modal.scrollTop=0}
 }
}
function analysis(D){
 const mon=today()-day*((new Date(today()).getUTCDay()+6)%7)
 const mins=Array.from({length:8},(_,i)=>sum(D.rides.filter(r=>Math.floor((dateOf(r)-mon)/(day*7))===i-7)))
 const {alerts,metrics:[sl,hr,hrv]}=recovery(D.health)
 const speed=r=>r[5]?(3.6*r[5]/r[1]).toFixed(1):'—'
 const long=D.rides.find(r=>r[6]!=='台'&&r[1]>=3600&&r[5])
 if(source==='示例'&&!imports.length&&!apple.length){
  $('analysis').innerHTML='<h2>骑行分析</h2><p>解锁私人快照或连接 Intervals.icu，查看你的实际骑行记录。</p><button id="connect" class="primary">解锁我的数据</button>'
  $('connect').onclick=()=>$('sync').click()
  return
 }
 $('analysis').innerHTML='<h2>骑行分析</h2><p>'+source+' · '+(data.sync||'连接数据后查看最近 90 天')+'　'+D.rides.length+' 条去重骑行 · 本页导入 '+imports.length+' 份 FIT、'+apple.length+' 天健康记录</p><div class="box"><h3>近八周 / 分钟</h3><div class="chart">'+mins.map((m,i)=>'<div><p>'+m+'</p><div class="graph"><i style="--c:'+(i===7?colors[1]:colors[0])+';--j:'+i+';height:'+100*m/Math.max(1,...mins)+'%"></i></div><small>'+fmt(mon-(7-i)*7*day)+'</small></div>').join('')+'</div><p>'+(long?'最近一次有距离的户外长骑 '+long[0].slice(0,10)+' · '+R(long[1]/60)+' 分钟 · '+speed(long)+' km/h。未区分单骑和跟骑。':'还没有一小时以上的户外长骑记录。')+'</p></div><div class="box"><h3>恢复信号</h3><p>睡眠 '+(sl?(sl/60).toFixed(1)+' h':'—')+'　静息心率 '+(hr||'—')+'　HRV '+(hrv||'—')+'</p><small>'+(alerts.join(' · ')||'未触发减量提示')+'。只用今昨两天的最新值。最近 28 天至少有 7 个历史读数才比较中位数，睡眠或 HRV 低 20%、静息心率高 10% 各算一项，两项触发减量。缺失不代表恢复良好。</small></div><div class="box"><h3>骑行记录</h3><table><tr><th>日期</th><th>分钟</th><th>均瓦</th><th>加权</th><th>心率</th><th>km/h</th></tr>'+D.rides.map(r=>'<tr>'+[r[0].slice(0,10)+' '+r[6],R(r[1]/60),...r.slice(2,5).map(x=>x?R(x):'—'),speed(r)].map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</table></div>'
}
function year(){
 $('year').innerHTML='<h2>年度路线</h2><p>2026.12.14 — 2027.12.12　每四周减量，每八周使用同一设备复测 FTP。速度请在相近风况与路线下比较。</p>'+[
 [1,12,'基础耐力','先稳定完成 90 分钟，再逐步延长到两小时。'],
 [13,24,'甜点区与节奏','累计可控的持续输出。每四周选择平路往返，记录一小时单骑均瓦和末段体感。'],
 [25,36,'单骑巡航','用周六替代强度课，60 → 90 → 120 分钟。先保持后程功率，再看能否稳住 30 km/h。'],
 [37,48,'三小时轮换','先跟稳小组，再练 15–30 秒短领骑。记录掉队次数和末小时体感。'],
 [49,52,'复测与调整','分别检验 3 W/kg、单骑和团骑。未达标的专项延伸到第二年。']
 ].map(([a,b,n,t])=>'<div class="box"><div class="flex"><h3><em class="readout">'+pad(a)+'</em> '+n+'</h3><button class="secondary" data-w="'+(a-1)+'">W'+pad(a)+'–'+b+' ↗</button></div><p>'+t+'</p></div>').join('')
 document.querySelectorAll('[data-w]').forEach(x=>x.onclick=()=>{week=Number(x.dataset.w);show(0)})
}
function show(i){
 tab=i;document.querySelectorAll('nav button').forEach((x,j)=>x.classList.toggle('on',i===j))
 document.querySelectorAll('section').forEach((x,j)=>x.hidden=i!==j)
 render()
 if(i||innerWidth<851)document.querySelectorAll('section')[i].scrollIntoView({block:'start',behavior:paused?'instant':'smooth'})
}
document.querySelectorAll('nav button').forEach((x,i)=>x.onclick=()=>show(i))
$('prev').onclick=()=>{week--;render()};$('next').onclick=()=>{week++;render()};$('now').onclick=()=>{week=current();render()}
$('feel').onchange=$('mode').onchange=render
$('edit').onclick=()=>{
 if(source==='示例'&&!Object.keys(params).length)return $('sync').click()
 const D=view()
 popup('<h2>功率参数</h2><p>按当前体重计算 3 W/kg 目标。调整只在当前页面生效。</p><form id="values">'+['ftp','trainer','weight'].map((k,i)=>'<label>'+['户外 FTP / W','室内 FTP / W','体重 / kg'][i]+'<input type="number" name="'+k+'" min="'+(i===2?30:50)+'" max="'+(i===2?250:600)+'" step="0.1" required value="'+D[k]+'"></label>').join('')+'<button class="primary">重新计算</button></form>')
 $('values').onsubmit=e=>{e.preventDefault();params=Object.fromEntries([...new FormData(e.target)].map(([k,v])=>[k,+v]));render();modal.close()}
}
function apply(d,label){
 loading=false;data=d;source=label;params={};render()
}
function restore(d){
 apply(d,d.local?'离线副本':d.updated?'云端同步':'私人快照')
}
$('trust').onclick=()=>{
 if(trusted)return $('sync').click()
 popup('<h2>记住此设备？</h2><p>此浏览器会保存解密权限和一份加密离线副本。以后直接打开站点就能看到个人骑行和健康数据。请仅在自己的设备上启用，其他能使用此浏览器的人也能查看。</p><button class="primary" id="confirmTrust">确认记住</button>')
 $('confirmTrust').onclick=async()=>{
  try{await remember(keys);trusted=true;const old=session();session(old?.direct?{direct:old.direct,at:old.at}:null);render();modal.close()}
  catch{$('message').textContent='浏览器不允许保存，请使用普通浏览窗口。'}
 }
}
$('sync').onclick=()=>{
 popup('<h2>数据中心</h2><p>'+source+' · '+(data.sync||'未解锁')+'。'+(trusted?'此浏览器已记住，退出可移除授权。':'默认仅在当前标签页保留。')+'</p>'+
 (keys?'<button class="primary" id="reload">刷新云端数据</button> '+(!trusted?'<button id="keep" class="secondary">记住此设备</button>':''):'<h3>私人训练台</h3><input id="code" type="password" placeholder="输入私人解锁码" autocomplete="off"><button id="unlock" class="primary">解锁我的数据</button>')+
 '<p>云端计划每天 08:17、14:17、22:17 更新（北京时间），实际运行可能延迟。手机首次可用私人二维码进入。</p><button id="clear" class="secondary">退出并忘记此设备</button><hr><h3>Intervals.icu 直连</h3><p>只读最近 90 天，API Key 不保存。直连结果仅在此标签页保留。</p><input id="key" type="password" placeholder="Intervals.icu API Key" autocomplete="off"><button class="secondary" id="live">同步最新数据</button><hr><h3>从设备补充</h3><p>iGPSPORT 功率 FIT 或 Apple 健康日报 JSON 仅在本页合并，刷新后清除。跨设备更新请先同步至 Intervals.icu。</p><input type="file" id="files" multiple accept=".fit,.FIT,.json">')
 const msg=$('message')
 function bind(id,field,fn,label){
  const btn=$(id)
  btn.onclick=async()=>{
   const value=$(field).value.trim()
   if(!value){msg.textContent='请先输入'+$(field).placeholder;return}
   const ticket=++controller;btn.disabled=true;msg.textContent='正在读取…'
   try{
    const entry=id==='unlock'?await derive(value):null
    const d=entry?await load(entry):await fn(value)
    if(ticket!==controller||!msg.isConnected)return
    if(entry){keys=entry;session({code:value});restore(d)}
    else{session({...session(),direct:d,at:Date.now()});apply(d,label)}
    modal.close();show(1)
   }catch{msg.textContent='未能读取，请检查网络和输入内容。原有记录保留。'}
   finally{btn.disabled=false}
  }
 }
 bind('live','key',cloud,'实时同步');if($('unlock'))bind('unlock','code',null,'私人快照')
 if($('keep'))$('keep').onclick=()=>$('trust').click()
 if($('reload'))$('reload').onclick=async()=>{
  const ticket=++controller
  msg.textContent='正在读取…'
  try{
   const d=await load(keys,{trusted,manual:true})
   if(ticket!==controller||!msg.isConnected)return
   if(d.local||d.fallback){msg.textContent='云端暂未更新，保留当前数据。';return}
   const old=session();session(old?.code?{code:old.code}:null)
   restore(d);modal.close()
  }catch{msg.textContent='更新失败，原有记录保留。'}
 }
 $('files').onchange=async e=>{
  const files=[...e.target.files]
  try{
   const {parse}=await import('./import.mjs')
   const parsed=await Promise.all(files.map(parse))
   if(!msg.isConnected)return
   for(const [type,row] of parsed)(type==='fit'?imports:apple).push(row)
   modal.close();show(1)
  }catch{msg.textContent='导入失败。请检查 FIT 会话或日报 JSON 格式。'}
 }
 $('clear').onclick=async()=>{
  controller++
  try{await forget()}catch{if(trusted){msg.textContent='无法移除授权，请清理此站点数据。';return}}
  imports=[];apple=[];keys=null;trusted=false;apply(demo,'示例');modal.close()
  if('BroadcastChannel' in window){const ch=new BroadcastChannel('sl8-apex-exit');ch.postMessage('exit');ch.close()}
 }
}
const canvas=document.querySelector('canvas'),ctx=canvas.getContext('2d')
let paused=matchMedia('(prefers-reduced-motion: reduce)').matches,raf
const trails=Array.from({length:50},()=>[Math.random(),Math.random(),Math.random(),Math.random()])
function frame(t){
 const w=canvas.width,h=canvas.height
 ctx.clearRect(0,0,w,h)
 for(const [a,b,c,d] of trails){
  const x=w*(1.25-((a+t*(.00012+c*.00037))%1)*1.6), y=b*h-(x-w*.5)*.11,l=(.01+d**6*.21)*w
  const g=ctx.createLinearGradient(x,y,x+l,y-l*.11)
  g.addColorStop(0,'transparent');g.addColorStop(1,'rgba(255,87,28,'+(.09+c*.45)+')')
  ctx.strokeStyle=g;ctx.lineWidth=d*1.6;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+l,y-l*.11);ctx.stroke()
 }
 raf=requestAnimationFrame(frame)
}
function resize(){canvas.width=canvas.clientWidth;canvas.height=canvas.clientHeight}
function motion(){
 cancelAnimationFrame(raf);resize();document.body.classList.toggle('paused',paused);$('fx').textContent=paused?'▶':'Ⅱ'
 if(!paused)raf=requestAnimationFrame(frame)
}
window.onresize=resize;$('fx').onclick=()=>{paused=!paused;motion()};motion();render()
if('BroadcastChannel' in window){
 const ch=new BroadcastChannel('sl8-apex-exit')
 ch.onmessage=()=>{session(null);location.reload()}
}
async function boot(){
 const fragment=location.hash.startsWith('#k=')?location.hash.slice(3):''
 if(fragment)history.replaceState(null,'',location.pathname)
 const ticket=++controller
 const old=session()
 try{
  const device=await saved()
  const code=fragment||old?.code
  const entry=code?await derive(code):device
  const direct=!fragment&&old?.direct
  const d=entry?await load(entry,{trusted:!!device}).catch(()=>null):null
  if(ticket!==controller)return
  if(entry&&!d&&!direct)throw Error()
  keys=entry;trusted=!!device
  if(d)session(trusted?null:{code})
  if(direct&&(!d||old.at>(d.updated||0))){session(old);apply(direct,'直连快照')}
  else if(d)restore(d)
  else apply(demo,'示例')
 }catch{
  if(ticket!==controller)return
  trusted=!!(await saved());apply(demo,'示例');$('sync').click();$('message').textContent='未能解锁，请检查私人入口或网络后刷新。'
 }
}
boot()

let installPrompt
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{})
window.addEventListener('beforeinstallprompt',event=>{
 event.preventDefault()
 installPrompt=event
})
$('install').onclick=async()=>{
 if(installPrompt){
  const prompt=installPrompt
  installPrompt=null
  await prompt.prompt()
  return
 }
 popup('<h2>添加到主屏幕</h2><p>iPhone 或 iPad　用 Safari 打开站点，在分享菜单选择「添加到主屏幕」。</p><p>安卓手机　用 Chrome 打开站点，在菜单中查找「安装应用」或「添加到主屏幕」。电脑也可以收藏网址。</p><p>主屏幕图标只保存普通网址。首次从图标启动时，如果显示锁定，请用私人解锁码再次授权，选择「记住此设备」。保持联网打开一次，完成缓存后即可离线查看上次的加密记录。</p>')
}
if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)$('install').hidden=true
