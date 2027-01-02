// Anonymous, opt-in, first-party session measurements. No user text or room IDs.
;(()=>{
  'use strict'
  const endpoint='https://fgwf-metrics-fgkm.onrender.com/event', game=document.currentScript.dataset.game
  if(!/(^|\.)chris2pr\.com$/.test(location.hostname)||!crypto.randomUUID||navigator.globalPrivacyControl||navigator.doNotTrack==='1')return
  const read=name=>document.cookie.split('; ').find(c=>c.startsWith(name+'='))?.split('=')[1]
  const write=(name,value,age=2592000)=>{document.cookie=name+'='+value+'; Domain=chris2pr.com; Path=/; Max-Age='+age+'; Secure; SameSite=Lax'}
  const id=()=>crypto.randomUUID()
  const permitted=()=>read('fgwf_stats')==='yes'
  const visitor=()=>read('fgwf_id')
  function source(){
    let ref=''
    try{ref=new URL(document.referrer).hostname}catch{}
    const tag=new URLSearchParams(location.search).get('utm_source')?.toLowerCase()
    if(/^(ig|instagram|fb|facebook|tiktok|youtube|google)$/.test(tag||''))ref=tag==='ig'?'instagram':tag==='fb'?'facebook':tag
    if(!ref)return 'Direct'
    if(/(^|\.)chris2pr\.com$/.test(ref))return 'Internal'
    return ['Instagram','Facebook','TikTok','Google','YouTube'].find(v=>ref.split('.').includes(v.toLowerCase()))||'Other'
  }
  const device=/iPad|Tablet|Android(?!.*Mobile)/i.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1?'Tablet':/Mobi|iPhone/i.test(navigator.userAgent)?'Mobile':'Desktop'
  const ref=source()
  let page,play,last=performance.now(),flush=0,visible=!document.hidden,open=true
  const make=(kind,label)=>({id:id(),visitor:visitor(),kind,label,seq:0,device,source:ref,ms:0,live:false})
  function send(rec,live,exit=false){
    if(!rec||!permitted()||rec.visitor!==visitor())return
    rec.seq++;rec.live=live
    const {ms,...fields}=rec
    const body=JSON.stringify({...fields,duration:Math.min(86400,Math.round(ms/1000))})
    try{
      if(exit&&navigator.sendBeacon?.(endpoint,body))return
      fetch(endpoint,{method:'POST',body,credentials:'omit',referrerPolicy:'no-referrer',keepalive:true}).catch(()=>{})
    }catch{}
  }
  function tick(force=false){
    const now=performance.now(),delta=Math.min(2500,now-last)
    last=now
    if(!permitted()||!visitor()){page=play=null;return}
    const shown=!document.hidden&&open
    if(visible){if(page)page.ms+=delta;if(play?.live)play.ms+=delta}
    visible=shown
    const beat=force||now-flush>=15000
    if(beat)flush=now
    if(!game){
      if(!page&&shown){
        const path=document.querySelector('link[rel=canonical]')?.href.endsWith('/404.html')?'/404.html':location.pathname.replace(/^\/fun-games-with-friends/,'').replace(/index\.html$/,'')||'/'
        page=make('page',path)
      }
      if(page&&(page.live!==shown||beat&&shown))send(page,shown,!shown)
      return
    }
    let state
    try{state=window.fgwfPlayState?.()}catch{return}
    if(state==='on'&&shown&&!play)play=make('play',game)
    if(!play)return
    const running=state==='on'&&shown
    if(play.live!==running||beat&&running)send(play,running,!running)
    if(state==='off')play=null
  }
  function launch(){
    const player=document.getElementById('player')
    const slug=location.pathname.split('/games/')[1]?.split('/')[0]
    if(player&&slug&&permitted()&&visitor())send(make('launch',slug),false,true)
  }
  if(!game)document.addEventListener('click',e=>{
    if(e.target.closest('#player .start,.acts a')||e.target.closest('#fullscreen')&&!document.querySelector('#player iframe'))launch()
    if(e.target.closest('[data-analytics-settings]'))promptStats()
  },true)
  function promptStats(){
    if(document.getElementById('fgwf-stats'))return
    const box=document.createElement('aside');box.id='fgwf-stats'
    box.style.cssText='position:fixed;left:12px;bottom:12px;z-index:2147483647;box-sizing:border-box;width:min(350px,calc(100vw - 24px));padding:16px;border:3px solid #12275a;background:#fff;color:#12275a;border-radius:16px;font:14px/1.45 system-ui;text-align:left;box-shadow:0 10px 40px #0005'
    box.innerHTML='<strong style="font-size:16px">Share game stats?</strong><div style="margin:6px 0 12px">Allow a 30-day browser ID to measure visits, approximate country and playtime? You can play either way. <a style="color:#084f97" href="https://chris2pr.com/fun-games-with-friends/privacy.html" target="_blank" rel="noopener">Privacy</a></div>'
    for(const yes of [false,true]){
      const button=document.createElement('button')
      button.textContent=yes?'Allow stats':'No thanks'
      button.style.cssText='position:static;display:inline-block;background:#d9f2ff;color:#12275a;cursor:pointer;border:2px solid #12275a;border-radius:9px;font:600 14px system-ui;width:47%;padding:9px 0;margin-right:2%'
      button.onclick=()=>{
        if(!yes) {send(page,false,true);send(play,false,true)}
        write('fgwf_stats',yes?'yes':'no')
        write('fgwf_id',yes?visitor()||id():'',yes?2592000:0)
        box.remove();tick(true)
      }
      box.append(button)
    }
    document.body.append(box)
  }
  function init(){
    if(!read('fgwf_stats')&&window.self===window.top)promptStats()
    if(permitted()&&!visitor())write('fgwf_id',id())
    tick()
    setInterval(()=>tick(),game?350:1000)
    document.addEventListener('visibilitychange',()=>tick(true))
    addEventListener('pagehide',()=>{open=false;tick(true)})
    addEventListener('pageshow',()=>{open=true;tick(true)})
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init)
  else init()
})()
