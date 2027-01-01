const $=s=>document.querySelector(s)
const day=t=>new Date(t+32400000).toISOString().slice(0,10)
const stamp=t=>new Date(t+32400000).toISOString().slice(5,19).replace('T',' ')
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const time=s=>s==null?'—':Math.floor(s/3600)?Math.floor(s/3600)+'h '+Math.floor(s%3600/60)+'m':Math.floor(s/60)+'m '+Math.floor(s%60)+'s'
const avg=g=>g.plays?Math.round(g.seconds/g.plays):null
const num=x=>x.toLocaleString('en-US')
const entries=Object.entries
const empty='<p class="empty">No activity in this period.</p>'
let data,version=0
const post=(url,body='')=>fetch('/'+url,{method:'POST',headers:{'X-Insights':'1'},body})
function locked(){
  version++;data=null;$('#data').replaceChildren();$('#login').hidden=false;$('main').hidden=$('#logout').hidden=true;$('#status').textContent='Private analytics'
}
$('#login').onsubmit=async e=>{
  e.preventDefault();$('#error').textContent=''
  try{
    const r=await post('login',$('#key').value)
    $('#key').value=''
    if(r.ok)await load()
    else $('#error').textContent=r.status===429?'Try again in a minute.':'Check the admin key.'
  }catch{$('#error').textContent='Unable to connect. Try again.'}
}
$('#logout').onclick=async()=>{locked();await post('logout')}
function dates(){
  const n=Number($('#range').value),now=Date.now()
  $('#custom').hidden=!!n
  for(const el of [$('#from'),$('#to')]){el.max=day(now);el.min=day(now-29*864e5)}
  if(n){$('#from').value=day(now-(n-1)*864e5);$('#to').value=day(now)}
}
async function load(){
  dates();const v=++version
  const from=$('#from').value,to=$('#to').value
  if(!from||!to||from>to){$('#note').textContent='Check the selected dates.';return}
  $('#status').textContent='Updating…'
  try{
    const r=await fetch('/report?from='+from+'&to='+to)
    if(v!==version)return
    if(r.status===401)return locked()
    if(!r.ok)throw Error()
    let d=await r.json()
    if(v!==version)return
    data=d;render(d)
    $('#note').textContent='';$('#login').hidden=true;$('main').hidden=$('#logout').hidden=false
    $('#status').textContent='Updated '+stamp(Date.now()).slice(6)+' KST'
  }catch{if(v===version){$('#status').textContent='Refresh failed';$('#note').textContent='Could not load this report. Try Refresh.';if($('main').hidden)locked()}}
}
function table(headers,rows){
  if(!rows.length)return empty
  return '<div class="scroll"><table><thead><tr>'+headers.split('|').map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
}
function bars(items){
  const max=Math.max(1,...items.flatMap(([,g])=>[g.views,g.plays]))
  return '<div class="legend"><span class="violet">● Page views</span><span class="mint">● Plays</span></div><div class="chart"><div class="bars" style="min-width:'+items.length*32+'px">'+items.map(([k,g])=>'<div title="'+esc(k)+' · '+g.views+' views · '+g.plays+' plays"><b style="height:'+100*g.views/max+'%"></b><b style="height:'+100*g.plays/max+'%"></b><span>'+esc(k.slice(-5))+'</span></div>').join('')+'</div></div>'
}
const section=(title,body,cls='')=>'<section class="'+cls+'"><h2>'+title+'</h2>'+body+'</section>'
function list(name,map){
  const items=entries(map).sort((a,b)=>b[1]-a[1])
  return section(name,'<div class="breakdown">'+(items.map(([k,v])=>'<div class="row">'+esc(k)+'<b>'+num(v)+'</b></div><div class="track"><div style="width:'+100*v/items[0][1]+'%"></div></div>').join('')||empty)+'</div>')
}
function render(d){
  const t=d.total,gs=Object.values(d.byGame).sort((a,b)=>b.plays-a.plays||b.views-a.views)
  const hours=d.hours.map((g,h)=>[String(h).padStart(2,'0')+':00',g])
  const cards=[['Live visitors',d.online,'Last 45 seconds'],['Visitors',t.people,d.returning+' returning'],['Page views',t.views,d.sessions+' visits'],['Game plays',t.plays,d.launches+' launch clicks'],['Avg. playtime',time(avg(t)),'Per play'],['Total playtime',time(t.seconds),'Across all games'],['Avg. page time',time(t.views?d.pageSeconds/t.views:null),'Per page view'],['10+ min plays',gs.reduce((n,g)=>n+g.thresholds[2],0),'Including active plays']]
  const thresholds=['1 min','5 min','10 min','30 min'].map((k,i)=>[k+' or more',gs.reduce((n,g)=>n+g.thresholds[i],0)])
  $('#data').innerHTML='<div class="grid cards">'+cards.map(([title,v,s],i)=>'<article><span class="sub">'+title+'</span><strong class="'+(i%4===0?'mint':'')+'">'+num(v)+'</strong><span class="sub">'+s+'</span></article>').join('')+'</div>'+
  '<div class="grid">'+section('Traffic & gameplay',bars(entries(d.days).length===1?hours:entries(d.days)),'wide')+list('Play duration',Object.fromEntries(thresholds))+'</div>'+
  section('Games · ranked by plays',table('Game|Live now|Views|Launches|Players|Plays|Avg. time|Total time|1m+|5m+|10m+|30m+',gs.map(g=>[g.name,g.online,g.views,g.launches,g.people,g.plays,time(avg(g)),time(g.seconds),...g.thresholds])))+
  '<div class="grid">'+list('Visitors by country',d.countries)+list('Visitors by source',d.sources)+list('Visitors by device',d.devices)+'</div>'+
  section('Pages',table('Page|Visitors|Views|Avg. time|Last view · KST',entries(d.pages).sort((a,b)=>b[1].views-a[1].views).map(([k,g])=>[k,g.people,g.views,time(g.seconds/g.views),stamp(g.last)])))+
  section('Hourly activity · KST',bars(hours)+table('Hour|Visitors|Views|Plays|Avg. playtime',hours.filter(([,g])=>g.people).map(([k,g])=>[k,g.people,g.views,g.plays,time(avg(g))])))+
  section('Daily plays by game',table('Date|Visitors|Views|Plays|'+gs.map(g=>g.name).join('|'),entries(d.days).reverse().map(([k,g])=>[k,g.people,g.views,g.plays,...gs.map(x=>x.trend[k]||0)])))+
  section('Recent activity',table('Started · KST|Type|Page or game|Time',d.recent.map(r=>[stamp(r.t),r.kind,r.label,time(r.duration)])))
}
$('#csv').onclick=()=>{
  if(!data)return
  const rows=[['Fun Games With Friends',...Object.keys(data.days).filter((_,i,a)=>!i||i===a.length-1),'KST'],['Visitors',data.total.people],['Views',data.total.views],['Returning',data.returning],['Visits',data.sessions],['Total plays',data.total.plays],['Average seconds',avg(data.total)]]
  for(const el of document.querySelectorAll('section')){
    rows.push([],[el.querySelector('h2').textContent])
    for(const row of el.querySelectorAll('tr,.row'))rows.push(row.matches('tr')?[...row.cells].map(c=>c.textContent):[row.firstChild.textContent,row.lastChild.textContent])
  }
  rows.push([],['Game','Play seconds','Average seconds'],...Object.values(data.byGame).map(g=>[g.name,g.seconds,avg(g)]))
  const blob=new Blob(['\ufeff'+rows.map(r=>r.map(x=>'"'+String(x??'').replaceAll('"','""')+'"').join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='fgwf-'+day(Date.now())+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
for(const el of document.querySelectorAll('select,input[type=date]'))el.onchange=()=>{data=null;$('#data').replaceChildren();load()}
$('#refresh').onclick=load
setInterval(()=>{if(!document.hidden&&$('#login').hidden)load()},30000)
load()
