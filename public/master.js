// Режим мастера. Меняет site, страницу перерисовывает paint() из app.js.
(()=>{
const PAGE={goods:'#catalog',good:null,cats:'#catalog',prices:'#prices',stock:'#prices',tulips:'#spring',faq:'#delivery',reviews:'#reviews',contacts:'#contacts'}
const undo=[]
let last=JSON.stringify(site),burst=0,dirty=false,editing=true,view='home',arg=null,bubble=null,paintSoon=0,typing=null,rev=0,past=[],open=false
const svg=d=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>'
const ICON={up:'M12 20V5m-7 7 7-7 7 7',down:'M12 4v15m-7-7 7 7 7-7',del:'M5 7h14M10 7V4h4v3m3 0-1 13H8L7 7',back:'M20 12H5m7-7-7 7 7 7',x:'M5 5l14 14M19 5 5 19',undo:'M9 7H4V2m0 5c3-4 9-5 13-2s4 9 0 13-9 3-12 0',menu:'M4 6h16M4 12h16M4 18h16',eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Zm7 0a3 3 0 1 0 6 0 3 3 0 0 0-6 0',hidden:'M3 3l18 18M6 7c-3 2-4 5-4 5s4 7 10 7c2 0 4-1 5-2M10 5c7-1 12 7 12 7l-2 3',go:'m9 5 7 7-7 7'}
function el(tag,props={},...kids){
 const node=document.createElement(tag)
 for(const [k,v] of Object.entries(props)){
  if(k==='html')node.innerHTML=v
  else if(k==='class')node.className=v
  else if(k.startsWith('on')||k in node)node[k]=v
  else node.setAttribute(k,v)
 }
 node.append(...kids.flat().filter(k=>k!=null&&k!==false))
 return node
}
const icon=(name,label,onclick,extra={})=>el('button',{type:'button',class:'mIcon',title:label,'aria-label':label,html:svg(ICON[name]),onclick,...extra})
const button=(text,onclick,cls='')=>el('button',{type:'button',class:'mBtn '+cls,textContent:text,onclick})
const note=text=>el('p',{class:'mNote',textContent:text})

/* Каркас */
const toast=el('div',{id:'mToast',role:'status'}),status=el('span',{id:'mStatus',role:'status'})
const panelTitle=el('h2'),body=el('div',{class:'mBody'}),back=icon('back','Назад',()=>go(view==='good'?'goods':'home'))
const panel=el('aside',{id:'mPanel','aria-label':'Режим мастера'},el('div',{class:'mHead'},back,panelTitle,icon('x','Закрыть панель',()=>openPanel(false))),body)
const menuBtn=el('button',{type:'button',class:'mBtn',html:svg(ICON.menu)+'<span>Разделы</span>',onclick:()=>{const on=panel.hidden;if(on)go('home');else openPanel(false)}})
const modeBtn=el('button',{type:'button',class:'mBtn',onclick:()=>setEditing(!editing)})
const undoBtn=icon('undo','Отменить последнюю правку',back1)
const saveBtn=button('Сохранить',save,'mMain')
const saveBouquet=button('Сохранить букет',save,'mMain mWide')
const quickActions=()=>el('div',{class:'mQuick'},
 button('Добавить букет',addBouquet,'mMain mQuickAdd'),
 button('Наличие цветов',()=>go('stock'),'mStockOpen'))
const bar=el('div',{id:'mBar'},quickActions(),menuBtn,modeBtn,undoBtn,status,saveBtn,el('button',{type:'button',class:'mBtn mExit','aria-label':'Выйти',html:svg(ICON.x)+'<span>Выйти</span>',onclick:leave}))
const picker=el('dialog',{id:'mPicker','aria-label':'Выбор фотографии'})
document.body.append(bar,panel,toast,picker)
let toastTimer
function say2(text){
 toast.textContent=text;toast.classList.add('on')
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.classList.remove('on'),5200)
}
window.masterNote=say2

/* Правки, черновик, отмена */
function refresh(){
 clearTimeout(paintSoon)
 paintSoon=0
 try{paint()}catch(e){console.error(e)}
}
function state(){
 status.textContent=dirty?'Есть несохранённые правки':'Всё на сайте'
 const busy=saving?'Сохраняю…':videoStatus||(preparing?'Готовлю фото…':'')
 saveBtn.disabled=saveBouquet.disabled=!dirty||!!busy
 saveBtn.textContent=saving?'Сохраняю…':'Сохранить'
 saveBouquet.textContent=busy||'Сохранить букет'
 undoBtn.disabled=!undo.length
}
function settle(){
 clearTimeout(burst);burst=0
 last=JSON.stringify(site)
 store.set('draft',dirty?{rev,site:JSON.parse(last)}:null).catch(()=>say2('Браузер не даёт хранить черновик. Проверьте, что это не приватное окно.'))
}
function change(work,redraw){
 if(burst&&(redraw||document.activeElement!==typing))settle()
 typing=document.activeElement
 if(!burst){undo.push(last);if(undo.length>80)undo.shift()}
 clearTimeout(burst)
 work()
 dirty=true
 burst=setTimeout(settle,600)
 if(redraw){settle();refresh();draw()}
 else if(!paintSoon)paintSoon=setTimeout(refresh,120)
 state()
}
function back1(){
 if(burst)settle()
 if(!undo.length)return
 site=JSON.parse(undo.pop())
 dirty=true
 settle();closeBubble();refresh()
 if(view==='good'&&!good(arg))go('goods',null,false);else draw()
 state()
}
const isInt=(n,min=0)=>Number.isInteger(n)&&n>=min&&n<=1000000
const okLink=u=>link(u)||site.sections.some(s=>'#'+s.id===u)||u==='#contacts'
function problem(){
 for(const g of site.goods){
  if(g.videos?.length&&!g.images.length)return ['Добавьте фото для обложки видео','good',g.id]
  if(!g.title.trim())return ['Впишите название','good',g.id]
  if(!isInt(g.price))return ['Проверьте цену в карточке «'+g.title+'»','good',g.id]
 }
 if(!site.goods.some(g=>g.kind==='bouquet'&&!g.hidden))return ['На витрине нужен хотя бы один букет','goods']
 for(const p of site.prices)if(!p.title.trim()||p.rows.some(r=>!r.name.trim()||!isInt(r.price)||!isInt(r.to)))return ['Проверьте названия и цены цветов','prices']
 if(site.also.some(r=>!r.name.trim()||!isInt(r.price)||!isInt(r.to)))return ['Проверьте строки под списком цветов','prices']
 if(!isInt(site.tulips.price)||!site.tulips.until||!site.tulips.day)return ['Проверьте цену и даты тюльпанов','tulips']
 if(site.reviews.some(r=>!r.text.trim()))return ['Впишите текст отзыва','reviews']
 if(site.faq.some(r=>!r.q.trim()||!r.a.trim()))return ['Впишите вопрос и ответ','faq']
 const c=site.contacts
 if(!c.address.trim())return ['Впишите адрес','contacts']
 if(c.people.some(p=>!p.name.trim()||!/^[78]\d{10}$/.test(p.phone.replace(/\D/g,''))))return ['Проверьте имена и телефоны, в номере нужно 11 цифр','contacts']
 if(c.vk&&!link(c.vk)||c.map&&!link(c.map)||c.links.some(x=>!x.name.trim()||!link(x.url)))return ['Ссылки должны начинаться с https://','contacts']
 if(c.notices.some(n=>!n.text.trim()))return ['Впишите текст объявления о часах работы','contacts']
 for(const s of site.sections)if(s.own&&(!s.title.trim()||s.button&&!okLink(s.url)))return [s.title.trim()?'Проверьте ссылку кнопки в разделе «'+s.title+'»':'Впишите заголовок своего раздела','sections']
}
const ERRORS={400:'Сервер не принял данные. Проверьте заполненные поля.',401:'Нужно войти снова.',403:'Пароль не подошёл.',409:'На сайте уже есть правки с другого устройства.',413:'Фото слишком большое.',429:'Слишком много попыток. Подождите 15 минут.'}
async function api(path,data){
 let r
 try{r=await fetch('/api/'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(45000)}:{cache:'no-store',signal:AbortSignal.timeout(20000)})}
 catch{throw Object.assign(Error('Нет связи с сайтом. Правки остались в черновике, попробуйте ещё раз.'),{status:0})}
 if(!r.ok)throw Object.assign(Error(ERRORS[r.status]||'Сервер не ответил. Правки остались в черновике, попробуйте ещё раз.'),{status:r.status})
 return r.json()
}
const take=data=>{rev=data.rev;past=data.history;return complete(data.shop)}
const base64=blob=>new Promise((ok,no)=>{const r=new FileReader;r.onload=()=>ok(r.result.split(',')[1]);r.onerror=no;r.readAsDataURL(blob)})
// Уже отправленные фото повторно не загружаем
const sent=new Map()
let saving=false,preparing=0,videoStatus=''
async function save(){
 if(saving||preparing||!dirty)return
 const bad=problem()
 if(bad){go(bad[1],bad[2]??null);say2(bad[0]);return}
 settle();closeBubble()
 saving=true;state()
 const was=last
 try{
  const fresh=[...new Set(was.match(/up:[a-f0-9]{24}/g)||[])]
  for(const [i,id] of fresh.entries()){
   if(sent.has(id))continue
   say2('Отправляю фото '+(i+1)+' из '+fresh.length)
   if(!photos.has(id))throw Error('Одно из фото не нашлось на этом устройстве. Добавьте его ещё раз.')
   sent.set(id,(await api('upload',{image:await base64(photos.get(id).blob)})).photo)
  }
  const swap=t=>t.replace(/up:[a-f0-9]{24}/g,id=>sent.get(id)||id)
  const shop=JSON.parse(swap(was))
  take(await api('save',{base:rev,title:'Цветочная лавка Эдель',price:1,page:{brand:'Цветочная лавка Эдель',theme:'pine',shop}}))
  // Пока шла отправка, мастер мог продолжить правку
  if(burst)settle()
  dirty=last!==was
  // Сохраняем ссылки на объекты, с которыми работают открытые поля.
  function replacePhotos(obj){
   for(const [key,value] of Object.entries(obj)){
    if(value&&typeof value==='object')replacePhotos(value)
    else if(typeof value==='string')obj[key]=swap(value)
   }
  }
  if(fresh.length)replacePhotos(site)
  undo.forEach((t,i)=>{undo[i]=swap(t)})
  settle();refresh()
  if(!panel.hidden&&!panel.contains(document.activeElement))draw()
  sent.clear()
  say2(dirty?'Сохранено. Для последних правок нажмите «Сохранить» ещё раз.':'Сохранено. Правки уже на сайте.')
 }catch(e){
  if(e.status===400)sent.clear()
  if(e.status===401)login()
  if(e.status===409)conflict();else say2(e.message)
 }
 saving=false;state()
}
async function conflict(){
 try{
  const data=await api('editor'),theirs=complete(data.shop)
  ask('Сайт меняли с другого устройства','Можно открыть свежий вариант с сайта или оставить свой. Если оставить свой, следующая кнопка «Сохранить» заменит чужие правки.',[
   ['Открыть с сайта',()=>{take(data);change(()=>{site=theirs},true);dirty=false;settle();state()}],
   ['Оставить мой',()=>{take(data);settle();state()}]])
 }catch(e){if(e.status===401)login();else say2(e.message)}
}
const dialog=el('dialog',{id:'mAsk'})
document.body.append(dialog)
function ask(title,text,options){
 dialog.replaceChildren(el('h2',{textContent:title}),note(text),el('div',{class:'mRow'},options.map(([t,work],i)=>button(t,()=>{dialog.close();work()},i?'':'mMain'))))
 dialog.showModal()
}
/* Вход */
const loginBox=el('dialog',{id:'mLogin','aria-label':'Вход в режим мастера'})
document.body.append(loginBox)
function login(){
 if(loginBox.open)return
 const pw=el('input',{type:'password',name:'password',autocomplete:'current-password',maxLength:128,required:true}),trouble=el('p',{class:'mTrouble',role:'alert'}),enter=el('button',{type:'submit',class:'mBtn mMain mWide',textContent:'Войти'})
 const form=el('form',{},el('h2',{textContent:'Режим мастера'}),el('input',{type:'text',name:'username',value:'master',autocomplete:'username',hidden:true}),el('label',{class:'mField'},el('span',{textContent:'Пароль'}),pw),el('label',{class:'mCheck'},el('input',{type:'checkbox',onchange:e=>{pw.type=e.target.checked?'text':'password'}}),el('span',{textContent:'Показать пароль'})),trouble,enter,button('Вернуться на сайт',leave,'mWide'))
 form.onsubmit=async e=>{
  e.preventDefault()
  enter.disabled=true;trouble.textContent=''
  try{
   await api('login',{pw:pw.value.trim()})
   loginBox.close()
   if(open)say2('Вы снова вошли. Нажмите «Сохранить» ещё раз.');else await enterStudio()
  }catch(err){trouble.textContent=err.status===401?'Пароль не подошёл':err.message;if(!loginBox.open)loginBox.showModal()}
  enter.disabled=false
 }
 loginBox.replaceChildren(form)
 loginBox.oncancel=e=>{e.preventDefault();if(!open)leave();else loginBox.close()}
 loginBox.showModal();pw.focus()
}
function leave(){
 if(burst)settle()
 Promise.race([open?api('logout',{}).catch(()=>{}):0,new Promise(r=>setTimeout(r,4000))]).then(()=>{
  history.replaceState(null,'',location.pathname+location.search)
  location.reload()
 })
}
function setEditing(on){
 editing=on
 document.body.classList.toggle('mEditing',on)
 modeBtn.innerHTML=svg(ICON.eye)+'<span>'+(on?'Просмотр':'Править')+'</span>'
 modeBtn.setAttribute('aria-label',on?'Посмотреть глазами покупателя':'Вернуться к правкам')
 closeBubble()
 if(!on)openPanel(false)
 if(modal.open)modal.close()
}
function openPanel(on){
 panel.hidden=!on
 menuBtn.setAttribute('aria-expanded',on)
}
function go(name,value=null,scroll=true){
 closeBubble()
 if(!editing)setEditing(true)
 view=name;arg=value
 openPanel(true)
 draw()
 body.scrollTop=0
 const target=scroll&&PAGE[name]&&$(PAGE[name])
 if(target&&!target.hidden&&innerWidth>740)target.scrollIntoView({block:'start'})
}
function draw(){
 const top=body.scrollTop
 const [title,make]=VIEWS[view]
 panelTitle.textContent=title
 back.hidden=view==='home'
 body.replaceChildren(...[make()].flat().filter(Boolean))
 body.scrollTop=top
}

/* Поля */
function field(label,value,set,{rows,max=600,hint,...rest}={}){
 const input=el(rows?'textarea':'input',{value:value??'',maxLength:max,...(rows?{rows}:{}),...(hint?{'aria-label':label}:{}),...rest})
 input.oninput=()=>change(()=>set(input.value))
 return el('label',{class:'mField'},el('span',{textContent:label}),input,hint&&el('small',{textContent:hint}))
}
function number(label,value,set,opt={}){
 const f=field(label,value,()=>{}, {inputMode:'numeric',max:7,...opt}),input=f.querySelector('input')
 input.oninput=()=>{
  const n=input.value.replace(/\D/g,'')
  if(n!==input.value)input.value=n
  change(()=>set(n===''?-1:Number(n)))
 }
 return f
}
function check(label,value,set){
 const input=el('input',{type:'checkbox',checked:value})
 input.onchange=()=>change(()=>set(input.checked),true)
 return el('label',{class:'mCheck'},input,el('span',{textContent:label}))
}
function select(label,options,value,set){
 const input=el('select',{'aria-label':label},options.map(([v,t])=>new Option(t,v)))
 input.value=String(value)
 input.onchange=()=>change(()=>set(input.value),true)
 return el('label',{class:'mField'},el('span',{textContent:label}),input)
}
function arrows(list,i,remove){
 const swap=j=>change(()=>{[list[i],list[j]]=[list[j],list[i]]},true)
 return el('span',{class:'mTools'},icon('up','Выше',()=>swap(i-1),{disabled:!i}),icon('down','Ниже',()=>swap(i+1),{disabled:i===list.length-1}),remove&&icon('del','Удалить',remove))
}
const drop=(list,i,name)=>()=>{change(()=>list.splice(i,1),true);say2(name+' удалено. Вернуть можно стрелкой отмены.')}
const box=(title,tools,...kids)=>el('div',{class:'mBox'},el('div',{class:'mBoxHead'},el('b',{textContent:title}),tools),...kids)
const goodOptions=()=>site.goods.map(g=>[g.id,g.title+(g.kind==='set'?' · '+g.sub:'')+(g.hidden?' (скрыт)':'')])

/* Фотографии */
async function convert(file,fill){
 let image
 try{image=await createImageBitmap(file)}catch{
  const url=URL.createObjectURL(file)
  try{image=new Image;image.src=url;await image.decode()}catch{throw Error('Файл «'+file.name+'» не открылся. Подойдёт фото JPG, PNG или WebP.')}finally{URL.revokeObjectURL(url)}
 }
 const k=Math.min(1,1400/Math.max(image.width,image.height)),canvas=el('canvas',{width:Math.round(image.width*k),height:Math.round(image.height*k)})
 const pen=canvas.getContext('2d')
 pen.drawImage(image,0,0,canvas.width,canvas.height)
 const make=type=>new Promise(r=>canvas.toBlob(r,type,.85))
 pen.globalCompositeOperation='destination-over';pen.fillStyle=fill;pen.fillRect(0,0,canvas.width,canvas.height)
 const blob=await make('image/jpeg')
 const id='up:'+Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,'0')).join('')
 await store.addPhoto(id,blob)
 return id
}
function upload(label,done,multiple=false,fill='#fff'){
 const input=el('input',{type:'file',accept:'image/*',multiple})
 input.onchange=async()=>{
  const files=[...input.files],ids=[]
  input.value=''
  if(!files.length)return
  preparing++;state()
  try{
   say2(files.length>1?'Готовлю фотографии…':'Готовлю фото…')
   let trouble=''
   for(const f of files)try{ids.push(await convert(f,fill))}catch(e){trouble=e.message||'Фото не сохранилось. Проверьте свободное место.'}
   if(ids.length)done(ids)
   say2(trouble||(ids.length>1?'Фотографии добавлены':'Фото добавлено'))
  }finally{preparing--;state()}
 }
 return el('label',{class:'mBtn mMain mUpload'},label,input)
}
function choosePhoto(title,done,reset,fill){
 const all=new Set([...base.goods,...site.goods].flatMap(g=>g.images).concat(Object.values(base.images),Object.values(site.images),site.reviews.map(r=>r.image),[...photos.keys()]).filter(Boolean))
 const pick=id=>{picker.close();done(id)}
 picker.replaceChildren(
  el('div',{class:'mHead'},el('h2',{textContent:title}),icon('x','Закрыть',()=>picker.close())),
  el('div',{class:'mRow'},upload('Загрузить своё фото',ids=>pick(ids[0]),false,fill),reset&&button('Вернуть исходное',()=>pick(null))),
  el('div',{class:'mPhotos'},[...all].map((k,i)=>el('button',{type:'button','aria-label':'Фото '+(i+1),onclick:()=>pick(k)},el('img',{src:pic(k),alt:'',loading:'lazy'})))))
 picker.showModal()
}
const SPOTS={hero:'Первый экран',delivery1:'Доставка, левое фото',delivery2:'Доставка, правое фото',team:'О нас'}
const spot=k=>choosePhoto(SPOTS[k],id=>change(()=>{site.images[k]=id??base.images[k]},true),site.images[k]!==base.images[k])

