import http from 'node:http'
import {readFileSync} from 'node:fs'
import {randomBytes,timingSafeEqual} from 'node:crypto'
import {summarize,games,day} from './stats.mjs'

const local=process.env.TEST_LOCAL==='1' && !process.env.RENDER
const key=Buffer.from(process.env.ADMIN_KEY||'')
if(key.length<24) throw Error('Set ADMIN_KEY via the environment')
let sql,location=()=>null
if(local){
  const {DatabaseSync}=await import('node:sqlite')
  const db=new DatabaseSync(':memory:')
  sql=async(q,args=[])=>db.prepare(q.replace(/\$\d+/g,'?')).all(...args)
}else{
  if(!process.env.DATABASE_URL)throw Error('Database required')
  const {default:pg}=await import('pg')
  const pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:6,connectionTimeoutMillis:7000})
  pool.on('error',()=>console.error('database connection interrupted'))
  sql=async(q,args)=>(await pool.query(q,args)).rows
  const {default:geo}=await import('geoip-lite')
  location=ip=>geo.lookup(ip)?.country
}
await sql(`CREATE TABLE IF NOT EXISTS activity (
 id text primary key, visitor text not null, kind text not null, label text not null,
 started bigint not null, seen bigint not null, duration integer not null, seq integer not null,
 live integer not null, device text not null, source text not null, country text not null)`)
