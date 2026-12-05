const $ = s => document.querySelector(s);
const video = $('video'), library = new Map();
const time = ms => {
  const seconds = Math.floor(Math.max(0,ms)/1000);
  return [Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
};
const wall = at => new Date(at).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false});
function node(tag,text,cls) {
  const n=document.createElement(tag);
  if(text!==undefined) n.textContent=text;
  if(cls) n.className=cls;
  return n;
}
function prepare(item) {
  const start=item.events.find(e=>e.type==='start');
  if(!start?.at || !Number.isFinite(Date.parse(start.at))) throw Error('时间轴缺少有效的开始时间');
  const stop=item.events.find(e=>e.type==='stop');
  const metrics=item.events.filter(e=>e.type==='metrics');
  const messages=item.events.filter(e=>e.type==='chat' && typeof e.text==='string');
  const duration=stop?.video_ms ?? Math.max(0,...item.events.slice(-5).map(e=>Number(e.video_ms)||0));
  return {...item,start,stop,metrics,messages,duration,key:start.at+'|'+start.url};
}
let current,filter='all',activeRow;
function add(item) {
  const room=prepare(item),old=library.get(room.key);
  library.set(room.key,room);
  if(old?.src?.startsWith('blob:')) URL.revokeObjectURL(old.src);
  return room.key;
}