/* Разделы панели */
const thumb=k=>el('img',{class:'mThumb',src:pic(k),alt:'',loading:'lazy'})
const KINDS={bouquet:'Букет или композиция',gift:'Игрушка или декор'}
const STATES=[['on','На сайте'],['out','Нет в наличии'],['hidden','Скрыт']]
const stateOf=g=>g.hidden?'hidden':g.out?'out':'on'
const setState=(g,v)=>{g.hidden=v==='hidden';g.out=v==='out'}
let kind='bouquet'
const newId=()=>Math.max(0,...site.goods.map(g=>g.id),...base.goods.map(g=>g.id))+1
function addBouquet(){
 kind='bouquet'
 addGood()
}
function addGood(){
 // Если карточку закрыли до заполнения, продолжим с её фотографиями.
 const unfinished=site.goods.find(g=>g.kind===kind&&!g.title.trim())
 if(unfinished){
  go('good',unfinished.id)
  say2('Сначала впишите название в начатой карточке.')
  return
 }
 const id=newId()
 change(()=>site.goods.splice(Math.max(0,site.goods.findIndex(g=>g.kind===kind)),0,{id,kind,title:'',text:'',price:0,priceNote:'',cats:[],tone:'',images:[],out:false,hidden:false}))
 go('good',id)
}
function removeGood(g){
 ask('Удалить карточку?',g.title||'Без названия',[
  ['Отмена',()=>{}],['Удалить',()=>deleteGood(g)]])
}
function deleteGood(g){
 if(site.heroGood===g.id)return say2('Этот букет открывает кнопка первого экрана. Сначала выберите там другой в разделе «Фотографии оформления» или скройте этот.')
 change(()=>site.goods.splice(site.goods.indexOf(g),1),true)
 if(view==='good')go('goods')
 say2('Удалено. Вернуть можно стрелкой отмены.')
}
function visibilityButton(g){
 const label=g.hidden?'Вернуть на витрину':g.kind==='bouquet'?'Скрыть букет':'Скрыть с витрины'
 return button(label,()=>{
  change(()=>{g.hidden=!g.hidden},true)
  say2((g.hidden?'Скрыт. Карточка останется в кабинете.':g.out?'Вернётся с отметкой «Нет в наличии».':'Вернётся на витрину.')+' Нажмите «Сохранить».')
 },'mVisibility'+(g.hidden?' mMain':''))
}
async function coverForVideo(url){
 const video=el('video',{muted:true,playsInline:true,preload:'auto'})
 try{
  await new Promise((ok,no)=>{
   const timer=setTimeout(()=>no(Error()),15000)
   video.onerror=()=>{clearTimeout(timer);no(Error())}
   video.onloadedmetadata=()=>{video.currentTime=video.duration*.42}
   video.onseeked=()=>{clearTimeout(timer);ok()}
   video.src=url
  })
  const canvas=el('canvas',{width:video.videoWidth,height:video.videoHeight})
  canvas.getContext('2d').drawImage(video,0,0)
  return await convert(await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',.94)),'#fff')
 }finally{video.removeAttribute('src');video.load()}
}
function videoField(g){
 const videos=g.videos||[]
 const input=el('input',{type:'file',accept:'video/mp4,video/quicktime,.mov,.mp4,.m4v'})
 const info=note('До 3 роликов по 30 секунд, до 64 МБ каждый. MP4 или MOV. На витрине без звука.')
 input.onchange=async()=>{
  const file=input.files[0];input.value=''
  if(!file)return
  if(preparing||saving)return say2('Дождитесь окончания загрузки.')
  if(!file.size||file.size>64000000)return say2('Выберите видео до 64 МБ.')
  preparing++
  const progress=t=>{videoStatus=info.textContent=t;state()}
  try{
   const size=2000000,total=Math.ceil(file.size/size)
   const batch=Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,'0')).join('')
   let url
   for(let part=0;part<total;part++){
    progress(part===total-1?'Готовлю видео…':'Загружаю видео · '+Math.round(100*part/total)+'%')
    const video=await base64(file.slice(part*size,(part+1)*size))
    url=(await api('upload',{video,part,total,batch})).video
   }
   if(!url)throw Error('Видео не загрузилось. Выберите его ещё раз.')
   let cover
   if(!g.images.length)try{cover=await coverForVideo(url)}catch{}
   if(!site.goods.includes(g))return say2('Карточка изменилась. Добавьте ролик ещё раз.')
   change(()=>{
    ;(g.videos??=[]).push(url)
    if(cover&&!g.images.length)g.images.push(cover)
   },true)
   say2(g.images.length?'Видео добавлено. Нажмите «Сохранить».':'Видео добавлено. Выберите фото для обложки.')
  }catch(e){
   info.textContent=e.status===413?'Слишком большой ролик. Выберите видео до 30 секунд и 64 МБ.':e.status===400?'Не удалось прочитать видео. Попробуйте другой MP4 или MOV.':e.message
   say2(info.textContent)
   if(e.status===401)login()
  }finally{videoStatus='';preparing--;state()}
 }
 return el('div',{class:'mField mVideo'},el('span',{textContent:'Видео букета'}),
  videos.map((src,i)=>el('div',{class:'mVideoRow'},
   el('video',{controls:true,playsInline:true,muted:true,preload:'none',poster:pic(g.images[0]),src,'aria-label':'Видео '+(i+1)}),
   button('Убрать видео',()=>change(()=>g.videos.splice(i,1),true),'mDanger'))),
  videos.length<3&&el('label',{class:'mBtn mUpload'},'Добавить видео',input),info)
}
function goodView(){
 const g=good(arg)
 if(!g)return note('Этой работы уже нет.')
 return [
  el('div',{class:'mField'},el('span',{textContent:'Фотографии, первая стоит на витрине'}),
   el('div',{class:'mShots'},g.images.map((k,i)=>el('div',{},thumb(k),el('span',{class:'mTools'},
    icon('back','Раньше',()=>change(()=>{[g.images[i-1],g.images[i]]=[g.images[i],g.images[i-1]]},true),{disabled:!i}),
    icon('del','Убрать фото',()=>change(()=>g.images.splice(i,1),true)))))),
   el('div',{class:'mRow'},upload('Добавить фото',ids=>change(()=>g.images.push(...ids.slice(0,15-g.images.length)),true),true),button('Выбрать с сайта',()=>choosePhoto('Фото букета',id=>change(()=>g.images.push(id),true))))),
  videoField(g),
  field('Название',g.title,v=>{g.title=v},{max:65}),
  select('Показывать',STATES,stateOf(g),v=>setState(g,v)),visibilityButton(g),
  number('Цена, ₽',g.price||'',v=>{g.price=Math.max(0,v)},{hint:'Можно оставить пустой, тогда цену уточнит флорист'}),
  field('Или цена словами',g.priceNote,v=>{g.priceNote=v},{max:40,placeholder:'600–1 200 ₽',hint:'Показывается, когда поле выше пустое'}),
  field('Описание и состав',g.text,v=>{g.text=v},{rows:4,max:600}),
  select('Раздел',Object.entries(KINDS),g.kind,v=>{g.kind=v}),
  ...(g.kind==='bouquet'?[
   el('div',{class:'mField'},el('span',{textContent:'Категории'}),el('div',{class:'mTags'},site.cats.map(c=>check(c,g.cats.includes(c),on=>{g.cats=site.cats.filter(x=>x===c?on:g.cats.includes(x))})))),
   select('Оттенок для подбора',[['','Не указан'],...site.tones.map(t=>[t.name,t.name])],g.tone,v=>{g.tone=v}),
   saveBouquet,note('Вместе с букетом сохранятся все правки на сайте.')]:[]),
  el('div',{class:'mRow'},
   button('Сделать копию',()=>{const id=newId();change(()=>site.goods.splice(site.goods.indexOf(g)+1,0,{...structuredClone(g),id,title:(g.title+' (копия)').slice(0,65)}));go('good',id)}),
   button('Удалить',()=>removeGood(g),'mDanger'))]
}
const TEXT_GROUPS=[['Шапка и меню',['brand','nav.']],['Первый экран',['hero.']],['Витрина',['catalog.','say.out','say.lead','say.good','say.gift']],['Цены на цветы',['prices.']],['Игрушки и декор',['decor.']],['Тюльпаны',['spring.','say.tulip']],['Доставка',['delivery.']],['О нас',['about.']],['Отзывы',['reviews.']],['Заявка',['done.','say.']],['Контакты',['contacts.']]]
const setText=(key,initial)=>v=>{if(v===initial)delete site.texts[key];else site.texts[key]=v}
async function loadOrders(list){
 let data
 try{data=await api('inbox')}catch(e){
  if(e.status===401)login()
  list.replaceChildren(note(e.status===401?'Нужно войти снова.':'Не удалось загрузить заявки.'),button('Обновить',()=>loadOrders(list)))
  return
 }
 const sentTo=new Map(data.delivery.map(x=>[x.lead,x]))
 const fmt=t=>new Date(t*1000).toLocaleString('ru-RU',{timeZone:'Asia/Yekaterinburg',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'})
 list.replaceChildren(
  el('div',{class:'mRow'},button('Обновить',()=>loadOrders(list))),
  ...(data.items.length?data.items.map(x=>{
   const way=sentTo.get(x.id)
   return el('div',{class:'mBox mOrder'+(x.done?' done':'')},
    el('div',{class:'mBoxHead'},el('b',{textContent:'Заявка №'+x.id+(x.price?' · '+money(x.price):'')}),el('small',{textContent:fmt(x.created)})),
    el('p',{},x.name+' · ',el('a',{href:'tel:'+x.phone.replace(/[^+\d]/g,''),textContent:x.phone})),
    el('p',{class:'mOrderText',textContent:x.details}),
    way&&el('small',{textContent:way.delivered?'Отправлена вам в ВК':'Ждёт отправки в ВК'}),
    button(x.done?'Вернуть в новые':'Готово',async e=>{
     e.target.disabled=true
     try{await api('mark',{id:x.id,done:!x.done});loadOrders(list)}catch(err){e.target.disabled=false;say2(err.message)}
    }))
  }):[note('Заявок пока нет. Как только покупатель отправит форму, она появится здесь.')]))
}
function renameList(list,i,names,apply){
 return (input,old)=>{
  const v=input.value.trim()
  if(!v||names.some((x,j)=>x===v&&j!==i)){input.value=old;return say2(v?'Такое название уже есть':'Название не может быть пустым')}
  if(v!==old)change(()=>apply(v),true)
 }
}
const line=(value,label,save,tools,...more)=>{const input=el('input',{value,maxLength:40,'aria-label':label});input.onchange=()=>save(input,value);return el('div',{class:'mLine'},...more,input,tools)}
const freshName=(names,word)=>{let name=word,n=2;while(names.includes(name))name=word+' '+n++;return name}
const touchPrices=()=>{site.pricesDate=today}
function flowerToggle(r,extra=false){
 const label=r.hidden?'Вернуть на сайт':extra?'Скрыть с сайта':'Скрыть цветок'
 const toggle=button(label,()=>{
  change(()=>{r.hidden=!r.hidden},true)
  if(view!=='stock')say2((r.hidden?'Позиция останется только в кабинете.':'Позиция вернётся на сайт.')+' Нажмите «Сохранить».')
 },'mVisibility'+(r.hidden?' mMain':''))
 toggle.setAttribute('aria-label',label+' · '+r.name)
 return toggle
}
function stockView(){
 const groups=site.prices.filter(p=>p.rows.length)
 if(!groups.length)return [note('Добавьте цветы в разделе «Цены на цветы».'),button('Цены на цветы',()=>go('prices'),'mWide')]
 return [
  note('Скройте или верните нужные цветы, затем нажмите «Сохранить».'),
  ...groups.map(p=>box(p.title,null,...p.rows.map(r=>
   el('div',{class:'mStockRow'+(r.hidden?' off':'')},
    r.image?thumb(r.image):null,
    el('div',{},el('b',{textContent:r.name}),el('small',{textContent:r.hidden?'Скрыт с сайта':cost(r)})),
    flowerToggle(r)))))
 ]
}
function priceRow(list,i){
 const r=list[i],num=(value,label,set)=>{const f=el('input',{value:value||'',placeholder:label,inputMode:'numeric',maxLength:7,'aria-label':label+', '+r.name});f.oninput=()=>{const n=f.value.replace(/\D/g,'');f.value=n;change(()=>{set(Number(n));touchPrices()})};return f}
 const name=el('input',{value:r.name,maxLength:60,placeholder:'Название','aria-label':'Название цветка'})
 const toggle=flowerToggle(r,list===site.also)
 name.oninput=()=>{change(()=>{r.name=name.value});toggle.setAttribute('aria-label',toggle.textContent+' · '+r.name)}
 return el('div',{class:'mFlower'+(r.hidden?' off':'')},
  el('button',{type:'button',class:'mPhoto',title:'Заменить фото','aria-label':'Заменить фото, '+r.name,onclick:()=>choosePhoto('Фото цветка',id=>change(()=>{r.image=id},true))},r.image?thumb(r.image):el('span',{class:'mThumb mPlus',textContent:'+'})),
  name,
  el('div',{class:'mCost'},num(r.price,'Цена',v=>{r.price=v}),'–',num(r.to,'до',v=>{r.to=v}),'₽'),
  el('span',{class:'mTools'},toggle,icon('up','Выше',()=>change(()=>{[list[i-1],list[i]]=[list[i],list[i-1]]},true),{disabled:!i}),icon('down','Ниже',()=>change(()=>{[list[i],list[i+1]]=[list[i+1],list[i]]},true),{disabled:i===list.length-1}),icon('del','Удалить',drop(list,i,'Строка'))))
}
const newRow=()=>({name:'',price:0,to:0,image:'',hidden:false})
const VIEWS={
 home:['Что поменять',()=>[
  quickActions(),
  note('Нажмите на текст, фото или букет прямо на странице, и рядом откроется правка. Заявки, цены и всё остальное есть в разделах ниже.'),
  el('nav',{class:'mMenu'},[
   ['orders','Заявки','Все заявки с сайта за 30 дней'],
   ['goods','Букеты, игрушки и декор',site.goods.filter(g=>!g.hidden).length+' на сайте, '+site.goods.filter(g=>g.out&&!g.hidden).length+' нет в наличии'],
   ['prices','Цены на цветы','Скрыть или вернуть цветы · '+dateText(site.pricesDate)],
   ['tulips','Тюльпаны к 8 Марта',money(site.tulips.price)+' до '+dateText(site.tulips.until)],
   ['cats','Категории и оттенки',site.cats.join(', ')],
   ['request','Форма заявки','Что добавить к заказу, закрытые даты'],
   ['contacts','Контакты и часы работы','Телефоны, адрес, праздничные часы'],
   ['faq','Вопросы и ответы',site.faq.length+' на сайте'],['reviews','Отзывы',site.reviews.length+' на сайте'],
   ['photos','Фотографии оформления','Первый экран, доставка, о нас'],['look','Цвета, шрифт, объявление','Готовые сочетания'],['sections','Разделы страницы','Порядок, скрытие, свои разделы'],['texts','Все тексты списком','Включая форму заявки'],['versions','Прошлые версии','Вернуть сайт как был'],['password','Пароль','Сменить пароль для входа']
  ].map(([k,t,d])=>el('button',{type:'button',onclick:()=>go(k)},el('b',{textContent:t}),el('small',{textContent:d}),el('i',{html:svg(ICON.go)})))),
  note('После кнопки «Сохранить» правки сразу видят все, кто открывает сайт. До этого они лежат в черновике на вашем устройстве.')]],
 orders:['Заявки',()=>{const list=el('div',{class:'mOrders'},note('Загружаю заявки…'));loadOrders(list);return list}],
 goods:['Букеты, игрушки и декор',()=>{
  const list=site.goods.filter(g=>g.kind===kind)
  const move=(g,step)=>change(()=>{const other=list[list.indexOf(g)+step],a=site.goods.indexOf(g),b=site.goods.indexOf(other);[site.goods[a],site.goods[b]]=[site.goods[b],site.goods[a]]},true)
  return [
   el('div',{class:'mTabs',role:'group'},[['bouquet','Букеты'],['gift','Игрушки и декор']].map(([k,t])=>el('button',{type:'button','aria-pressed':String(kind===k),textContent:t+' · '+site.goods.filter(g=>g.kind===k).length,onclick:()=>{kind=k;draw();body.scrollTop=0}}))),
   button({bouquet:'Добавить букет',gift:'Добавить игрушку или декор'}[kind],addGood,'mMain mWide'),
   note('«Нет в наличии» оставляет букет на сайте с пометкой «Сейчас нет, соберём похожий». «Скрыт» убирает его с сайта, вернуть можно в любой момент.'),
   ...list.map((g,i)=>{
    const st=el('select',{'aria-label':'Показывать, '+g.title},STATES.map(([v,t])=>new Option(t,v)));st.value=stateOf(g);st.onchange=()=>change(()=>setState(g,st.value),true)
    const price=el('input',{value:g.price||'',placeholder:'цена',inputMode:'numeric',maxLength:7,'aria-label':'Цена, '+g.title})
    price.oninput=()=>{const n=price.value.replace(/\D/g,'');price.value=n;change(()=>{g.price=Number(n)})}
    return el('div',{class:'mWork '+stateOf(g)},
     el('button',{type:'button',class:'mOpen',onclick:()=>go('good',g.id)},thumb(g.images[0]),el('span',{textContent:g.title||'Без названия'})),
     el('span',{class:'mTools'},icon('up','Выше',()=>move(g,-1),{disabled:!i}),icon('down','Ниже',()=>move(g,1),{disabled:i===list.length-1}),icon('del','Удалить',()=>removeGood(g))),
     el('div',{class:'mPair'},st,el('label',{class:'mPrice'},price,'₽')),visibilityButton(g))
   })]
 }],
 good:['Карточка',goodView],
 stock:['Наличие цветов',stockView],
 prices:['Цены на цветы',()=>[
  note('Скройте цветок или верните его на сайт, затем нажмите «Сохранить».'),
  note('Вторую цену укажите для диапазона. При изменении цены дата обновится сама.'),
  ...site.prices.map((p,i)=>box(p.title||'Новая группа',arrows(site.prices,i,drop(site.prices,i,'Группа')),field('Название группы',p.title,v=>{p.title=v},{max:60}),...p.rows.map((r,k)=>priceRow(p.rows,k)),button('Добавить цветок',()=>change(()=>p.rows.push(newRow()),true),'mWide'))),
  button('Добавить группу',()=>change(()=>site.prices.push({title:'Новая группа',rows:[]}),true),'mWide'),
  box('Строки под списком',null,...site.also.map((r,k)=>priceRow(site.also,k)),button('Добавить строку',()=>change(()=>site.also.push(newRow()),true),'mWide'))]],
 tulips:['Тюльпаны к 8 Марта',()=>{
  const t=site.tulips,row=site.sections.find(s=>s.id==='spring')
  const day=(label,key,hint)=>{const f=field(label,t[key],()=>{},{type:'date',hint}),i=f.querySelector('input');i.oninput=()=>{if(i.value)change(()=>{t[key]=i.value})};return f}
  return [check('Показывать раздел',row.on,v=>{row.on=v}),number('Цена одного тюльпана, ₽',t.price||'',v=>{t.price=Math.max(0,v)}),
   day('Цена действует до','until','После этой даты сайт покажет «Флорист уточнит стоимость»'),day('День праздника','day','Подставится в заявку. На следующий день раздел сам исчезнет с сайта'),
   el('div',{class:'mField'},el('span',{textContent:'Оттенки в продаже'}),el('div',{class:'mTags'},SHADES.map(s=>check(s,!t.off.includes(s),on=>{if(!on&&t.off.length>=SHADES.length-1)return say2('Нужен хотя бы один оттенок');t.off=on?t.off.filter(x=>x!==s):[...t.off,s]}))))]
 }],
 cats:['Категории и оттенки',()=>[
  box('Кнопки витрины',null,note('Пустая категория на сайте не показывается.'),...site.cats.map((c,i)=>line(c,'Название категории',renameList(site.cats,i,site.cats,v=>{site.cats[i]=v;for(const g of site.goods)g.cats=g.cats.map(x=>x===c?v:x);if(type===c)type=v}),arrows(site.cats,i,()=>{change(()=>{site.cats.splice(i,1);for(const g of site.goods)g.cats=g.cats.filter(x=>x!==c)},true);say2('Категория убрана, букеты остались.')}))),
   button('Добавить категорию',()=>change(()=>site.cats.push(freshName(site.cats,'Новая категория')),true),'mWide')),
  box('Подбор по оттенку',null,...site.tones.map((t,i)=>{const names=site.tones.map(x=>x.name),color=el('input',{type:'color',value:t.color,'aria-label':'Цвет кружка, '+t.name});color.oninput=()=>change(()=>{t.color=color.value})
   return line(t.name,'Название оттенка',renameList(site.tones,i,names,v=>{for(const g of site.goods)if(g.tone===t.name)g.tone=v;if(tone===t.name)tone=v;t.name=v}),arrows(site.tones,i,()=>change(()=>{site.tones.splice(i,1);for(const g of site.goods)if(g.tone===t.name)g.tone=''},true)),color)}),
   button('Добавить оттенок',()=>change(()=>site.tones.push({name:freshName(site.tones.map(t=>t.name),'Новый оттенок'),color:'#b59ad0'}),true),'mWide'))]],
 request:['Форма заявки',()=>[
  box('Что можно добавить к заказу',null,...site.extras.map((x,i)=>line(x,'Дополнение',renameList(site.extras,i,site.extras,v=>{site.extras[i]=v}),arrows(site.extras,i,drop(site.extras,i,'Дополнение')))),button('Добавить вариант',()=>change(()=>site.extras.push(freshName(site.extras,'Новый вариант')),true),'mWide')),
  box('Когда заказы закрыты',null,
   el('div',{class:'mTags'},site.closed.map((d,i)=>el('button',{type:'button',class:'mChip',textContent:dateText(d)+' ×','aria-label':'Открыть дату '+dateText(d),onclick:()=>change(()=>site.closed.splice(i,1),true)}))),
   (()=>{const d=el('input',{type:'date','aria-label':'Дата'});return el('div',{class:'mRow'},d,button('Закрыть дату',()=>{
    if(!d.value)return say2('Выберите дату')
    if(!site.closed.includes(d.value))change(()=>{site.closed.push(d.value);site.closed.sort()},true)
   }))})())]],
 faq:['Вопросы и ответы',()=>[
  ...site.faq.map((r,i)=>box(r.q||'Новый вопрос',arrows(site.faq,i,drop(site.faq,i,'Вопрос')),field('Вопрос',r.q,v=>{r.q=v},{max:160}),field('Ответ',r.a,v=>{r.a=v},{rows:4,max:1500}))),
  button('Добавить вопрос',()=>change(()=>site.faq.push({q:'',a:''}),true),'mWide')]],
 reviews:['Отзывы',()=>[
  button('Добавить отзыв',()=>change(()=>site.reviews.unshift({name:'',text:'',image:''}),true),'mMain mWide'),
  ...site.reviews.map((r,i)=>box(r.name||'Новый отзыв',arrows(site.reviews,i,drop(site.reviews,i,'Отзыв')),
   el('div',{class:'mRow'},r.image&&thumb(r.image),button(r.image?'Заменить фото':'Добавить фото',()=>choosePhoto('Фото к отзыву',id=>change(()=>{r.image=id},true))),r.image&&button('Убрать',()=>change(()=>{r.image=''},true))),
   field('Имя и дата',r.name,v=>{r.name=v},{max:80}),field('Текст',r.text,v=>{r.text=v},{rows:4,max:900})))]],
 contacts:['Контакты и часы работы',()=>{
  const c=site.contacts
  return [
   field('Часы работы',c.hours,v=>{c.hours=v},{max:120}),
   ...c.notices.map((n,i)=>box('Особые часы',arrows(c.notices,i,drop(c.notices,i,'Объявление')),field('Текст',n.text,v=>{n.text=v},{rows:2,max:300}),(()=>{const f=field('Показывать до',n.until,v=>{n.until=v},{type:'date',hint:'На следующий день строка сама исчезнет с сайта'});return f})())),
   button('Добавить праздничные часы',()=>change(()=>c.notices.push({text:'',until:''}),true),'mWide'),
   field('Адрес',c.address,v=>{c.address=v},{max:160}),field('Ссылка на карту',c.map,v=>{c.map=v.trim()},{max:900,type:'url'}),field('Группа ВК',c.vk,v=>{c.vk=v.trim()},{max:300,type:'url'}),
   ...c.people.map((p,i)=>box(p.name||'Новый телефон',arrows(c.people,i,c.people.length>1?drop(c.people,i,'Телефон'):null),field('Имя',p.name,v=>{p.name=v},{max:60}),field('Телефон',p.phone,v=>{p.phone=v},{max:24,type:'tel'}))),
   note('Первый телефон стоит в шапке сайта.'),
   button('Добавить телефон',()=>change(()=>c.people.push({name:'',phone:''}),true),'mWide'),
   ...c.links.map((x,i)=>box(x.name||'Ссылка',arrows(c.links,i,drop(c.links,i,'Ссылка')),field('Название',x.name,v=>{x.name=v},{max:30}),field('Ссылка',x.url,v=>{x.url=v.trim()},{max:300,type:'url',placeholder:'https://'}))),
   button('Добавить мессенджер или ссылку',()=>change(()=>c.links.push({name:'MAX',url:''}),true),'mWide')]
 }],
 photos:['Фотографии оформления',()=>[
  ...Object.keys(SPOTS).map(k=>el('button',{type:'button',class:'mSpot',onclick:()=>spot(k)},el('img',{class:'mThumb',src:pic(site.images[k]),alt:''}),el('span',{},el('b',{textContent:SPOTS[k]}),el('small',{textContent:'Заменить'})))),
  select('Что открывает кнопка первого экрана',site.goods.filter(g=>g.kind==='bouquet').map(g=>[g.id,g.title+(g.hidden?' (скрыт)':'')]),site.heroGood,v=>{site.heroGood=Number(v)}),
  note('На исходном фото первого экрана надпись ложится прямо на открытку в корзине. На своём фото открытка с надписью появится в углу.')]],
 look:['Цвета, шрифт, объявление',()=>{
  const KEYS=['ink','olive','gold']
  const sets=[['Эдельвейс',base.look],['Роза',{ink:'#4a2a33',olive:'#a2476a',gold:'#a8602c'}],['Лаванда',{ink:'#37305a',olive:'#6a5597',gold:'#9b5c86'}],['Хвоя',{ink:'#1f3a34',olive:'#1f6156',gold:'#a5552b'}],['Бордо',{ink:'#3d2020',olive:'#7e2636',gold:'#92611e'}],['Море',{ink:'#1f3647',olive:'#2f6681',gold:'#96622a'}]]
  return [
   field('Объявление над шапкой',site.banner,v=>{site.banner=v},{rows:2,max:160,placeholder:'31 декабря работаем до 15:00'}),
   el('div',{class:'mField'},el('span',{textContent:'Готовые сочетания'}),el('div',{class:'mSets'},sets.map(([name,c])=>el('button',{type:'button','aria-pressed':String(KEYS.every(k=>c[k]===site.look[k])),onclick:()=>change(()=>{for(const k of KEYS)site.look[k]=c[k]},true)},el('i',{style:`background:linear-gradient(90deg,${c.olive} 45%,${c.gold} 45% 72%,${c.ink} 72%)`}),name)))),
   el('div',{class:'mColors'},[['olive','Кнопки'],['gold','Акцент'],['ink','Текст']].map(([k,t])=>field(t,site.look[k],v=>{site.look[k]=v},{type:'color'}))),
   select('Шрифт заголовков',[['Display','Изящный, как сейчас'],['Text','Современный']],site.look.font,v=>{site.look.font=v}),
   field('Название во вкладке и поиске',site.title,v=>{site.title=v},{rows:2,max:110})]
 }],
 sections:['Разделы страницы',()=>[
  ...site.sections.map((s,i)=>box({catalog:'Витрина',prices:'Цены на цветы',decor:'Игрушки и декор',spring:'Тюльпаны к 8 Марта',delivery:'Заказ и доставка',about:'О нас',reviews:'Отзывы'}[s.id]||s.title||'Свой раздел',arrows(site.sections,i,s.own?drop(site.sections,i,'Раздел'):null),
   check('Показывать',s.on,v=>{s.on=v}),
   ...(s.own?[field('Заголовок',s.title,v=>{s.title=v},{max:80}),field('Текст',s.text,v=>{s.text=v},{rows:5,max:1500}),
    field('Надпись на кнопке',s.button,v=>{s.button=v},{max:40}),field('Куда ведёт кнопка',s.url,v=>{s.url=v.trim()},{max:300,placeholder:'https:// или #catalog'}),
    el('div',{class:'mRow'},s.image&&thumb(s.image),button(s.image?'Заменить фото':'Добавить фото',()=>choosePhoto('Фото раздела',id=>change(()=>{s.image=id},true))),s.image&&button('Убрать',()=>change(()=>{s.image=''},true)))]:[]))),
  button('Добавить свой раздел',()=>{
   const id='own-'+Date.now().toString(36)
   change(()=>site.sections.push({id,on:true,own:true,title:'Новый раздел',text:'',button:'',url:'',image:''}),true)
   document.getElementById(id).scrollIntoView({block:'center'})
  },'mWide'),
  note('Шапка, первый экран и контакты всегда на месте.')]],
 texts:['Все тексты',()=>{
  const keys=[...Object.keys(words),...Object.keys(phrases).map(k=>'say.'+k)],taken=new Set()
  return [note('Слова в фигурных скобках сайт заменит сам: {дата} день обновления цен, {срок} и {цена} из раздела про тюльпаны.'),...TEXT_GROUPS.map(([name,starts])=>{
   const list=keys.filter(k=>!taken.has(k)&&starts.some(s=>k===s||s.endsWith('.')&&k.startsWith(s)))
   list.forEach(k=>taken.add(k))
   return el('details',{class:'mBox'},el('summary',{textContent:name}),list.map(k=>{
    const phrase=k.startsWith('say.')&&phrases[k.slice(4)],initial=phrase?phrase[1]:words[k],value=site.texts[k]??initial
    return field(phrase?phrase[0]:initial.replace(/\n/g,' ').slice(0,48),value,setText(k,initial),{rows:Math.min(6,Math.ceil(value.length/40)+value.split('\n').length-1)||1})
   }))
  })]
 }],
 versions:['Прошлые версии',()=>[
  note('Сайт хранит последние 20 сохранений. Возвращённая версия сразу появится у покупателей.'),
  ...past.filter(h=>h.rev!==rev).map(h=>el('div',{class:'mLine'},el('span',{textContent:new Date(h.created*1000).toLocaleString('ru-RU',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'})}),button('Вернуть',()=>ask('Вернуть эту версию?',dirty?'Она заменит сайт, несохранённые правки пропадут.':'Она заменит нынешний сайт. Его тоже можно будет вернуть из этого списка.',[['Вернуть',async()=>{
   try{const next=take(await api('restore',{rev:h.rev,base:rev}));change(()=>{site=next},true);undo.length=0;dirty=false;settle();state();draw();say2('Версия вернулась на сайт.')}
   catch(e){if(e.status===401)login();if(e.status===409)conflict();else say2(e.message)}
  }],['Отмена',()=>{}]])))),
  past.length<2&&note('Прошлые версии появятся после первого сохранения.'),
  button('Открыть исходный сайт',()=>{change(()=>{site=structuredClone(base)},true);say2('Открыт исходный вариант. На сайт он попадёт после кнопки «Сохранить».')},'mWide')]],
 password:['Пароль',()=>{
  const old=el('input',{type:'password',autocomplete:'current-password',maxLength:128}),next=el('input',{type:'password',autocomplete:'new-password',maxLength:128})
  return [el('label',{class:'mField'},el('span',{textContent:'Нынешний пароль'}),old),el('label',{class:'mField'},el('span',{textContent:'Новый пароль'}),next,el('small',{textContent:'Не короче 12 символов'})),
   button('Сменить пароль',async()=>{
    if(next.value.trim().length<12)return say2('Новый пароль короче 12 символов')
    try{await api('password',{current:old.value.trim(),next:next.value.trim()});go('home');say2('Пароль изменён. Войдите с новым.');login()}
    catch(e){if(e.status===401)login();else say2(e.status===400?'Новый пароль должен отличаться от нынешнего':e.message)}
   },'mMain mWide'),
   note('Если забудете пароль, напишите Леонтию, он выдаст новый.')]
 }]
}

