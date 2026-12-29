;(()=>{
 'use strict'
 const panel=document.getElementById('cookiePanel'),toggle=document.getElementById('cookieSettings')
 if(window!==window.top||location.hash.startsWith('#master')){
  toggle.hidden=true
  return
 }
 const no=document.getElementById('cookieNo'),yes=document.getElementById('cookieYes'),status=document.getElementById('cookieStatus')
 const key='edel.analytics.v1',version='metrics-2026-12-30',lifetime=180*86400000
 window.metric=goal=>{if(active&&window.ym)try{ym(116338136,'reachGoal',goal)}catch{}}
 let active=false,epoch=0,timer,opened=false
 function read(){
  try{
   const v=JSON.parse(localStorage.getItem(key))
   if(v?.version===version&&v.until>Date.now()&&v.until<=Date.now()+lifetime&&
    (v.allow===false||v.allow===true&&/^[a-f0-9]{48}$/.test(v.token)))return v
  }catch{}
 }
 function clean(){
  let cookies=''
  try{cookies=document.cookie}catch{}
  for(const item of cookies.split(';')){
   const name=item.split('=')[0].trim()
   if(!/^_ym[\w-]*$/.test(name))continue
   for(const domain of ['', '; Domain='+location.hostname])document.cookie=name+'=; Max-Age=0; Path=/'+domain
  }
  for(const name of ['localStorage','sessionStorage']){
   try{
    const store=window[name]
    for(const k of Object.keys(store))if(k.startsWith('_ym'))store.removeItem(k)
   }catch{}
  }
 }
 function show(on,message=''){
  panel.hidden=!on||location.hash.startsWith('#master')
  toggle.setAttribute('aria-expanded',String(on))
  status.textContent=message
  if(!on&&opened){opened=false;toggle.focus({preventScroll:true})}
 }
 function stop(){
  epoch++;clearTimeout(timer)
  window.disableYaCounter116338136=true
  if(active){
   active=false
   try{window.ym?.(116338136,'destruct')}catch{}
   clean()
   location.reload()
  }else clean()
 }
 function start(){
  if(active||window.masterMode||location.hostname!=='edel74.ru'||location.hash.startsWith('#master'))return
  active=true;window.disableYaCounter116338136=false
  window.ym=function(){(ym.a=ym.a||[]).push(arguments)};ym.l=Date.now()
  const tag=document.createElement('script')
  tag.async=true;tag.src='https://mc.yandex.ru/metrika/tag.js?id=116338136'
  document.head.append(tag)
  ym(116338136,'init',{ssr:true,webvisor:true,clickmap:true,accurateTrackBounce:true,trackLinks:true})
  document.addEventListener('click',e=>{if(e.target.closest('a[href^="tel:"],#links a,#error a[href^="https://vk."]'))metric('contact')},true)
 }
 async function record(action,token){
  const res=await fetch('/api/analytics-choice',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version,action,token}),cache:'no-store',keepalive:true,signal:AbortSignal.timeout(8500)})
  if(!res.ok)throw Error('choice')
  return res.json()
 }
 function schedule(v){
  clearTimeout(timer)
  if(v)timer=setTimeout(()=>{if(!read())sync();else schedule(read())},Math.min(86400000,Math.max(1,v.until-Date.now())))
 }
 async function sync(){
  const n=++epoch,v=read()
  yes.disabled=false
  schedule(v)
  if(!v?.allow){
   stop();schedule(v);show(!v)
   return
  }
  show(false)
  try{
   const result=await record('check',v.token)
   if(n!==epoch)return
   if(result.valid&&read()?.token===v.token){start();return}
   localStorage.removeItem(key)
   stop();show(true)
  }catch{if(n===epoch)stop()}
 }
 toggle.onclick=()=>{
  opened=!opened
  const allowed=read()?.allow
  show(opened,allowed?'Аналитика разрешена. Выберите «Только необходимые», чтобы отозвать согласие.':allowed===false?'Аналитика отключена.':'')
  if(opened)no.focus({preventScroll:true})
 }
 no.onclick=()=>{
  const prev=read(),v={version,allow:false,until:Date.now()+lifetime}
  try{localStorage.setItem(key,JSON.stringify(v))}catch{try{localStorage.removeItem(key)}catch{}}
  if(prev?.allow)record('withdraw',prev.token).catch(()=>{})
  yes.disabled=false;show(false);stop();schedule(v)
 }
 yes.onclick=async()=>{
  if(active&&read()?.allow){show(false);return}
  const n=++epoch
  yes.disabled=true;status.textContent='Сохраняем выбор…'
  try{
   const {token}=await record('allow')
   if(n!==epoch){record('withdraw',token).catch(()=>{});return}
   const v={version,allow:true,until:Date.now()+lifetime,token}
   localStorage.setItem(key,JSON.stringify(v))
   if(read()?.token!==token)throw Error('storage')
   show(false);schedule(v);start()
  }catch{
   if(n===epoch)show(true,'Не удалось сохранить выбор. Аналитика отключена. Можно продолжить без неё.')
  }finally{yes.disabled=false}
 }
 addEventListener('storage',e=>{if(!e.key||e.key===key)sync()})
 addEventListener('pageshow',e=>{if(e.persisted)sync()})
 function openSettings(){
  if(location.hash.startsWith('#master')){
   epoch++;show(false)
   // В кабинете видны заявки, запись действий там не нужна
   if(active)stop()
   return
  }
  if(location.hash!=='#cookies')return
  history.replaceState(null,'',location.pathname+location.search)
  if(!opened)toggle.click()
 }
 addEventListener('hashchange',openSettings)
 sync().finally(openSettings)
})()
