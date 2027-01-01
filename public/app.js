const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)]
const base=window.SITE
let site=structuredClone(base),rev=0
// Черновик мастера и новые фотографии до сохранения лежат в браузере
const photos=new Map()
const store={
 open(){return this.ready??=new Promise((ok,no)=>{
  const q=indexedDB.open('edel-master',1)
  q.onupgradeneeded=()=>{q.result.createObjectStore('site');q.result.createObjectStore('photos')}
  q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)
 })},
 async run(name,mode,work){
  const d=await this.open()
  return new Promise((ok,no)=>{
   const tx=d.transaction(name,mode),q=work(tx.objectStore(name))
   tx.oncomplete=()=>ok(q?.result);tx.onerror=tx.onabort=()=>no(tx.error)
  })
 },
 get(key){return this.run('site','readonly',s=>s.get(key))},
 set(key,value){return this.run('site','readwrite',s=>s.put(value,key))},
 async loadPhotos(){
  const keys=await this.run('photos','readonly',s=>s.getAllKeys()),blobs=await this.run('photos','readonly',s=>s.getAll())
  keys.forEach((k,i)=>{if(!photos.has(k))photos.set(k,{blob:blobs[i],url:URL.createObjectURL(blobs[i])})})
 },
 async addPhoto(id,blob){
  await this.run('photos','readwrite',s=>s.put(blob,id))
  photos.set(id,{blob,url:URL.createObjectURL(blob)})
 }
}
const complete=data=>({...structuredClone(base),...data})
const esc=t=>String(t).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const own=k=>k.startsWith('up:')||k.startsWith('/api/photo/')
const EMPTY='img/flower.webp'
const pic=k=>!k?EMPTY:k.startsWith('up:')?photos.get(k)?.url||EMPTY:k.startsWith('/api/photo/')?k:'img/'+k+'.webp'
const picture=(k,alt='')=>k?'<img src="'+esc(pic(k))+'" alt="'+esc(alt)+'" loading="lazy">':'<span class="nophoto"></span>'
const link=url=>/^https:\/\/[^\s"<>]+$/i.test(url||'')
const good=id=>site.goods.find(g=>g.id===Number(id))
const money=n=>n.toLocaleString('ru-RU')+' ₽'
const clean=s=>s.replace(/\s+/gu,' ').trim()
const tel=phone=>{const n=phone.replace(/\D/g,'');return '+'+(n.length===11&&n[0]==='8'?'7'+n.slice(1):n)}
const dateLong=d=>new Date(d+'T12:00:00Z').toLocaleDateString('ru-RU',{timeZone:'UTC',day:'numeric',month:'long',year:'numeric'}).replace(' г.',' года')
const dateText=d=>d.split('-').reverse().join('.')
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Yekaterinburg'}).format(new Date())
const menu=state=>{$('#menu').classList.toggle('open',state);$('#burger').setAttribute('aria-expanded',state)}
$('#burger').onclick=()=>menu(!$('#menu').classList.contains('open'))
document.addEventListener('click',e=>{if(!e.target.closest('#burger'))menu(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)})

/* Тексты */
const phrases={
 out:['Пометка «нет в наличии»','Сейчас нет, соберём похожий'],lead:['Подпись на большой карточке','Выбрать эту работу'],
 good:['Пояснение в карточке букета','Соберём такой же или похожий, стоимость уточнит флорист.'],
 gift:['Пояснение в карточке игрушки','Наличие и цену уточнит флорист.'],
 own:['Название заявки на свой букет','Свой букет'],ownText:['Пояснение к своему букету','Состав и стоимость уточнит флорист.'],
 tulip:['Название заявки на тюльпаны','Тюльпаны к 8 Марта'],closed:['Закрытая дата','На эту дату заказы закрыты. Выберите другой день.']
}
const say=key=>site.texts['say.'+key]??phrases[key][1]
const readText=el=>[...el.childNodes].map(n=>n.nodeName==='BR'?'\n':n.textContent).join('').replace(/[ \t]*\n[ \t]*/g,'\n').trim()
const writeText=(el,text)=>el.replaceChildren(...text.split('\n').flatMap((line,i)=>i?[document.createElement('br'),line]:[line]))
const words={}
$$('[data-t]').forEach(el=>{words[el.dataset.t]??=readText(el)})
const wording=key=>site.texts[key]??words[key]
const fill=text=>text.replace('{дата}',dateLong(site.pricesDate)).replace('{срок}',dateLong(site.tulips.until)).replace('{цена}',money(site.tulips.price))

/* Надпись на открытке */
const sample='С днём рождения!',ink=$('#ink'),greeting=$('#greeting')
let personalized=false
function write(){
  const message=clean(greeting.value)
  $('#count').textContent=greeting.value.length+'/36'
  ink.textContent=message===sample?'С днём\nрождения!':message
  const mini=$('#mini')
  if(mini){mini.textContent=message;mini.style.fontSize=message.length>21?'3cqw':'4cqw'}
  const box=ink.parentElement
  let size=box.clientWidth*(message.length>21?.154:.195)
  ink.style.fontFamily=message.length>21?'Display, serif':'Pen, cursive'
  do{ink.style.fontSize=size+'px';size-=.4}while(size>5&&(ink.scrollHeight>box.clientHeight*.92||ink.scrollWidth>box.clientWidth))
}
greeting.oninput=()=>{personalized=true;write()}
greeting.onfocus=()=>{if(!personalized)greeting.select()}
new ResizeObserver(write).observe(ink.parentElement)
document.fonts.ready.then(write)
document.fonts.addEventListener('loadingdone',write)

/* Витрина */
const priceOf=g=>g.price?money(g.price):g.priceNote
let type='',tone='',limit=5,pairedId=0
const exact=g=>g.price>0&&!g.out
const decorOpen=()=>site.sections.some(s=>s.id==='decor'&&s.on)
const giftsToAdd=()=>decorOpen()?site.goods.filter(g=>g.kind==='gift'&&!g.hidden&&exact(g)):[]
const paired=()=>giftsToAdd().find(g=>g.id===pairedId)
const priced=$('#priced')
priced.onchange=()=>{type=tone='';limit=5;paintGoods()}
function pick(host,label,on,act,color){
 const b=document.createElement('button')
 b.type='button';b.textContent=label;b.setAttribute('aria-pressed',on);b.onclick=act
 if(color)b.style.setProperty('--swatch',color)
 host.append(b)
}
const painted={}
const html=(sel,text)=>{if(painted[sel]!==text)$(sel).innerHTML=painted[sel]=text}
const videoBadge=g=>g.videos?.length?'<span class="videoBadge"><span aria-hidden="true">▶</span> Видео</span>':''
function paintGoods(){
 const bouquets=site.goods.filter(g=>g.kind==='bouquet'&&!g.hidden)
 $('#priceSwitch').hidden=!bouquets.some(exact)||bouquets.every(exact)
 if($('#priceSwitch').hidden)priced.checked=false
 const all=priced.checked?bouquets.filter(exact):bouquets,cats=site.cats.filter(c=>all.some(g=>g.cats.includes(c)))
 const add=paired()
 $('#pairing').hidden=!add
 html('#pairInfo',add?picture(add.images[0])+'<div><small>Выберите букет к подарку</small><strong>'+esc(add.title)+' · '+money(add.price)+'</strong></div>':'')
 if(!cats.includes(type))type=''
 const list=all.filter(g=>!type||g.cats.includes(type)),tones=site.tones.filter(t=>list.some(g=>g.tone===t.name))
 if(!tones.some(t=>t.name===tone))tone=''
 $('.filters').replaceChildren();$('#tones').replaceChildren()
 for(const c of ['',...cats])pick($('.filters'),c||'Все',c===type,()=>{type=c;limit=5;paintGoods()})
 for(const t of [{name:''},...tones])pick($('#tones'),t.name||'Все оттенки',t.name===tone,()=>{tone=t.name;limit=5;paintGoods()},t.color)
 $('.filters').hidden=!cats.length;$('.tools').hidden=!tones.length
 const items=list.filter(g=>!tone||g.tone===tone)
 $('#goods').className='grid '+(items.length>=5?'mosaic':'count'+items.length)
 html('#goods',items.slice(0,limit).map((g,i)=>{
  const lead=i===0&&items.length>=5,small=g.out?say('out'):add&&g.price?money(g.price+add.price)+' с подарком':priceOf(g)||'Под ваш бюджет'
  return '<button class="product'+(lead?' featured':'')+(g.out?' out':'')+'" data-order="'+g.id+'" data-card="'+g.id+'">'+picture(g.images[0],g.text)+videoBadge(g)+'<span class="caption"><strong>'+esc(g.title)+'</strong>'+(small?'<small>'+esc(small)+'</small>':'')+'</span></button>'
 }).join(''))
 const left=items.length-limit
 $('#more').hidden=left<=0
 $('#more').textContent='Показать ещё '+Math.min(left,8)
 $('#shown').textContent='Показано '+Math.min(limit,items.length)+' из '+items.length
 const giftList=site.goods.filter(g=>g.kind==='gift'&&!g.hidden)
 const giftButton=g=>{
  const small=g.out?say('out'):priceOf(g)||'Уточнить цену'
  return '<button data-order="'+g.id+'" data-card="'+g.id+'"'+(g.out?' class="out"':'')+'>'+picture(g.images[0])+videoBadge(g)+'<span>'+esc(g.title)+'</span><small>'+esc(small)+'</small></button>'
 }
 const accessories=giftList.filter(g=>!g.price)
 html('#gifts',giftList.filter(g=>g.price).map(giftButton).join(''))
 html('#accessoryList',accessories.map(giftButton).join(''))
 $('#accessories').hidden=!accessories.length
 $('#gifts').hidden=accessories.length===giftList.length
}
$('#more').onclick=()=>{const from=limit;limit+=8;paintGoods();$('#goods').children[from]?.focus({preventScroll:true})}
const cost=r=>r.to>r.price?r.price.toLocaleString('ru-RU')+'–'+money(r.to):r.price?money(r.price):'по запросу'
function paintPrices(){
 html('#pricelist',site.prices.map(p=>({...p,rows:p.rows.filter(r=>!r.hidden)})).filter(p=>p.rows.length).map(p=>'<div><h3>'+esc(p.title)+'</h3><ul>'+p.rows.map(r=>'<li>'+picture(r.image)+'<span>'+esc(r.name)+'</span><b>'+cost(r)+'</b></li>').join('')+'</ul></div>').join(''))
 html('#also',site.also.filter(r=>!r.hidden).map(r=>'<p><span>'+esc(r.name)+'</span><b>'+cost(r)+'</b></p>').join(''))
}

/* Тюльпаны */
const SHADES=['Розовый','Белый','Красный','Кремовый','Фиолетовый','Бело-розовый','Красно-белый','Красно-жёлтый','Микс']
const shades=[
 ['#eb8498','#fbd5cd'],['#fbfaf1','#ece4cc'],['#bd2137','#ee6250'],
 ['#fada99','#fffaea'],['#94559b','#c58dc2'],['#ea7899','#fffbea'],
 ['#bf293e','#fffcee'],['#dc3422','#ffdb62']
];
const mix=[0,3,2,1,4,0,3];
const swatch=i=>i===8?'conic-gradient(#ebaec4,#ebb468,#fffaea,#a65793,#ebaec4)':
 'linear-gradient(125deg,'+shades[i][0]+' 38%,'+shades[i][1]+' '+(i<5?'100%':'43%')+')';
const qty=$('#qty')
let shade=0
qty.onfocus=()=>qty.select()
const deal=()=>today<=site.tulips.until&&site.tulips.price>0
SHADES.forEach((name,i)=>{
 const b=document.createElement('button')
 b.type='button';b.title=name;b.setAttribute('aria-label',name);b.style.setProperty('--swatch',swatch(i))
 b.onclick=()=>{shade=i;estimate()}
 $('#colors').append(b)
})
for(const n of [7,15,25,51])pick($('#sizes'),n,false,()=>{qty.value=n;estimate()})
function bouquet(n,index){
 // Each marker represents one requested stem up to 101. For larger orders show a colour sample.
 const count=n>101?15:n;
 const rows=Math.max(1,Math.round(Math.sqrt(count*.56)));
 let points=[],offset=0;
 for(let r=0;r<rows;r++){
   const h=rows===1?.45:r/(rows-1);
   const length=Math.ceil((count-offset)/(rows-r));
   const width=Math.min(315,(length-1)*68)*(1-.16*h);
   for(let j=0;j<length;j++){
     let u=length>1?j/(length-1)-.5:0;
     const x=210+width*u+((r%2)-.5)*Math.min(16,width*.2);
     const y=95+h*135+u*u*185+Math.sin(j*4+r*6)*5;
     points.push({x,y,angle:(x-210)*.23+Math.sin(j*9+r)*5,scale:Math.min(1.23,5.9/length,3.8/rows),i:offset+j});
   }
   offset+=length;
 }
 let back='<defs>'+shades.map(([a,b],k)=>'<linearGradient id="petal'+k+'" x1="0" y1="0" x2=".64" y2="1"><stop stop-color="'+b+'"/><stop offset=".34" stop-color="'+a+'"/><stop offset=".87" stop-color="'+a+'"/><stop offset="1" stop-color="'+b+'"/></linearGradient>').join('')+'</defs>',front='';
 for(const {x,y,angle,scale,i} of points){
   const color=index===8?mix[i%mix.length]:index;
   const [a,b]=shades[color];
   const green=['#60805b','#81905b','#47664c'][i%3];
   const d=(x-210)/6;
   const stem='M'+x+' '+y+' Q'+(x-d)+' 258 '+(210+d)+' 350 L'+(210+d*1.6)+' '+(399+8*Math.sin(i));
   back+='<path d="'+stem+'" stroke="'+green+'" stroke-width="'+(scale*6)+'" fill="none"/><path d="'+stem+'" stroke="#f4efae" opacity=".3" stroke-width="'+scale+'" fill="none"/>';
   const dir=x<210?-1:1;
   const tipX=Math.max(16,Math.min(404,x+dir*56));
   const tipY=Math.min(y+34,230);
   const cx=(tipX+210)/2,cy=(tipY+347)/2;
   if(i%2===0||count<10){
     back+='<path d="M210 347 Q'+(cx+dir*30)+' '+(cy+30)+' '+tipX+' '+tipY+' Q'+(cx-dir*4)+' '+(cy-9)+' 210 347" fill="'+green+'"/>';
     back+='<path d="M210 347 Q'+(cx+dir*12)+' '+(cy+15)+' '+tipX+' '+tipY+' Q'+(cx-dir*4)+' '+(cy-9)+' 210 347" fill="#eceba2" opacity=".22"/>';
   }
   const petal='url(#petal'+color+')';
   front+='<g transform="translate('+x+' '+y+') rotate('+angle+') scale('+scale+')" stroke="#663921" stroke-opacity=".19" stroke-width=".8">'+
     '<path d="M-19 1Q-28-26-10-33Q-9-37 0-35Q7-40 16-29L20-10L4 14Z" fill="'+b+'"/>'+
     '<path d="M-13 9C-24-4-10-30 6-37C19-35 22-4 12 11Z" fill="'+petal+'"/>'+
     '<path d="M0 26C-31 16-23-8-22-32C7-30 17 10 5 24Z" fill="'+petal+'"/>'+
     '<path d="M-19-28Q-20 1-5 20Q-11 0-19-28M-14-26Q-1-18 2 4Q-4-14-14-26" fill="'+b+'" stroke="none" opacity=".58"/>'+
     '<path d="M-4 25C4 7-6-21 25-32C20-20 31 16 2 26Z" fill="'+petal+'"/>'+
     '<path d="M-2 23Q12-16 21-26Q5-15-2 23M1 22Q14 15 20-15Q11 14 1 22" fill="'+b+'" stroke="none" opacity=".7"/>'+
     '<path d="M-13-19Q-7-10-4 14M14-14Q7-1 5 12M-20-19Q-22 4-10 15M20-20Q24 6 11 17" fill="none" stroke="#8f4242" stroke-opacity=".18"/>'+
     '</g>';
 }
 $('#stems').innerHTML=back+front;
 $('#tied').style.display=count?'':'none';
 $('#diagramLabel').textContent=n>101?'Образец оттенка':'Схема букета';
 $('#arrangement').textContent=!n?'Выберите количество':n>101?SHADES[shade]:SHADES[shade]+' · '+n+' шт.';
}
function estimate(){
 const n=Number(qty.value),ok=Number.isInteger(n)&&n>=1&&n<=9999,off=site.tulips.off
 if(off.includes(SHADES[shade]))shade=Math.max(0,SHADES.findIndex(s=>!off.includes(s)))
 $('#total').textContent=ok?(deal()?n.toLocaleString('ru-RU')+' × '+money(site.tulips.price)+' = '+money(n*site.tulips.price):'По запросу'):'Введите от 1 до 9 999'
 $('#colorName').textContent=SHADES[shade]
 ;[...$('#colors').children].forEach((el,i)=>{el.hidden=off.includes(SHADES[i]);el.setAttribute('aria-pressed',shade===i)})
 ;[...$('#sizes').children].forEach(el=>el.setAttribute('aria-pressed',n===Number(el.textContent)))
 bouquet(ok?n:0,shade)
 return ok
}
qty.oninput=estimate

/* Отзывы */
let letterIndex=0
function showLetter(i){
 const n=site.reviews.length
 if(!n)return
 letterIndex=(i+n)%n
 const r=site.reviews[letterIndex]
 $('#storyPhoto').src=pic(r.image);$('#album').classList.toggle('plain',!r.image)
 $('#quote').textContent=r.text
 $('#signature').textContent=r.name
 $('#page').textContent=letterIndex+1+' / '+n
 $('.turn').hidden=n<2
}
$('#prev').onclick=()=>showLetter(letterIndex-1)
$('#next').onclick=()=>showLetter(letterIndex+1)
const album=$('#album')
let touch
album.ontouchstart=e=>{touch=e.touches[0]}
album.ontouchend=e=>{
 if(!touch)return
 const x=e.changedTouches[0].clientX-touch.clientX,y=e.changedTouches[0].clientY-touch.clientY
 if(Math.abs(x)>55&&Math.abs(x)>Math.abs(y)*1.5)showLetter(letterIndex+(x<0?1:-1))
 touch=null
}

/* Заявка */
const form=$('#request'),modal=$('#order'),error=$('#error'),day=$('#day')
let current='',busy=false,event=null,sentAs=''
const extra=$('#extra'),budget=$('#budget')
const selectedGift=()=>giftsToAdd().find(g=>extra.selectedOptions[0]?.dataset.gift===String(g.id))
function options(preferred){
 const standalone=good(current)?.kind==='gift'
 extra.replaceChildren(new Option('Без дополнений',''))
 const group=document.createElement('optgroup')
 group.label='Подарок к цветам'
 if(!standalone)for(const gift of giftsToAdd()){
  const opt=new Option(gift.title+' · '+money(gift.price),'gift-'+gift.id)
  opt.dataset.gift=gift.id
  group.append(opt)
 }
 if(group.children.length)extra.append(group)
 const other=document.createElement('optgroup')
 other.label='Другие пожелания'
 for(const t of site.extras)other.append(new Option(t==='Мягкая игрушка'&&group.children.length?'Игрушка на выбор флориста':t,t))
 if(other.children.length)extra.append(other)
 extra.value=preferred||''
 if(extra.selectedIndex<0)extra.selectedIndex=0
 $('#extraBox').hidden=extra.options.length<2
 $('#extraLabel').textContent=group.children.length?'Подарок к цветам':'Добавить к заказу'
}
function calculate(){
 const gift=selectedGift(),g=good(current),pickup=$('#how').value==='Самовывоз'
 const price=current==='tulip'?(deal()?Number(qty.value)*site.tulips.price:0):g&&!g.out?g.price:0
 const box=$('#calculation')
 const known=!!(price&&gift)
 const subtotal=known?money(price)+' + '+money(gift.price)+' = '+money(price+gift.price):'Цену цветов уточнит флорист'
 const comment=current==='tulip'?'Оформление и доставка отдельно':pickup?'':'Доставка отдельно'
 box.hidden=!gift
 box.innerHTML=gift?picture(gift.images[0])+'<div><strong>'+subtotal+'</strong>'+
   (comment?'<small>'+comment+'</small>':'')+'</div>':''
 $('#send').textContent=known?'Заявка на '+money(price+gift.price):'Отправить заявку'
}
extra.onchange=()=>{
 if(good(current)?.kind!=='gift'&&pairedId){pairedId=selectedGift()?.id||0;paintGoods()}
 calculate()
}
$('#how').onchange=calculate
$('#pair').onclick=()=>{
 if(busy||!giftsToAdd().some(g=>g.id===current))return
 pairedId=current;modal.close();type=tone='';limit=5;priced.checked=false;paintGoods()
 $('#unpair').focus({preventScroll:true});$('#pairing').scrollIntoView({block:'start'})
}
$('#unpair').onclick=()=>{pairedId=0;extra.value='';paintGoods();$('.filters button')?.focus({preventScroll:true})}
const heroCard=g=>g&&g.id===site.heroGood&&site.images.hero===base.images.hero&&g.images[0]===base.images.hero
function describe(){
 const g=good(current)
 $('#pair').hidden=g?.kind!=='gift'||!exact(g)||!decorOpen()||$('#catalog').hidden
 $('#budgetBox').hidden=!(current==='own'||g?.kind==='bouquet'&&!exact(g))
 calculate()
 $('#nameOf').textContent=current==='tulip'?say('tulip'):current==='own'?say('own'):g.title
 $('#description').textContent=current==='tulip'?qty.value+' шт. · '+SHADES[shade]+' · '+(deal()?money(Number(qty.value)*site.tulips.price)+' за цветы':'Цена по запросу'):
  current==='own'?say('ownText'):[g.text.replace(/([^.!?…])$/,'$1.'),g.out?say('out')+'.':'',g.price?'Цена '+money(g.price)+'.':g.priceNote?'Цена '+g.priceNote.toLowerCase()+'.':'',g.price||g.priceNote?'':say(g.kind==='gift'?'gift':'good')].filter(Boolean).join(' ')
}
const clip=$('#clip')
function stopVideo(){
 clip.pause()
 clip.hidden=true
 clip.removeAttribute('src')
 clip.load()
}
function showShot(shot){
 const g=good(current),isVideo=shot.hasAttribute('data-video')
 const frame=$('.chosen .frame')
 if(frame)frame.hidden=isVideo
 $('#photo').hidden=isVideo||!!frame
 if(isVideo){
  clip.src=g.videos[Number(shot.dataset.video)]
  clip.hidden=false
  clip.play().catch(()=>{})
 }else{
  stopVideo()
  $('#photo').src=pic(g.images[Number(shot.dataset.shot)])
 }
 $$('#shots button').forEach(b=>b.setAttribute('aria-pressed',String(b===shot)))
 $('.layout').scrollTop=0
}
function openOrder(id){
 if(!busy)renderOrder(id)
}
function renderOrder(id){
 const flowers=id==='tulip'
 if(flowers&&!estimate())return qty.focus()
 const g=good(id)
 if(!flowers&&id!=='own'&&(!g||g.hidden))return
 stopVideo()
 const changeItem=current!==id
 if(changeItem){$('#wish').value='';budget.value='';day.value=flowers&&site.tulips.day>=today?site.tulips.day:''}
 current=id
 options(changeItem?(paired()?'gift-'+pairedId:''):extra.value)
 describe()
 $('.chosen .frame')?.remove();$('.chosen .study')?.remove()
 const post=heroCard(g)
 $('#photo').hidden=flowers||post
 if(flowers){
   const diagram=$('#spring .study').cloneNode(true)
   diagram.querySelectorAll('[id]:not(linearGradient)').forEach(el=>el.removeAttribute('id'))
   diagram.querySelectorAll('linearGradient').forEach(el=>{el.id='order-'+el.id})
   diagram.querySelectorAll('[fill^="url"]').forEach(el=>el.setAttribute('fill',el.getAttribute('fill').replace('#petal','#order-petal')))
   $('#photo').after(diagram)
 }
 if(post){
   const clone=$('#portrait .frame').cloneNode(true)
   clone.querySelector('img').removeAttribute('data-img')
   clone.querySelector('span').id='mini';clone.querySelector('span').style.cssText=''
   $('#photo').after(clone)
 }
 $('#photo').src=pic(g?.images[0]);$('#photo').alt=g?.title||''
 const videos=g?.videos||[]
 const stills=post?g.images.slice(0,1):g?.images||[]
 $('#shots').innerHTML=(stills.length>1||videos.length?stills.map((k,i)=>'<button type="button" data-shot="'+i+'" aria-label="Фото '+(i+1)+'" aria-pressed="'+!i+'">'+picture(k)+'</button>').join(''):'')+
  videos.map((_,i)=>'<button type="button" data-video="'+i+'" aria-pressed="false"><span aria-hidden="true">▶</span> Видео'+(videos.length>1?' '+(i+1):'')+'</button>').join('')
 clip.poster=pic(stills[0])
 clip.setAttribute('aria-label','Видео · '+(g?.title||''))
 $('#card').value=personalized||g?.id===site.heroGood?clean(greeting.value):''
 write()
 form.hidden=false;$('#thanks').hidden=true;error.textContent=''
 if(!modal.open)modal.showModal()
 modal.scrollTop=0;$('.layout').scrollTop=0
}
$('#card').oninput=()=>{personalized=true;greeting.value=$('#card').value;write()}
document.addEventListener('click',e=>{
 const target=e.target.closest('[data-order]'),shot=e.target.closest('#shots button')
 if(shot)showShot(shot)
 if(target){
  openOrder(/^\d+$/.test(target.dataset.order)?Number(target.dataset.order):target.dataset.order)
  if(e.target.closest('.videoBadge'))$('#shots [data-video]')?.click()
 }
})
const heroAvailable=()=>good(site.heroGood)&&!good(site.heroGood).hidden
$('#heroOrder').onclick=()=>openOrder(heroAvailable()?site.heroGood:'own')
const closeOrder=()=>{if(!busy)modal.close()}
$('.close').onclick=$('#back').onclick=closeOrder
modal.onclick=e=>{if(e.target===modal)closeOrder()}
modal.onclose=()=>{stopVideo();if(!$('#thanks').hidden){pairedId=0;paintGoods();personalized=false;greeting.value=sample;write()}}
modal.oncancel=e=>{if(busy)e.preventDefault()}
const problem=(sel,text)=>{
 error.textContent=text
 const field=$(sel)
 field.focus()
 field.setCustomValidity(text);field.reportValidity()
 field.setCustomValidity('')
}
// Мастер мог сохранить новые цены, пока покупатель заполнял форму
async function renew(){
 const fresh=await (await fetch('/api/card',{cache:'no-store',signal:AbortSignal.timeout(9000)})).json()
 if(fresh.rev===rev)return false
 const previous=extra.value
 rev=fresh.rev;site=complete(fresh.shop);paint()
 const g=good(current)
 if(typeof current==='number'&&(!g||g.hidden)){error.textContent='Эту работу только что убрали с витрины. Закройте окно и выберите другую.';return true}
 renderOrder(current)
 error.textContent=extra.value!==previous?'Выбранное дополнение больше недоступно. Проверьте заказ.':'Витрина только что обновилась. Проверьте описание и отправьте заявку ещё раз.'
 error.scrollIntoView({block:'nearest'})
 return true
}
form.onsubmit=async e=>{
 e.preventDefault()
 if(busy)return
 if(window.masterMode)return masterNote('В режиме мастера заявки не отправляются. Проверить форму можно на обычной странице.')
 const name=clean($('#person').value),phone=clean($('#phone').value),date=day.value
 const amount=$('#budgetBox').hidden?'':budget.value.replace(/\s/g,'')
 if(amount&&(!/^\d+$/.test(amount)||Number(amount)<1||Number(amount)>1000000))return problem('#budget','Укажите бюджет в рублях от 1 до 1 000 000.')
 if(!day.validity.valid||date&&date<today)return problem('#day','Укажите сегодняшнюю или будущую дату.')
 if(site.closed.includes(date))return problem('#day',say('closed'))
 if(!/\p{L}.*\p{L}/u.test(name))return problem('#person','Введите имя.')
 if(!/^\+?[\d\s()-]+$/.test(phone)||!/^[78]\d{10}$/.test(phone.replace(/\D/g,'')))return problem('#phone','Укажите 11 цифр телефона, начиная с 7 или 8.')
 if(!$('#consent').checked)return problem('#consent','Отметьте согласие на обработку данных.')
 const what=current==='tulip'?{type:'tulip',count:Number(qty.value),shade:SHADES[shade]}:current==='own'?{type:'own'}:{type:'good',id:current}
 const gift=selectedGift()
 const data={base:rev,qty:1,consent:'order-2026-12-27',website:form.elements.website.value,what,name,phone,card:clean($('#card').value),how:$('#how').value,date,extra:gift?'':extra.value,gift:gift?.id,budget:amount?Number(amount):undefined,comment:clean($('#wish').value)}
 // Повтор той же заявки после обрыва связи не создаёт вторую
 const same=JSON.stringify({...data,base:0})
 if(same!==sentAs||!event){event=crypto.randomUUID();sentAs=same}
 busy=true;error.textContent=''
 const send=$('#send');send.textContent='Отправляем…'
 for(const el of form.elements)el.disabled=true
 try{
   const res=await fetch('/api/lead',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...{...data,event},source:window.bookSource}),signal:AbortSignal.timeout(25000)})
   if(res.status===409&&await renew())return
   if(!res.ok||!(await res.json()).ok)throw Error(res.status)
   event=null
   clip.pause();form.reset();form.hidden=true;$('#thanks').hidden=false;current='';window.metric?.('lead')
 }catch{
   const p=site.contacts.people[0]
   error.innerHTML='Отправка не подтверждена. Данные сохранены в форме. Телефон лавки <a href="tel:'+tel(p.phone)+'">'+esc(p.phone)+'</a>.'
 }finally{
   busy=false;calculate()
   for(const el of form.elements)el.disabled=false
   if(form.hidden)$('#back').focus()
 }
}