await sql('CREATE INDEX IF NOT EXISTS activity_time ON activity(started)')
await sql('CREATE INDEX IF NOT EXISTS activity_seen ON activity(seen)')
const home='https://chris2pr.com'
const origins=new Set([home,'https://www.chris2pr.com',...Object.keys(games).slice(0,4).map(k=>'https://'+k+'.chris2pr.com')])
if(local)origins.add('http://localhost:8080')
const files=new Map(['index.html','admin.js','admin.css'].map(n=>['/'+n,readFileSync(new URL(n,import.meta.url))]))
const limits=new Map(),sessions=new Map()
setInterval(()=>{limits.clear();for(const [k,v] of sessions)if(v<Date.now())sessions.delete(k)},60000).unref()
const purge=()=>sql('DELETE FROM activity WHERE started<$1',[Date.now()-30*86400000]).catch(()=>console.warn('cleanup delayed'))
purge();setInterval(purge,3600000).unref()
const uuid=/^[a-f0-9-]{36}$/
function row(b,ip){
  const {id,visitor,kind,label,seq,duration,live,source,device}=b
  if(typeof id!=='string'||typeof visitor!=='string'||!uuid.test(id)||!uuid.test(visitor)||typeof label!=='string')return
  if(kind==='page'){if(!/^\/(?:[a-z0-9-]+\/?){0,1}(?:\/[a-z0-9-]+)?(?:\.html|\/)?$/.test(label)||label.length>100)return}
  else if(!['launch','play'].includes(kind)||!Object.hasOwn(games,label))return
  if(!Number.isInteger(seq)||seq<1||seq>1000000||!Number.isInteger(duration)||duration<0||duration>86400||typeof live!=='boolean')return
  const now=Date.now()
  return [id,visitor,kind,label,now,now,duration,seq,live?1:0,
    ['Desktop','Mobile','Tablet'].includes(device)?device:'Other',
    ['Direct','Google','Instagram','Facebook','YouTube','TikTok','Internal','Other'].includes(source)?source:'Other',location(ip)||'Unknown']
}
async function report(from,to){
  const t=Date.now(),today=day(t)
  if(!from||!to||![from,to].every(x=>/^\d{4}-\d\d-\d\d$/.test(x)&&Number.isFinite(Date.parse(x)))||from>to||to>today||from<day(t-30*86400000))return
  const start=Date.parse(from)-32400000,end=Date.parse(to)+54000000
  async function* stream(){
    let cursor=''
    while(true){
      const batch=await sql('SELECT * FROM activity WHERE started >= $1 AND started < $2 AND id > $3 ORDER BY id LIMIT 5000',[start,end,cursor])
      yield* batch
      if(batch.length<5000)break
      cursor=batch.at(-1).id
    }
  }
  const live=await sql('SELECT DISTINCT visitor,kind,label FROM activity WHERE seen > $1 AND live=1',[t-45000])
  return summarize(stream(),live,start,end)
}
let ranking,expires=0
async function trending(){
  const now=Date.now()
  if(!ranking||expires<now){
    expires=now+60000
    ranking=sql(`SELECT label FROM activity WHERE kind='play' AND started >= $1
      GROUP BY label ORDER BY count(*) DESC, max(started) DESC, label ASC`,[now-86400000])
      .then(rows=>rows.map(row=>row.label).filter(slug=>Object.hasOwn(games,slug)))
      .catch(error=>{expires=0;throw error})
  }
  return ranking
}
const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; form-action 'self'")
  const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(data===undefined?'':JSON.stringify(data))}
  try{
    const url=new URL(req.url,'http://localhost'),path=url.pathname
    if(path==='/trending'&&req.method==='GET'){
      const slugs=await trending()
      res.setHeader('Access-Control-Allow-Origin','*')
      res.setHeader('Cache-Control','public, max-age=60')
      return send(200,{slugs})
    }
    if(path==='/health')return send(200,{ready:true})
    if(req.method==='GET'&&['/','/admin','/admin/'].includes(path)&&path!=='/'){res.writeHead(302,{Location:'/'});return res.end()}
    if(req.method==='GET'&&(path==='/'||files.has(path))){
      res.setHeader('Content-Type',(path.endsWith('.css')?'text/css':path.endsWith('.js')?'text/javascript':'text/html')+'; charset=utf-8')
      return res.end(files.get(path==='/'?'/index.html':path))
    }
    const ip=(req.headers['x-forwarded-for']||'').split(',').at(-1).trim()||req.socket.remoteAddress
    const origin=req.headers.origin
    const limited=(group,max)=>{const k=group+ip;limits.set(k,(limits.get(k)||0)+1);return limits.get(k)>max}
    if(path==='/event'){
      if(!origins.has(origin)||req.method!=='POST')return send(403)
      res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin')
      if(limited('event',600))return send(429)
    } else if(req.method==='POST'&&req.headers['x-insights']!=='1')return send(403)
    let raw=''
    if(req.method==='POST')for await(const buf of req){raw+=buf;if(raw.length>1300)return send(413)}
    if(path==='/event'){
      let b;try{b=JSON.parse(raw)}catch{return send(400)}
      const args=b&&row(b,ip)
      if(!args)return send(400)
      await sql(`INSERT INTO activity VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
        ON CONFLICT(id) DO UPDATE SET seen=excluded.seen,duration=excluded.duration,seq=excluded.seq,live=excluded.live
        WHERE activity.visitor=excluded.visitor AND activity.kind=excluded.kind AND activity.label=excluded.label
        AND activity.seq<excluded.seq AND activity.duration<=excluded.duration`,args)
      return send(204)
    }
    const token=req.headers.cookie?.match(/(?:^|; )insights=([a-f0-9]{64})(?:;|$)/)?.[1]
    const cookie=(v,n)=>res.setHeader('Set-Cookie','insights='+v+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+n+(local?'':'; Secure'))
    if(path==='/login'&&req.method==='POST'){
      if(limited('login',8))return send(429)
      const buf=Buffer.from(raw)
      if(buf.length!==key.length||!timingSafeEqual(buf,key))return send(401)
      const id=randomBytes(32).toString('hex');sessions.set(id,Date.now()+28800000);cookie(id,28800);return send(204)
    }
    if(path==='/logout'&&req.method==='POST'){sessions.delete(token);cookie('',0);return send(204)}
    if(!(sessions.get(token)>Date.now()))return send(401)
    if(path==='/report'&&req.method==='GET'){
      if(limited('read',30))return send(429)
      const data=await report(url.searchParams.get('from'),url.searchParams.get('to'))
      return data?send(200,data):send(400)
    }
    send(404)
  }catch(err){console.error('Insights request failed',err.code||err.name);send(503)}
})
server.listen(process.env.PORT||3000,local?'127.0.0.1':'0.0.0.0')