/* Правка нажатием на страницу */
function closeBubble(){
 bubble?.remove();bubble=null
 $$('.mNow').forEach(n=>n.classList.remove('mNow'))
}
function editText(target,key){
 closeBubble()
 if(innerWidth<=740)openPanel(false)
 const area=el('textarea',{value:wording(key),maxLength:900,rows:Math.min(7,Math.ceil(wording(key).length/34)+wording(key).split('\n').length-1)||1,'aria-label':'Текст'})
 area.oninput=()=>{change(()=>setText(key,words[key])(area.value));reset.hidden=!(key in site.texts)}
 area.onkeydown=e=>{if(e.key==='Escape')closeBubble()}
 const reset=button('Исходный текст',()=>{change(()=>{delete site.texts[key]});area.value=words[key];reset.hidden=true})
 reset.hidden=!(key in site.texts)
 bubble=el('div',{id:'mBubble',role:'dialog','aria-label':'Правка текста'},area,el('div',{class:'mRow'},button('Готово',closeBubble,'mMain'),reset))
 document.body.append(bubble)
 target.classList.add('mNow')
 if(innerWidth>740){
  const r=target.getBoundingClientRect(),h=bubble.offsetHeight,w=bubble.offsetWidth
  const under=r.bottom+12+h<innerHeight
  bubble.style.left=Math.max(12,Math.min(r.left,innerWidth-w-12-(panel.hidden?0:panel.offsetWidth)))+'px'
  bubble.style.top=Math.max(72,Math.min(under?r.bottom+12:r.top-h-12,innerHeight-h-12))+'px'
 }else target.scrollIntoView({block:'center'})
 area.focus({preventScroll:true})
}
addEventListener('scroll',()=>{if(bubble&&innerWidth>740&&!bubble.contains(document.activeElement))closeBubble()},{passive:true})
document.addEventListener('click',e=>{
 if(!open||!editing||e.target.closest('#mLogin,#mBar,#mPanel,#mBubble,#mPicker,#mToast'))return
 const hit=s=>e.target.closest(s)
 const stop=()=>{e.preventDefault();e.stopPropagation()}
 if(hit('#prev,#next,.filters,#tones,#more,#colors,.quant,.field,#burger'))return
 const text=hit('[data-t]'),card=hit('[data-card]'),image=hit('[data-img]'),mine=hit('[data-section]'),area=hit('[data-panel]'),anchor=hit('a')
 if(hit('.actions a[href="#catalog"]')){stop();kind='bouquet';return go('goods')}
 if(text){stop();return editText(text,text.dataset.t)}
 if(card){stop();const g=good(card.dataset.card);kind=g.kind;return go('good',g.id,false)}
 if(image||hit('.portrait')){stop();return spot(image?image.dataset.img:'hero')}
 if(mine){stop();return go('sections')}
 if(area){stop();return go(area.dataset.panel,null,false)}
 if(hit('.study,#total')){stop();return go('tulips',null,false)}
 if(anchor){
  if(anchor.getAttribute('href')==='#master'||!anchor.getAttribute('href').startsWith('#'))stop()
  return
 }
},true)
async function enterStudio(){
 let data
 try{data=await api('editor')}catch(e){
  if(e.status===401)login()
  else ask('Редактор не открылся',e.message,[['Повторить',enterStudio],['Вернуться на сайт',leave]])
  return
 }
 site=take(data)
 let word=''
 try{
  await store.loadPhotos()
  const draft=await store.get('draft')
  if(draft?.site){
   const live=JSON.stringify(site)
   last=live
   site=complete(draft.site);dirty=true
   undo.push(live)
   word=draft.rev===rev?'Открыт черновик с прошлого раза. Стрелка отмены вернёт вариант с сайта.':'Открыт ваш черновик, но сайт с тех пор меняли. Стрелка отмены вернёт свежий вариант с сайта.'
  }
 }catch{word='В приватном окне черновик не сохранится. Откройте сайт в обычном.'}
 last=JSON.stringify(site)
 open=true
 bar.hidden=false
 document.body.classList.add('mReady')
 refresh();setEditing(true);state()
 if(innerWidth>740)go('home');else openPanel(false)
 if(word)say2(word)
}
bar.hidden=true;panel.hidden=true
enterStudio()
window.M={go,change,picker,openPanel}
})()
