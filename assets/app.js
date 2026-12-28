(function(){
'use strict';
const $=s=>document.querySelector(s);
const esc=x=>String(x??'').replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]));
const button=(text,attrs)=>`<button type="button" ${attrs}>${esc(text)}</button>`;
let db,filter='',active,slide,player,deferred,returnHash='',originFocus=null;
const panel=$('#project'),zoom=$('#lightbox');
$('#theme').onclick=()=>{
 const val=document.documentElement.dataset.theme==='dark'?'light':'dark';
 document.documentElement.dataset.theme=val;
 try{localStorage.setItem('portfolioTheme',val)}catch{}
};
function card(p,large=false){
 const cred=p.badge || p.kind;
 const art=p.cover?`<img src="${esc(p.cover)}" alt="" ${large?'fetchpriority="high"':'loading="lazy"'}>`:
 `<div class="diagram"><strong>${p.code==='P23'?'AR':'VR'}</strong><span>${p.notes.map(n=>esc(n[0])).join(' → ')}</span></div>`;
 return `<a class="card ${p.code}" href="#${p.code}"><div class="art">${art}<span class="stamp ${p.badge?'gold':''}">${esc(cred)}</span></div>
 <div class="copy"><h3>${esc(p.name)}<span aria-hidden="true">↗</span></h3><div class="sub">${esc(p.sub)}</div>
 ${large?`<p>${esc(p.lead)}</p>`:''}</div></a>`;
}
function fill(){
 const find=code=>db.projects.find(p=>p.code===code);
 $('#featured-grid').innerHTML=db.featured_codes.map(k=>card(find(k),true)).join('');
 const paths=['<path d="M6 5v14m0-8c0-4 12 0 12-6"/><circle cx="6" cy="4" r="2"/><circle cx="18" cy="4" r="2"/><circle cx="6" cy="20" r="2"/>','<path d="M4 4h16v16H4zM8 9h8m-8 4h8m-8 4h5"/>','<path d="M4 5h16v14H4zM8 12l3 3 5-6"/>'];
 $('#samples-grid').innerHTML=[db.sample_docs[0],{code:'P28',sub:'内容运营',name:'游戏攻略与工具教程',summary:'把反复查视频的开服过程整理为 5 个环节、12 张配图，附两篇博客原文。'},db.sample_docs[1]].map((s,i)=>
 `<a class="sample" href="#${s.code}"><div class="label"><svg aria-hidden="true" viewBox="0 0 24 24">${paths[i]}</svg>${s.sub}</div><h3>${s.name}<span>↗</span></h3><p>${s.summary}</p></a>`).join('');
 $('#tabs').innerHTML=['',...new Set(db.projects.map(x=>x.category))].map(t=>button(t||'全部',`data-filter="${esc(t)}"`)).join('');
 $('#tabs').onclick=e=>{if(e.target.tagName==='BUTTON'){filter=e.target.dataset.filter;render()}};
 $('#format').onchange=$('#query').oninput=render;
 $('#clear').onclick=()=>{filter=$('#format').value=$('#query').value='';render()};
 $('#games').innerHTML=db.games.map(g=>`<h4>${esc(g.title)}</h4><p>${g.games.map(x=>esc(x.name)+' '+esc(x.meta)).join('，')}</p>`).join('');
 render();
}
function render(){
 const q=$('#query').value.trim().toLowerCase(),fmt=$('#format').value;
 const items=db.projects.filter(p=>{
  const type=p.videos.length?'video':!p.cover||p.code==='P28'?'writing':'gallery';
  return (!filter||p.category===filter)&&(!fmt||fmt===type)&&(!q||[p.code,p.name,p.category,p.summary,p.role,p.sub,p.kind,p.badge,p.lead,...p.tech_stack,...p.notes.flat(),...p.shots.map(s=>s.caption)].join(' ').toLowerCase().includes(q));
 });
 document.querySelectorAll('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.filter===filter?'true':'false'));
 $('#count').textContent=`${items.length} / ${db.projects.length}`;
 $('#projects-grid').innerHTML=items.map(p=>card(p)).join('');
 $('#empty').hidden=!!items.length;
}
function stopPlayer(){
 if(player){player.destroy();player=null}
 const el=$('#movie');
 if(el){el.pause();el.removeAttribute('src');el.load()}
}
function hls(){
 if(window.Hls)return Promise.resolve(window.Hls);
 if(!deferred)deferred=new Promise((ok,no)=>{
  const script=document.createElement('script');
  script.onload=()=>ok(window.Hls);script.onerror=no;script.src='assets/hls.min.js';document.head.append(script);
 });
 return deferred;
}
async function showVideo(index){
 stopPlayer();
 const clip=active.videos[index],stage=$('#stage');
 stage.innerHTML=`<video id="movie" controls playsinline preload="metadata" poster="${esc(clip.poster)}" aria-label="${esc(clip.label)}"></video><p class="caption">${esc(clip.label)}</p>`;
 const video=$('#movie');
 document.querySelectorAll('[data-video]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.video)===index?'true':'false'));
 activatePhoto(-1);
 const fail=()=>{if(video.isConnected)$('#stage .caption').textContent='当前浏览器无法加载视频，可切换下方截图或重新点选视频。'};
 video.onerror=fail;
 try{
  if(!clip.video.endsWith('.m3u8')||video.canPlayType('application/vnd.apple.mpegurl'))video.src=clip.video;
  else{
   const Hls=await hls();
   if(!video.isConnected)return;
   if(!Hls.isSupported()){fail();return}
   player=new Hls({maxBufferLength:22,maxMaxBufferLength:45});
   player.on(Hls.Events.ERROR,(_,event)=>{if(event.fatal)fail()});
   player.loadSource(clip.video);player.attachMedia(video);
  }
  video.play().catch(()=>{});
 }catch{fail()}
}
function activatePhoto(i){
 document.querySelectorAll('[data-pic]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.pic)===i?'true':'false'));
}
function photo(i){
 stopPlayer();slide=i;
 const p=active.shots[i];
 $('#stage').innerHTML=`<button id="enlarge" aria-label="查看原图"><img src="${esc(p.src)}" alt="${esc(p.caption)}"><span>放大 ↗</span></button><p class="caption">${esc(p.caption)}</p>`;
 $('#enlarge').onclick=()=>{big(0);zoom.showModal()};
 document.querySelectorAll('[data-video]').forEach(b=>b.setAttribute('aria-pressed','false'));
 activatePhoto(i);
}
function big(step){
 const a=active.shots;slide=(slide+step+a.length)%a.length;
 $('#full').src=a[slide].src;$('#full').alt=a[slide].caption;
 $('#caption').textContent=`${slide+1} / ${a.length}　${a[slide].caption}`;
}
$('#exit-image').onclick=()=>zoom.close();$('#prev').onclick=()=>big(-1);$('#next').onclick=()=>big(1);
zoom.onclose=()=>{if(panel.open&&active?.shots?.length&&$('#enlarge'))photo(slide)};
function media(p){
 const shots=p.shots.map((s,i)=>`<button data-pic="${i}" aria-label="${esc(s.caption)}" title="${esc(s.caption)}"><img src="${esc(s.src)}" alt=""></button>`).join('');
 const clips=p.videos.map((v,i)=>button('▷ '+v.label,`data-video="${i}"`)).join('');
 const pairs={P01:['样板布置','空间净览'],P36:['放置前','放置后']};
 const pair=pairs[p.code];
 return `<div class="viewer">${pair?`<div class="switcher">${pair.map((v,i)=>button(v,`data-pic="${i}"`)).join('')}</div>`:''}<div id="stage"></div><div class="film">${shots}</div>${clips?`<div class="videos">${clips}</div>`:''}</div>`;
}
function links(p){
 return p.links?.length?`<div class="links">${p.links.map(([url,title])=>`<a href="${esc(url)}" ${url.startsWith('https:')?'target="_blank" rel="noopener noreferrer"':''}>${esc(title)} ↗</a>`).join('')}</div>`:'';
}
function branch(){
 return `<div id="branch"><h3>双结局判定示意</h3><p>切换两项条件，查看对应结果。</p><label><input type="checkbox" id="gate" checked>大门密码正确</label><label><input type="checkbox" id="proof">已取得关键证据</label><output id="result" aria-live="polite"></output></div>`;
}
function detail(p){
 stopPlayer();if(zoom.open)zoom.close();active=p;
 const pictures=!!p.shots?.length;
 $('#crumb').textContent=p.period?`${p.kind}　/　${p.period}`:`工作样例　/　${p.sub}`;
 $('#detail').innerHTML=`<div class="modal-intro">${p.badge?`<div class="prize">${esc(p.badge)}</div>`:''}<h2 id="modal-title">${esc(p.name)}</h2><p>${esc(p.summary)}</p></div>
 <div class="modal-body ${pictures?'two':''}">${pictures?media(p):''}
 <div class="notes">${p.role?`<div class="personal"><h3>${p.cover?'个人职责':'方案范围'}</h3><p>${esc(p.role)}</p></div>`:''}
 ${p.code==='P28'?links(p):''}${p.code==='sample-design'?branch():''}
 ${p.notes.map(([h,t])=>`<div><h3>${esc(h)}</h3><p>${esc(t)}</p></div>`).join('')}
 ${p.tech_stack?`<div class="tags">${p.tech_stack.map(t=>`<span>${esc(t)}</span>`).join('')}</div>`:''}${p.code==='P28'?'':links(p)}</div></div>`;
 if(pictures){
  document.querySelectorAll('[data-pic]').forEach(el=>el.onclick=()=>photo(Number(el.dataset.pic)));
  document.querySelectorAll('[data-video]').forEach(el=>el.onclick=()=>showVideo(Number(el.dataset.video)));
  photo(0);
 }
 if($('#branch')){
  const compute=()=>$('#result').textContent=!$('#gate').checked?'大门仍然关闭，尚未进入结局。':$('#proof').checked?'成功逃脱，警方依据证据捣毁诈骗窝点。':'成功逃脱，但警方缺少捣毁窝点的关键证据。';
  $('#branch').onchange=compute;compute();
 }
 if(!panel.open)panel.showModal();
 panel.scrollTop=0;$('#close').focus({preventScroll:true});$('#share').textContent='复制链接';
}
function route(){
 if(!db)return;
 const key=location.hash.slice(1);
 const p=[...db.projects,...db.sample_docs].find(x=>x.code===(db.aliases[key]||key));
 if(p){
  if(!panel.open)originFocus=document.activeElement;
  detail(p);
 }else{
  returnHash=location.hash;
  if(panel.open)closePanel(false);
  if(/^P\d+$/.test(key)){
   $('#projects').scrollIntoView();$('#empty').hidden=false;
   $('#empty').firstChild.textContent='此旧项目已归档，以下是当前精选作品。';
  }
 }
}
function closePanel(reset=true){
 if(zoom.open)zoom.close();
 stopPlayer();panel.close();$('#detail').replaceChildren();
 if(reset)history.replaceState(null,'',location.pathname+location.search+returnHash);
 if(originFocus?.isConnected)originFocus.focus({preventScroll:true});
}
$('#close').onclick=()=>closePanel();
panel.oncancel=e=>{e.preventDefault();closePanel()};
panel.onclick=e=>{if(e.target===panel)closePanel()};
$('#share').onclick=async()=>{
 try{await navigator.clipboard.writeText(location.href);$('#share').textContent='已复制'}catch{window.prompt('作品链接',location.href)}
};
window.addEventListener('hashchange',route);
document.addEventListener('keydown',e=>{
 if(!panel.open||!['ArrowLeft','ArrowRight'].includes(e.key)||e.target.tagName==='VIDEO'||!active.shots?.length)return;
 const step=e.key==='ArrowRight'?1:-1;
 if(zoom.open)big(step);
 else if($('#enlarge'))photo((slide+step+active.shots.length)%active.shots.length);
});
fetch('data/portfolio.json?v=1228-portfolio3').then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(d=>{
 db=d;fill();route();
 if(!panel.open&&location.hash)document.getElementById(location.hash.slice(1))?.scrollIntoView();
}).catch(()=>{$('#error').hidden=false;$('#featured').prepend($('#error'))});
})();
