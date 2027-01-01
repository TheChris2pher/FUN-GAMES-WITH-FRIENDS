'use strict';
const icons={
flag:'M4 2h2v1c6-4 9 4 15 0v12c-6 4-10-4-15 0v7H3V2z',
pause:'M5 4h5v16H5zM14 4h5v16h-5z',
audio:'M2 9h4l6-5v16l-6-5H2z M15 7Q21 12 15 17L14 15Q18 12 14 9Z M18 4Q28 12 18 20L17 18Q25 12 17 6Z',
mute:'M2 9h4l6-5v16l-6-5H2zM15 8l3 3 3-3 1.5 1.5-3 3 3 3L21 17l-3-3-3 3-1.5-1.5 3-3-3-3z',
help:'M9 9H5C4 0 20 0 19 9C18 13 14 12 14 16H10C10 10 15 11 15 8C15 5 9 5 9 9ZM10 18h4v4h-4z',
people:'M10 3a4.4 4.4 0 1 0 0 8.8A4.4 4.4 0 0 0 10 3M2 21v-2q0-6 8-6t8 6v2ZM16 4a4 4 0 1 1 0 7q2-4 0-7M18 13q5 0 5 6v2h-3q1-5-2-8',
bot:'M11 3h2v3h4q4 0 4 4v7q0 3-4 3H7q-4 0-4-3v-7q0-4 4-4h4zM7 12a1.6 1.6 0 1 0 3.2 0 1.6 1.6 0 1 0-3.2 0M14 12a1.6 1.6 0 1 0 3.2 0 1.6 1.6 0 1 0-3.2 0M0 10h2v6H0zM22 10h2v6h-2z',
close:'M5 3l7 7 7-7 2 2-7 7 7 7-2 2-7-7-7 7-2-2 7-7-7-7z',
jump:'M4 20Q5 1 17 9L16 4l7 9-12 2 4-3Q10 9 4 20',
smash:'M2 5l7-4 10 9-6 7-3-4-7 9-3-3 8-9z',
chest:'M2 10V8q0-5 5-5h10q5 0 5 5v2h-8V9h-4v1zm0 2h8v3h4v-3h8v8H2z',
water:'M1 7q3-4 6-1t6 0 6 0l4 1v4q-3 0-6-2-3 3-6 2T5 9l-4 2zm0 8q3-4 6-1t6 0 6 0l4 1v4q-3 0-6-2-3 3-6 2T5 17l-4 2z',
play:'M6 3L21 12 6 21Z',
dice:'M2 5q0-3 3-3h14q3 0 3 3v14q0 3-3 3H5q-3 0-3-3zM5 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M10 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M15 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0'};
const icon=k=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="'+icons[k]+'"/></svg>';
for(let id of ['pause','audio','help','flag'])$(id).innerHTML=icon(id)
$('flag').style.display='flex';$('setup').innerHTML=icon('people')+'New game'
const names=['You','Pip','Sunny','Luna','Mochi','Boba','Mint','Coco'],allDirs=[[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]];
let config={humans:1,total:4,names:[],tide:false},draft,board,players,round,turn,phase,steps,rolled,aim,modal='',events=[],time=0,last=0,timer,winner,fast=false,watch=false,hover=-1,unit,cx,cy,ratio,choices=[],boardCache,needCache=true,toastEnd=0,stats,muted=false,ac;
const now=()=>players[turn],active=()=>players.filter(p=>p.alive),free=a=>a&&!a.gone&&!players.some(p=>p.alive&&p.pos===a),empty=()=>board.filter(free),dist=(a,b)=>Math.max(Math.abs(a.q-b.q),Math.abs(a.r-b.r),Math.abs(a.q+a.r-b.q-b.r)),neigh=a=>a.near.filter(free),jumps=a=>board.filter(b=>free(b)&&dist(a,b)==2),options=p=>p.item==='Jump'?jumps(p.pos):p.item==='Smash'?empty():[],stuck=p=>neigh(p.pos).length===0&&!(p.item==='Jump'&&jumps(p.pos).length),auto=()=>now().bot||watch,number=n=>Math.floor(Math.random()*n),sample=a=>a[number(a.length)],later=(delay,fn)=>timer={due:time+delay,fn},ease=x=>1-(1-x)**3;
function audioInit(){if(!muted&&window.AudioContext){ac=ac||new AudioContext();if(ac.state==='suspended')ac.resume().catch(()=>{})}}
function sfx(type){
 if(muted||!ac)return
 let data={click:[520,370,.05],hop:[330,750,.12],splash:[370,67,.26],roll:[860,320,.045],smash:[180,35,.38],win:[580,880,.22],power:[680,1380,.24],out:[460,120,.42]}[type]
 let o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime; o.type=type=='smash'?'triangle':'sine';o.frequency.value=data[0];o.frequency.exponentialRampToValueAtTime(data[1],t+data[2]);g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime(.095,t+.009);g.gain.exponentialRampToValueAtTime(.001,t+data[2]);o.connect(g);g.connect(ac.destination);o.start();o.stop(t+data[2]+.03)
}
function toast(msg,d=1300){$('toast').textContent=msg;$('toast').classList.add('show');toastEnd=time+d}
function resize(){
 W=innerWidth;H=innerHeight;dpr=Math.min(devicePixelRatio||1,2)
 for(let b of ['sea','play','sky']){let a=$(b);a.width=W*dpr;a.height=H*dpr;ctx(a).scale(dpr,dpr)}
 let portrait=W<=650&&H>=W,small=W<=900||H<=580,wide=!small,low=H<=580&&W>H
 let top=portrait?($('roster').getBoundingClientRect().bottom+29):low?51:small?75:Math.max(95,H*.109)
 let bottom=H-$('dock').getBoundingClientRect().top+(portrait?45:low?5:16)
 let span=1+Math.max(...board.map(a=>Math.abs(a.r)))*2
 let usable=W-(portrait?12:wide?Math.max(362,W*.295):146)
 if(!portrait&&!low){top+=14;bottom+=15}
 ratio=Math.min(portrait?1.01:.82,Math.max(.685,(H-top-bottom)/usable*1.26))
 unit=Math.max(16,Math.min(usable/span,(H-top-bottom)/(((span-1)*.866+1.29)*ratio+.22)))
 cx=W/2+(wide?Math.max(0,176+W*.035-(W-unit*span)/2):0);cy=top+(H-bottom-top)/2+unit*.045
 for(let a of board){a.x=cx+(a.q+.5*a.r)*unit;a.y=cy+a.r*unit*ratio*.866025}
 needCache=true;ocean();drawLogo();c=ctx($('tile'));c.clearRect(0,0,112,112);at(56,47,1,0,.89);c.drawImage(tiles[3],-56,-54,112,128);pop()
}
let hasRolled=false;
function start(){
 hasRolled=false;
 modal='';$('dock').inert=false;document.querySelector('nav').inert=false;$('shade').hidden=true;round=1;turn=0;winner=null;aim=false;timer=null;events=[];watch=false;rolled=steps=0;hover=-1;toastEnd=0;stats=[];phase='roll'
 board=[];let radius=config.total<4?3:config.total>6?5:4
 for(let r=-radius;r<=radius;r++)for(let q=-radius;q<=radius;q++)if(Math.abs(q+r)<=radius)board.push({q,r,skin:number(20),id:board.length})
 const get=(q,r)=>board.find(a=>a.q===q&&a.r===r)
 for(let a of board)a.near=allDirs.map(([q,r])=>get(q+a.q,r+a.r)).filter(Boolean)
 let ring=board.filter(a=>dist(a,get(0,0))===radius).sort((a,b)=>Math.atan2(a.r*.866,a.q+a.r/2)-Math.atan2(b.r*.866,b.q+b.r/2))
 let orig=ring.indexOf(get(-radius,radius-1))
 players=Array.from({length:config.total},(_,id)=>{
 let bot=id>=config.humans,pos=ring[(orig+Math.round(id*ring.length/config.total))%ring.length]
 if(config.total===4)pos=[get(-4,3),get(-1,-3),get(4,-3),get(1,3)][id]
 return {id,name:bot?names[id]:config.names[id]||(config.humans===1?'You':'Player '+(id+1)),bot,pos,alive:true,item:'',hops:0}
 })
 let x=radius-1,y=radius===3?1:2
 for(let [q,r] of [[0,0],[x,0],[-x,0],[1,-y],[-1,y]])get(q,r).chest=true
 if(radius===5)for(let [q,r] of [[-3,3],[3,-3]])get(q,r).chest=true
 $('roster').className=players.length>4?'many':''
 $('roster').innerHTML=players.map(p=>'<div class="person"><canvas class="face" width="120" height="120"></canvas><span></span></div>').join('')
 for(let p of players){let a=$('roster').children[p.id];face(a.firstChild,p.id);a.children[1].textContent=p.name;a.title=p.name}
 update();resize()
}
function dice(n,spin=false){
 let pips=[[1,3,5,7,9],[5],[1,9],[1,5,9],[1,3,7,9],[1,3,5,7,9],[1,3,4,6,7,9]][n]
 return '<span class="die '+(spin?'tumble':'')+'">'+pips.map(p=>'<b style="grid-area:'+Math.ceil(p/3)+' / '+((p-1)%3+1)+'"></b>').join('')+'</span>'
}
function update(){
 let p=now(),cpu=auto(),moving=phase==='move',ready=phase==='roll',rolling=phase==='rolling',gameover=phase==='won'
 choices=cpu||!moving?[]:aim?options(p):neigh(p.pos)
 $('round').textContent='Round '+round;$('left').textContent=board.filter(a=>!a.gone).length+' tiles'
 for(let v of players){let a=$('roster').children[v.id];a.className='person'+(v===p?' current':'')+(!v.alive?' out':'');a.querySelector('svg')?.remove();a.insertAdjacentHTML('beforeend',icon(!v.alive?'close':v.item?v.item.toLowerCase():v===p?'play':v.bot?'bot':'people'))}
 face($('portrait'),p.id)
 let turnText=W<480&&p.name.length>4?p.name:p.name==='You'?'Your turn':p.name+"’s turn"
 $('what').textContent=phase==='tide'?'High tide!':gameover?'Winner!':!p.alive?'Swept away!':aim?p.item:cpu||ready||rolling?turnText:steps+' '+(steps===1?'hop':'hops')+' left'
 $('how').textContent=phase==='tide'?'Watch the coast':gameover?p.name:!p.alive?'No way out':rolling?'Rolling…':ready?'Roll to move':aim?(p.item==='Jump'?'Pick a blue tile':'Pick a red tile'):cpu?('Rolled '+rolled+' · '+steps+' left'):phase==='hopping'?'Splash!':!choices.length?'Use Jump':'Tap a lit tile'
 let b=$('roll')
 b.disabled=!cpu&&!(ready||moving&&(steps<rolled||aim))
 if(watch){b.innerHTML=fast?'Skipping…':'Skip to end';b.disabled=false}
 else if(phase==='tide'){b.innerHTML=icon('water')+'Tide';b.disabled=true}
 else if(cpu)b.innerHTML=dice(rolled,rolling)+(fast?'Fast':'Speed up')
 else if(ready||rolling)b.innerHTML=dice(rolling?rolled:5,rolling)+'Roll Dice'
 else if(aim)b.innerHTML='Cancel'
 else if(moving&&(steps<rolled||!choices.length))b.innerHTML='End Turn'
 else b.innerHTML=dice(rolled)+rolled+' rolled'
 let ab=$('ability');ab.hidden=!p.item||cpu||!moving;ab.disabled=!options(p).length;ab.innerHTML=p.item?icon(p.item.toLowerCase())+p.item:'';ab.className='minor'+(aim?' on':'')
 $('play').style.cursor='default'
}
function roll(){
 if(phase!=='roll')return
 hasRolled=true;phase='rolling';let count=auto()?3:7
 function spin(){rolled=1+number(6);sfx('roll');update()
 if(--count)later(62,spin);else later(85,()=>{phase='move';steps=rolled;aim=!neigh(now().pos).length&&now().item==='Jump';update();if(auto())later(175,robot)})}
 spin()
}
function sink(a,why='sink'){
 if(a.gone)return
 a.gone=true;needCache=true;events.push({a,kind:why,t:time,life:600});sfx(why==='smash'?'smash':'splash')
}
function move(a,jump=false){
 if(phase!=='move'||!free(a)||dist(now().pos,a)!==(jump?2:1))return
 let v=now(),from=v.pos;aim=false;phase='hopping';if(jump)v.item=''
 v.pos=a;v.hops++;steps--;sink(from);sfx('hop');v.flight={from,t:time,d:jump?380:248};update()
 later(v.flight.d,()=>{
  v.flight=null
  if(a.chest){a.chest=false;v.item=sample(['Jump','Smash']);sfx('power');toast((v.name==='You'?'You':v.name)+' found '+v.item+'!',1200);events.push({a,kind:'gold',t:time,life:550})}
  afterAction()
 })
}
function smash(a){
 if(!free(a)||now().item!=='Smash'||phase!=='move')return
 aim=false;phase='smashing';now().item='';sink(a,'smash');update();later(240,afterAction)
}
function afterAction(){
 phase='move';aim=false;update()
 if(!steps||stuck(now())){phase='done';update();later(200,endTurn)}
 else if(auto())later(125,robot)
}
function endTurn(){
 let oldRound=round;aim=false;steps=0;rolled=0
 if(turn===players.length-1){turn=0;round++}else turn++
 while(!now().alive){turn++;if(turn===players.length){turn=0;round++}}
 if(config.tide&&oldRound!==round){
  let coast=empty().filter(a=>a.near.length<6||a.near.some(b=>b.gone))
  let n=Math.min(coast.length,Math.ceil(players.length/2),Math.floor(empty().length/3))
  if(n>0){
   for(let j=0;j<n;j++)sink(coast.splice(number(coast.length),1)[0])
   toast('High tide! '+n+(n===1?' tile sank':' tiles sank'),1200)
   phase='tide';update();later(610,beginTurn);return
  }
 }
 beginTurn()
}
function beginTurn(){
 let p=now();phase='roll';hover=-1
 if(stuck(p)){
  phase='out';p.alive=false;stats.unshift(p);sink(p.pos);events.push({kind:'fall',a:p.pos,id:p.id,t:time,life:640});sfx('out')
  toast(p.name==='You'?'You ran out of moves!':p.name+' sank!',1150);update()
  later(810,()=>{
   if(active().length===1){win(active()[0]);return}
   if(!active().some(a=>!a.bot)&&!watch){show('lost');return}
   endTurn()
  });return
 }
 update()
 if(p.bot)later(305,roll)
 else if(config.humans>1)toast(p.name+"’s turn",920)
}
function win(p){
 if(watch)fast=false;winner=p;phase='won';turn=p.id;stats.unshift(p);watch=false;timer=null;sfx('win');update();show('won')
}
function value(a,p){
 let adj=neigh(a),score=adj.length*1.35+(a.chest?5:0)+Math.random()*3
 for(let other of active())if(other!==p&&dist(a,other.pos)==1){let n=neigh(other.pos).length;score+=n===1?24:n===2?6:2}
 return score
}
function robot(){
 if(phase!=='move')return
 let p=now(),adj=neigh(p.pos),best=(list,fn)=>list.map(a=>[a,fn(a)]).sort((a,b)=>b[1]-a[1])[0]
 if(p.item==='Smash'&&empty().length>1){
 let enemies=active().filter(v=>v!==p)
 let target=best(empty(),a=>enemies.reduce((s,v)=>s+(dist(v.pos,a)===1?15/neigh(v.pos).length:0),0)-(adj.includes(a)?12:0)+Math.random())
 if(target&&target[1]>2){smash(target[0]);return}
 }
 let candidates=adj.slice();if(p.item==='Jump')candidates.push(...jumps(p.pos))
 let pair=best(candidates,a=>value(a,p)-(adj.includes(a)?0:4))
 if(!pair||steps<rolled&&(pair[1]<4||steps<=rolled-2&&pair[1]<10||steps<=rolled-3)){endTurn();return}
 move(pair[0],!adj.includes(pair[0]))
}
function travel(a){
 if(!choices.includes(a)||modal)return
 if(aim&&now().item==='Smash')smash(a);else move(a,aim)
}
function pickTile(e){
 let x=e.clientX,y=e.clientY,a
 for(let b of choices){let u=Math.abs(x-b.x)/unit,v=Math.abs(y-b.y)/(unit*ratio);if(u<=.5&&v+.57735*u<=.57736){a=b;break}}
 return a
}
$('play').onpointermove=e=>{hover=pickTile(e)?.id??-1;$('play').style.cursor=hover<0?'default':'pointer'}
$('play').onpointerleave=()=>hover=-1
$('play').onclick=e=>{let a=pickTile(e);if(a)travel(a);else if(phase==='roll'&&!auto())toast('Roll the dice first',800);else if(choices.length)toast(aim?'Choose a marked tile':'Choose a glowing neighbor',850)}
$('ability').onclick=()=>{if(phase==='move'&&!auto()&&now().item&&options(now()).length){aim=!aim;sfx('click');update()}}
$('roll').onclick=()=>{
 if(modal)return
 if(watch){fast=true;update();return}
 if(auto()){fast=!fast;update();return}
 if(phase==='roll')roll()
 else if(phase==='move'){if(aim){aim=false;update()}else if(steps<rolled)endTurn()}
}
function show(view){
 $('dock').inert=true;document.querySelector('nav').inert=true;
 modal=view;let panel=$('modal'),h='',close='<button class="close" id="close" aria-label="Back">'+icon('close')+'</button>'
 $('shade').hidden=false
 let btn=(id,label,sun=false)=>'<button class="'+(sun?'sun':'minor')+'" id="'+id+'">'+label+'</button>'
 let line=(ico,tx)=>'<div class="line">'+icon(ico)+'<div>'+tx+'</div></div>'
 if(view==='pause'){
 h=close+'<h1>Paused</h1>'+btn('resume',icon('play')+'Resume',true)+btn('again','Restart match')+btn('new','New game')+btn('speed','Bot speed · '+(fast?'Fast':'Normal'))+btn('rules','How to play')
 }else if(view==='help'){
 h=close+'<h1>How to play</h1>'+line('dice','<b>Roll, then hop.</b> Tap glowing tiles one at a time, up to your roll. You can end your turn after one hop.')+line('water','<b>Leave a tile and it sinks.</b> Block your rivals. If you start a turn with no way out, you sink too. Last survivor wins!')+line('chest','<b>Grab a chest</b> to get a power. Use it after rolling, or save it. A new power replaces the old one.')+line('jump','<b>Jump</b> two spaces for one hop, even across water or another player.')+line('smash','<b>Smash</b> any unoccupied tile for free. Even treasure can sink!')+'<p class="hint">Space to roll · Esc to pause · Q W A D Z X to hop</p>'+btn('resume','Got it',true)
 }else if(view==='new'){
 if(!draft)draft={...config,names:config.names.slice()}
 function counter(id,title,n,lo,hi){return '<div class="row"><span>'+title+'</span><button data-amt="-1" data-key="'+id+'" aria-label="Fewer '+title+'" '+(n<=lo?'disabled':'')+'>−</button><strong>'+n+'</strong><button data-amt="1" data-key="'+id+'" aria-label="More '+title+'" '+(n>=hi?'disabled':'')+'>+</button></div>'}
 h=close+'<h1>New game</h1><p>Play solo or pass the device between friends.</p>'+counter('total','Total players',draft.total,2,8)+counter('humans','Human players',draft.humans,1,draft.total)+'<p>'+((draft.total-draft.humans)||'No')+' bots · '+(draft.total<4?37:draft.total>6?91:61)+' tiles</p><div class="row"><span>High tide</span><button id="tide" style="width:72px" aria-pressed="'+!!draft.tide+'">'+(draft.tide?'On':'Off')+'</button></div><p class="hint">Sink extra coastal tiles after each round.</p><div class="names">'+Array.from({length:draft.humans},(_,i)=>'<label><canvas class="face" width="100" height="100"></canvas><input maxlength="9" aria-label="Player '+(i+1)+' name"></label>').join('')+'</div>'+btn('start','Start game',true)
 }else if(view==='won'||view==='lost'){
 let won=view==='won',v=won?winner:now()
 h='<canvas class="face victor" width="240" height="240"></canvas><h1 id="ending"></h1><p>Round '+round+' · '+v.hops+' hops · '+board.filter(a=>a.gone).length+' sunken tiles</p>'
 if(won)h+=stats.map((p,i)=>'<div class="boardrow"><b>#'+(i+1)+'</b><canvas class="face" width="80" height="80"></canvas><span></span><div class="hint">'+p.hops+' hops</div></div>').join('')
 h+=btn('again','Play again',true)+(won?'':btn('watch','Watch remaining players'))+btn('new','New game')
 }
 panel.innerHTML=h;panel.scrollTop=0
 if(view==='new'){
 $('tide').onclick=()=>{draft.tide=!draft.tide;show('new')}
 panel.querySelectorAll('input').forEach((a,i)=>{face(a.previousSibling,i);a.placeholder=draft.humans===1?'You':'Player '+(i+1);a.value=draft.names[i]||'';a.oninput=()=>draft.names[i]=a.value.trim()})
 panel.querySelectorAll('[data-amt]').forEach(a=>a.onclick=()=>{draft[a.dataset.key]+=+a.dataset.amt;draft.humans=Math.min(draft.humans,draft.total);show('new')})
 }
 if($('ending')){
 let p=winner||now();face(panel.firstChild,p.id);$('ending').textContent=winner?(p.name==='You'?'You win!':p.name+' wins!'):(p.name==='You'?'You sank!':p.name+' sank!')
 panel.querySelectorAll('.boardrow').forEach((a,i)=>{face(a.children[1],stats[i].id);a.children[2].textContent=stats[i].name})
 }
 function on(id,fn){if($(id))$(id).onclick=fn}
 on('close',dismiss);on('resume',dismiss);on('start',()=>{config=draft;draft=null;start()});on('again',()=>{fast=watch?false:fast;start()});on('new',()=>{draft=null;show('new')});on('rules',()=>show('help'));on('speed',()=>{fast=!fast;update();show('pause')})
 on('watch',()=>{watch=true;modal='';$('dock').inert=false;document.querySelector('nav').inert=false;$('shade').hidden=true;endTurn()})
}
function dismiss(){
 if(!modal||modal==='won'||modal==='lost')return
 draft=null
 if(phase==='won'){show('won');return}
 if(phase==='out'&&!active().some(p=>!p.bot)&&!watch&&!timer){show('lost');return}
 modal='';$('dock').inert=false;document.querySelector('nav').inert=false;$('shade').hidden=true
}
$('pause').onclick=()=>show('pause');$('help').onclick=()=>show('help');$('setup').onclick=()=>show('new')
function soundIcon(){$('audio').innerHTML=icon(muted?'mute':'audio');$('audio').title=muted?'Enable sound':'Mute sound';$('audio').setAttribute('aria-label',$('audio').title)}
soundIcon()
$('audio').onclick=()=>{muted=!muted;soundIcon();audioInit();sfx('click')}
$('shade').onclick=e=>{if(e.target===$('shade'))dismiss()}
document.addEventListener('pointerdown',audioInit)
document.addEventListener('keydown',e=>{
 if(e.repeat)return
 audioInit()
 if(e.key==='Escape'){if(modal)dismiss();else if(aim){aim=false;update()}else show('pause');return}
 if(modal||auto())return
 let key=e.key.toLowerCase()
 if(key===' '){e.preventDefault();if(phase==='roll'||phase==='move'&&(aim||steps<rolled))$('roll').click()}
 if(key==='f')$('ability').click()
 let d={q:4,w:5,a:3,d:0,z:2,x:1}[key]
 if(d!=null){let [q,r]=allDirs[d],p=now().pos;travel(choices.find(a=>a.q===p.q+q&&a.r===p.r+r))}
})
function drawBase(){
 boardCache=make(Math.ceil(W),Math.ceil(H),()=>{
 let k=unit/86.60254
 for(let j=0;j<4;j++)for(let a of board)if(!a.gone){
 at(a.x,a.y+unit*.185,k,0,k*ratio)
 hex([59,56,53,51][j],['#8afff537','#cefdf9','#59ebed','#007aa6'][j]);pop()
 }
 for(let a of board)if(!a.gone){at(a.x,a.y,k,0,k*ratio);c.drawImage(tiles[a.skin],-56,-54,112,128);pop()}
 },dpr);needCache=false
}
function label(v,x,y,t){
 let k=Math.min(1.3,Math.max(.72,unit/91))
 at(x,y-unit*.51+sin(t*.005)*2,k)
 let txt=v.name.toUpperCase();c.textAlign='center';c.font='1000 15px N, sans-serif'
 let w=Math.max(c.measureText(txt).width+21,52)
 path([-9,-10,0,1,9,-10],ns,ns,3)
 box(-w/2,-34,w,25,12,ns,ns,2)
 path([-8,-11,0,-2,8,-11],'#ffdb2b')
 box(-w/2+1,-33,w-2,23,11,grad(-33,-10,'#fffa8d','#ffce25'))
 c.fillStyle=ns;c.strokeStyle=ns;c.lineWidth=.65;c.strokeText(txt,0,-16);c.fillText(txt,0,-16);pop()
}
function drawGame(t){
 if(needCache)drawBase()
 c=ctx($('play'));c.clearRect(0,0,W,H);c.drawImage(boardCache,0,0,Math.ceil(W),Math.ceil(H))
 let k=unit/86.60254,cur=now()
 for(let a of board)if(!a.gone){
 let sel=choices.includes(a),lit=sel&&a.id===hover
 if(sel||a===cur.pos&&cur.alive){
 at(a.x,a.y,k,0,k*ratio)
 let col=sel?(aim?(cur.item==='Smash'?'#ff6348':'#12eaf9'):'#fff589'):'#ffd417'
 c.shadowBlur=lit?19:8;c.shadowColor=col
 hex(44,sel?col+(lit?'fb':'a0'):col+'55',sel&&!aim?'#ffffed':col,lit?6:4.7)
 c.shadowBlur=0
 if(sel&&!a.chest){let r=7+sin(t*.006)*1.5;el(0,0,r,r,lit?'white':aim?col:'#ffba11','white',2.8)}
 pop()
 }
 }
 for(let a of board)if(!a.gone&&a.chest){
 at(a.x,a.y,k*.94);el(0,3,25,9,'#35621460');let lift=sin(t*.0035+a.id)*2
 c.drawImage(chest,-40,-43+lift,80,64);star(20,-33+lift,6+sin(t*.008+a.id)*3);star(-21,-16-lift,4);pop()
 }
 for(let v of players)if(v.alive){
 let a=v.pos,x=a.x,y=a.y,lift=0,rot=sin(t*.003+v.id*2)*.028
 if(v.flight){let f=v.flight,z=Math.min(1,(time-f.t)/f.d);x=f.from.x+(x-f.from.x)*z;y=f.from.y+(y-f.from.y)*z;lift=sin(pi*z)*unit*.59;rot=.32*sin(tau*z)}
 let current=v===cur
 at(x,y,k,0,k*ratio)
 el(0,8,31,15,'#28552370')
 if(current){el(0,7,35,20,'#fff476','#ffe000',4);el(0,7,31,16,'#f3a916','#fffbb9',2)}
 pop()
 let scale=k*(current?.97:.89),bounce=sin(t*.004+v.id)*.023
 at(x,y-unit*.224-lift,scale,rot,scale*(1+bounce));c.drawImage(avatars[v.id][(t+v.id*955)%3900<125?1:0],-50,-53,100,100);pop()
 if(current&&!v.flight&&phase!=='move'&&y>unit*.8+98)label(v,x,y-unit*.16,t)
 }
 events=events.filter(e=>time-e.t<e.life)
 for(let e of events){
 let u=(time-e.t)/e.life,a=e.a
 at(a.x,a.y,k);c.globalAlpha=1-u
 if(e.kind==='fall'){at(0,25*u,1-u*.6,u*4);c.drawImage(avatars[e.id][1],-50,-54,100,100);pop()}
 else if(e.kind!=='gold'){
 if(u<.61){at(0,u*52,1-u*.55,u*.15,ratio*(1-u*.75));c.drawImage(tiles[a.skin],-56,-54,112,128);pop()}
 el(0,14,28+45*u,15+u*26,null,'#e8ffff',5)
 }
 for(let i=0;i<15;i++){
 let x=sin(i*39)*(28+u*35),y=cos(i*39)*16-sin(pi*u)*(12+i*4)+u*23
 if(e.kind==='gold')star(x,y-20,9,'#fff251')
 else el(x,y,3+i%3,5+i%4,i%2?'white':'#8dfdff')
 }pop()
 }
}
let frame=0,skyTime=0
window.fgwfPlayState = () => !hasRolled||watch||phase==='won'||modal==='lost'?'off':modal?'hold':'on';
function tick(t){
 let elapsed=Math.min(220,t-last);last=t
 if(!modal){
 time+=elapsed*(auto()?(fast?(watch?11:2.8):1.32):1)
 if(timer&&timer.due<=time){let fn=timer.fn;timer=null;fn()}
 if(toastEnd<time)$('toast').classList.remove('show')
 if(t-skyTime>38){sky(t);skyTime=t}
 if(t-frame>16||needCache){drawGame(t);frame=t}
 }
 requestAnimationFrame(tick)
}
window.addEventListener('resize',()=>{resize();sky(last);drawGame(last)})
document.fonts.ready.then(drawLogo)
start();sky(0);drawGame(0);requestAnimationFrame(tick)
