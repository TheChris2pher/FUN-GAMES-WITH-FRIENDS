export const games=Object.fromEntries([["achota-drives","ACHOTA DRIVES"],["quizrush","QuizRush"],["cart-rush","CART RUSH"],["flashlight-hide-and-seek","FLASHLIGHT HIDE & SEEK"],["chess","CHESS"],["doodlemat","DOODLEMAT"],["last-station","LAST STATION"],["heist-crew","HEIST CREW 3D"],["loamline","LOAMLINE"],["sinking-island","Sinking Island"],["stickman-blitzknuckle","Stickman: Blitzknuckle"]]
)
export const day=t=>new Date(t+32400000).toISOString().slice(0,10)
const group=()=>({views:0,plays:0,seconds:0,people:new Set()})
const count=(m,k,id)=>(m[k]??=new Set()).add(id)
const sizes=m=>Object.fromEntries(Object.entries(m).map(([k,v])=>[k,v.size]))
export async function summarize(rows,live,start,end){
  const now=new Set(),days={},pages={},devices={},countries={},sources={},visits=new Map()
  const byGame=Object.fromEntries(Object.entries(games).map(([slug,name])=>[slug,{name,...group(),launches:0,online:new Set(),thresholds:[0,0,0,0],trend:{}}]))
  for(const e of live){now.add(e.visitor);if(e.kind==='play')byGame[e.label]?.online.add(e.visitor)}
  for(let t=start;t<end;t+=86400000)days[day(t)]=group()
  const hours=Array.from({length:24},group),total=group(),recent=[]
  let pageSeconds=0,launches=0
  for await(const r of rows){
    const {kind,label,visitor,duration,device,country,source}=r,t=Number(r.started),d=day(t)
    const groups=[total,days[d],hours[(new Date(t).getUTCHours()+9)%24]]
    const game=byGame[label]||byGame[label.split('/')[2]]
    if(kind==='launch'){launches++;if(game)game.launches++;continue}
    if(!visits.has(visitor))visits.set(visitor,[])
    visits.get(visitor).push([t,Number(r.seen)])
    count(devices,device,visitor);count(countries,country,visitor);count(sources,source,visitor)
    if(kind==='page'){
      const page=pages[label]??={...group(),last:0}
      page.last=Math.max(t,page.last);page.seconds+=duration;page.people.add(visitor);page.views++
      pageSeconds+=duration
      if(game&&label.startsWith('/games/'))game.views++
      for(const g of groups)g.views++
    }else{
      if(!game)continue
      groups.push(game)
      game.trend[d]=(game.trend[d]||0)+1
      for(const g of groups){g.plays++;g.seconds+=duration}
      ;[60,300,600,1800].forEach((s,i)=>{if(duration>=s)game.thresholds[i]++})
    }
    for(const g of groups)g.people.add(visitor)
    if(recent.length<60||t>recent.at(-1).t){
      recent.push({t,kind,label:kind==='page'?label:game.name,duration})
      recent.sort((a,b)=>b.t-a.t);recent.length=Math.min(60,recent.length)
    }
  }
  let returning=0,sessions=0
  for(const spans of visits.values()){
    let last=0,n=0
    for(const [t,e] of spans.sort((a,b)=>a[0]-b[0])){
      if(t-last>=1800000)n++
      last=Math.max(last,e)
    }
    sessions+=n;if(n>1)returning++
  }
  for(const g of [total,...Object.values(days),...hours,...Object.values(byGame),...Object.values(pages)]){
    g.people=g.people.size;if(g.online)g.online=g.online.size
  }
  return {total,online:now.size,launches,pageSeconds,returning,sessions,byGame,pages,days,hours,devices:sizes(devices),sources:sizes(sources),countries:sizes(countries),recent}
}