/* Вся страница собирается из site */
function paintContacts(){
 const c=site.contacts
 $$('.address').forEach(el=>{el.textContent=c.address})
 $('.tel').href='tel:'+tel(c.people[0].phone);$('.tel span').textContent=c.people[0].phone
 $('#hours').textContent=c.hours
 $('#map').hidden=!link(c.map);$('#map').href=c.map
 html('#notices',c.notices.filter(n=>!n.until||n.until>=today).map(n=>'<p>'+esc(n.text)+'</p>').join(''))
 const manager=p=>/руководител/iu.test(p.name)
 const phoneLink=p=>'<a href="tel:'+tel(p.phone)+'">'+esc(p.phone)+'</a>'
 const staff=c.people.filter(p=>!manager(p)),heads=c.people.filter(manager)
 const cooperation='Для связи и сотрудничества'
 html('#people',staff.map(p=>'<a href="tel:'+tel(p.phone)+'">'+esc(p.phone)+' · '+esc(p.name.replace(/, флорист$/,''))+'</a>').join('')+
  heads.map(p=>'<span class="cooperation">'+cooperation+'</span><a href="tel:'+tel(p.phone)+'">'+esc(p.phone)+' · '+esc(p.name.split(',')[0])+'</a>').join(''))
 html('#links',[...(link(c.vk)?[{name:'Мы ВКонтакте',url:c.vk}]:[]),...c.links].filter(x=>link(x.url)).map(x=>'<a class="link" target="_blank" rel="noopener" href="'+esc(x.url)+'">'+esc(x.name)+' ↗</a>').join(''))
 html('#visit',staff.map(p=>'<div><dt>'+esc(p.name)+'</dt><dd>'+phoneLink(p)+'</dd></div>').join('')+
  '<div><dt>Лавка</dt><dd>'+esc(c.address)+'</dd></div><div><dt>Часы работы</dt><dd>'+esc(c.hours)+'</dd></div>'+
  heads.map(p=>'<div class="headContact"><dt>'+cooperation+'</dt><dd>'+esc(p.name)+'</dd><dd>'+phoneLink(p)+'</dd></div>').join(''))
}
function paintSections(){
 $$('.own').forEach(el=>el.remove())
 const count=kind=>site.goods.some(g=>g.kind===kind&&!g.hidden)
 for(const row of site.sections){
  let el=document.getElementById(row.id)
  if(row.own){
   el=document.createElement('section')
   el.id=row.id;el.className='wrap own'+(row.image?'':' plain');el.dataset.section=row.id
   el.innerHTML='<div><h2></h2><p></p></div>'
   writeText(el.querySelector('h2'),row.title);el.querySelector('p').textContent=row.text
   if(row.button&&(link(row.url)||/^#[\w-]+$/.test(row.url))){
    const a=document.createElement('a')
    a.className='primary';a.href=row.url;a.textContent=row.button
    if(link(row.url)){a.target='_blank';a.rel='noopener'}
    el.firstChild.append(a)
   }
   if(row.image){const im=new Image;im.src=pic(row.image);im.alt=row.title;im.loading='lazy';el.append(im)}
  }
  const emptyPrices=row.id==='prices'&&!site.prices.some(p=>p.rows.some(r=>!r.hidden))&&!site.also.some(r=>!r.hidden)
  el.hidden=!row.on||emptyPrices||row.id==='reviews'&&!site.reviews.length||row.id==='catalog'&&!count('bouquet')||row.id==='decor'&&!count('gift')||row.id==='spring'&&today>site.tulips.day
  if($('#parts').children[site.sections.indexOf(row)]!==el)$('#parts').append(el)
  const a=$('#menu a[href="#'+row.id+'"]')
  if(a){a.hidden=el.hidden;$('#menu a[href="#contacts"]').before(a)}
 }
}
function paint(){
 document.title=site.title
 $$('[data-t]').forEach(el=>{
  const text=fill(wording(el.dataset.t))
  if(readText(el)!==text)writeText(el,text)
  el.classList.toggle('blank',!text)
 })
 if(!heroAvailable())$('#heroOrder').textContent='Заказать свой букет'
 $('#offer').hidden=!deal();$('#offerLate').hidden=deal()
 $('#banner').hidden=!site.banner;$('#banner').textContent=site.banner
 const css=document.documentElement.style
 for(const k of ['ink','olive','gold'])css.setProperty('--'+k,site.look[k])
 document.body.dataset.head=site.look.font
 $$('[data-img]').forEach(el=>{const src=pic(site.images[el.dataset.img]);if(el.getAttribute('src')!==src)el.src=src})
 $('#portrait .frame').classList.toggle('custom',site.images.hero!==base.images.hero)
 day.min=today
 html('#faq',site.faq.map((r,i)=>'<details'+(i?'':' open')+'><summary>'+esc(r.q)+'</summary><p>'+esc(r.a)+'</p></details>').join(''))
 paintSections();paintContacts();paintGoods();paintPrices();estimate();showLetter(Math.min(letterIndex,site.reviews.length-1));write()
}
function openMaster(){
 if(window.masterMode||location.hash!=='#master')return
 window.masterMode=true
 const css=document.createElement('link'),js=document.createElement('script')
 css.rel='stylesheet';css.href='master.css?v=7';js.src='master.js?v=7'
 js.onerror=()=>{window.masterMode=false}
 document.head.append(css,js)
}
async function loadCard(){
 for(let i=0;;i++)try{
  if(location.protocol==='file:')return {shop:base,rev:0}
  if(!i)return await window.firstCard
  const r=await fetch('/api/card',{cache:'no-store',signal:AbortSignal.timeout(9000)})
  if(!r.ok)throw Error(r.status)
  return await r.json()
 }catch(e){if(i>1)throw e;await new Promise(r=>setTimeout(r,700))}
}
async function boot(){
 let fresh=true
 try{const c=await loadCard();rev=c.rev;site=complete(c.shop)}
 catch(e){console.error(e);fresh=false;site=structuredClone(base);site.prices=[];site.also=[];site.banner='Не удалось загрузить свежие цены. Обновите страницу или позвоните '+site.contacts.people[0].phone+'.'}
 paint()
 document.documentElement.classList.remove('loading')
 if(fresh&&location.hash.length>1&&location.hash!=='#master')document.getElementById(location.hash.slice(1))?.scrollIntoView()
 openMaster()
}
addEventListener('hashchange',openMaster)
boot()