function sessions() {
  $('#library').replaceChildren();$('#count').textContent=library.size+' 场';
  for(const s of [...library.values()].sort((a,b)=>Date.parse(b.start.at)-Date.parse(a.start.at))) {
    const b=node('button',undefined,'session');b.setAttribute('aria-current',String(s===current));
    b.append(node('b',s.start.room?.replace(/的抖音直播间.*$/,'') || s.folder),node('small',s.start.platform+' · '+wall(s.start.at).split(' ').pop()+' · '+time(s.duration)));
    b.onclick=()=>{select(s.key);if(document.body.dataset.view==='capture')showView('overview');};$('#library').append(b);
  }
}
function select(key) {
  document.body.classList.remove('empty-library');current=library.get(key);filter='all';$('#query').value='';sessions();
  $('#title').textContent=(current.start.room||current.folder).replace(/ - 抖音直播$/,'');
  $('#meta').textContent=current.start.platform;
  $('#details').textContent=wall(current.start.at)+' 开始　·　时长 '+(current.duration/1000).toFixed(1)+' 秒';
  $('#outcome').textContent=current.stop?.reason==='停止录制'?'已保存':(current.stop?.reason?.includes('断开') || current.stop?.reason?.includes('关闭') ? '已保存 · 直播间连接中断' : current.stop?.reason||'缺少停止记录');
  $('#room').hidden=true;
  try {
    const u=new URL(current.start.url);
    if(u.protocol==='https:' && /(^|\.)(douyin|kuaishou|gifshow)\.com$/.test(u.hostname)) {$('#room').href=u.href;$('#room').hidden=false;}
  }catch{}
  $('#stats').replaceChildren();
  const m=current.metrics.at(-1)||{};
  for(const [title,value] of [['在线人数',m.online],['本场点赞',m.likes],['累计观看',m.views],['互动消息',current.messages.length]]) {
    const div=node('div',title,'stat');div.prepend(icon({'在线人数':'people','本场点赞':'heart','累计观看':'eye','互动消息':'chat'}[title]));div.append(node('b',value??'—'));$('#stats').append(div);
  }
  video.pause();video.poster=current.poster||'';video.src=current.src;video.load();
  $('#videoInfo').textContent='WebM · '+(current.size/1048576).toFixed(1)+' MB';
  const body=$('tbody');body.replaceChildren();
  for(const m of current.metrics) {const row=node('tr');for(const x of [time(m.video_ms),m.online,m.likes,m.views])row.append(node('td',x??'—'));body.append(row);}
  feed();chart();updateTime();
}
function activity(text) {return /(?:来了|加入了直播间|为主播点赞了|推荐了直播|关注了主播)[！!\s]*$/.test(text);}
function feed() {
  $('#feed').replaceChildren();activeRow=null;
  const q=$('#query').value.trim().toLowerCase();
  const shown=current.messages.filter(m=>(filter==='all'||(activity(m.text)?'activity':'chat')===filter) && m.text.toLowerCase().includes(q));
  $('#total').textContent=shown.length+' 条';
  for(const b of $('#filters').children)b.setAttribute('aria-pressed',String(b.dataset.filter===filter));
  const frag=document.createDocumentFragment();
  for(const m of shown) {
    const b=node('button',undefined,'event');b.dataset.ms=m.video_ms;
    b.append(node('time',time(m.video_ms)),node('span',m.text));
    b.onclick=()=>{video.currentTime=m.video_ms/1000;video.play().catch(()=>{});};
    frag.append(b);
  }
  if(!shown.length)frag.append(node('p','没有匹配的互动消息','empty'));
  $('#feed').append(frag);updateTime();
}
function updateTime() {
  if (!current) return;
  const ms=(video.currentTime||0)*1000;
  $('#playtime').textContent=time(ms)+' / '+time(current.duration);
  const rows=$('#feed').children;
  let latest=null;
  for(const row of rows){if(!row.dataset.ms || +row.dataset.ms>ms)break;latest=row;}
  if(latest!==activeRow){activeRow?.classList.remove('active');latest?.classList.add('active');activeRow=latest;}
}
function number(v) {
  const match=String(v??'').trim().replaceAll(',','').match(/^(\d+(?:\.\d+)?)\s*([万亿wW]?)\+?$/);
  return match?Number(match[1])*({万:10000,w:10000,W:10000,亿:1e8}[match[2]]||1):null;
}
function chart() {
  const key=$('#metric').value, c=$('#chart');c.replaceChildren();
  const samples=current.metrics.map(m=>({x:m.video_ms,y:number(m[key]),label:m[key]}));
  const values=samples.filter(p=>p.y!==null);
  if(!values.length){c.append(node('p','此场没有采集到该指标。','empty'));return;}
  const ys=values.map(p=>p.y),lo=Math.min(...ys),hi=Math.max(...ys);
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 600 108');svg.classList.add('chartarea');svg.setAttribute('preserveAspectRatio','none');
  const draw=(tag,attrs)=>{const n=document.createElementNS(svg.namespaceURI,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);svg.append(n);return n;};
  for(const y of [12,54,96])draw('line',{x1:0,x2:600,y1:y,y2:y,stroke:'#dfe5e8','stroke-dasharray':'4 4'});
  let prev;
  for(const p of samples){
    if(p.y===null){prev=null;continue;}
    const x=4+592*p.x/Math.max(1,current.duration),y=hi===lo?54:96-84*(p.y-lo)/(hi-lo);
    if(prev)draw('line',{x1:prev.x,x2:x,y1:prev.y,y2:y,stroke:'#92700e','stroke-width':2.4});
    const point=draw('circle',{cx:x,cy:y,r:3.7,fill:'#92700e'});
    const title=document.createElementNS(svg.namespaceURI,'title');title.textContent=time(p.x)+' · '+p.label;point.append(title);prev={x,y};
  }
  const axis=node('div',undefined,'axis');axis.append(node('span','00:00'),node('span',lo===hi?'各次采样均为 '+values[0].label:'采样范围 '+lo.toLocaleString()+' – '+hi.toLocaleString()),node('span',time(current.duration)));c.append(svg,axis);
}
$('#metric').onchange=chart;$('#query').oninput=feed;
$('#filters').onclick=e=>{if(e.target.dataset.filter){filter=e.target.dataset.filter;feed();}};
video.ontimeupdate=updateTime;
video.onerror=()=>{$('#videoInfo').textContent='录像无法播放，请重新导入原始录制目录。';};
$('#help').onclick=()=>$('dialog').showModal();$('#close').onclick=()=>$('dialog').close();
$('#import').onclick=()=>$('#files').click();
$('#files').onchange=async e=>{
  const groups=new Map();
  for(const f of e.target.files){const parts=f.webkitRelativePath.split('/');parts.pop();const path=parts.join('/');if(!groups.has(path))groups.set(path,{});groups.get(path)[f.name]=f;}
  let added=0,last,failed=0;
  for(const [folder,files] of groups) {
    const log=files['时间轴.jsonl'],v=files['录像.webm'];
    if(!log&&!v)continue;
    if(!log||!v){failed++;continue;}
    let src;
    try{const events=(await log.text()).trim().split(/\r?\n/).filter(Boolean).map(JSON.parse);
      src=URL.createObjectURL(v);last=add({folder,events,src,size:v.size});added++;
    }catch{if(src)URL.revokeObjectURL(src);failed++;}
  }
  if(last){select(last);showView('overview');}
  $('#notice').textContent=added?'已读取 '+added+' 场。'+(failed?'另有 '+failed+' 场文件不完整。':''):'未找到完整的录像.webm 和时间轴.jsonl。';
  e.target.value='';
};
const paths = {
  wave:'M3 10v4m4-8v12m5-15v18m5-15v12m4-8v4',
  grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  record:'M3 6h12v12H3z M15 10l6-3v10l-6-3z',
  chart:'M3 3v17h18 M6 15l5-5 4 2 5-7',
  chat:'M3 4h18v13H9l-5 4v-4H3z M7 9h10 M7 12h6',
  help:'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M9 9a3 3 0 1 1 5 2c-1 1-2 1-2 3 M12 17h.01',
  folder:'M2 6h8l2 2h10l-3 12H2z',plus:'M12 4v16 M4 12h16',
  play:'M4 5h16v14H4z M10 9l5 3-5 3z',search:'M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M15 15l6 6',
  download:'M12 3v12m-5-5 5 5 5-5 M4 16v5h16v-5',
  people:'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M2 21v-2a7 7 0 0 1 14 0v2 M16 4a4 4 0 0 1 0 7 M18 14a5 5 0 0 1 4 5v2',
  heart:'M12 20L4 12C-2 4 7 0 12 7c5-7 14-3 8 5z',
  eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'
};
function drawIcon(el) {
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('viewBox','0 0 24 24');
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('d',paths[el.dataset.icon]);
  svg.append(path);el.append(svg);el.setAttribute('aria-hidden','true');
}
function icon(name){const el=node('i');el.dataset.icon=name;drawIcon(el);return el;}
document.querySelectorAll('[data-icon]').forEach(drawIcon);
function showView(view) {
  const button=document.querySelector('#views [data-view="'+view+'"]');
  if(!button)return;
  document.body.dataset.view=view;
  for(const b of $('#views').children){if(b===button)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}
  const name=button.textContent.trim();
  $('#heading').textContent=name;$('#crumb').textContent=name;
  document.title=name+' · 直播工作台';
  $('.trend details').open=view==='data';
  if(view==='capture'||view==='data')video.pause();
}
$('#views').onclick=e=>{const b=e.target.closest('button');if(b)showView(b.dataset.view);};
$('#new').onclick=()=>showView('capture');
$('#events').onclick=()=>{
  const blob=new Blob([current.events.map(e=>JSON.stringify(e)).join('\n')+'\n'],{type:'application/x-ndjson'});
  const link=document.createElement('a');link.href=URL.createObjectURL(blob);
  link.download=current.folder.split('/').pop()+'-时间轴.jsonl';link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
};
showView('overview');
document.body.classList.add('empty-library');
sessions();
$('#firstImport').onclick=()=>$('#files').click();
