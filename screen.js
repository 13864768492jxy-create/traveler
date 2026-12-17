'use strict';
const $=s=>document.querySelector(s), main=$('main'), v=$('video'), progress=$('#seek'), notice=$('#notice');
const chapters=[...document.querySelectorAll('nav button')], source='film.m3u8';
let hideTimer, tipTimer, waitTimer, media, retry=0, failed=false, requested=0, moving=false, seen=false, intent=true;
function wake(){
  clearTimeout(hideTimer);
  main.classList.remove('rest');
  if(!v.paused && !moving && !failed) hideTimer=setTimeout(()=>{if(!v.paused && !moving)main.classList.add('rest')},3200);
}
function tip(msg,duration=1800){
  clearTimeout(tipTimer);
  notice.textContent=msg;
  if(duration) tipTimer=setTimeout(()=>notice.textContent='',duration);
}
function action(label){
  $('#action').hidden=!label;
  $('#restart span').textContent=label||'播放';
}
function sync(){
  const t=moving?+progress.value/24:v.currentTime||0, pad=n=>String(Math.floor(n)).padStart(2,'0');
  $('#pos').textContent=pad(t/60)+':'+pad(t%60);
  if(!moving)progress.value=Math.floor(t*24);
  progress.setAttribute('aria-valuetext',Math.floor(t/60)+' 分 '+Math.floor(t%60)+' 秒');
  document.documentElement.style.setProperty('--progress',(100*t/480)+'%');
  for(const b of chapters){
    if(t>=+b.dataset.t && t<+b.dataset.t+5)b.setAttribute('aria-current','true');
    else b.removeAttribute('aria-current');
  }
}
function state(){
  const playing=!v.paused;
  $('#toggle').setAttribute('aria-label',playing?'暂停':'播放');
  $('#icon').setAttribute('d',playing?'M5 4h5v16H5ZM14 4h5v16h-5Z':'M6 3 21 12 6 21Z');
  wake();
}
function fail(msg='暂时无法载入影片'){
  requested=v.currentTime||requested;failed=true;clearTimeout(waitTimer);v.pause();
  tip(msg,0);action('重试');wake();
}
async function play(){
  intent=true;
  if(failed){setup();return}
  try{await v.play()}catch(e){if(intent && v.paused && !failed && e.name!=='AbortError'){action('播放');tip('');wake()}}
}
function toggle(){
  if(v.paused||failed)play();
  else{intent=false;v.pause()}
}
function go(t){
  requested=Math.min(479.958,Math.max(0,t));
  if(!failed && v.readyState>=1){v.currentTime=requested;requested=0}
  play();wake();
}
function waiting(){
  clearTimeout(waitTimer);
  waitTimer=setTimeout(()=>{if(!failed && v.readyState<3 && intent)tip('正在载入…',0)},1000);
}
function setup(){
  if(media)media.destroy();
  failed=false;retry=0;action('');tip('');waiting();
  v.muted=true;v.defaultMuted=true;v.loop=true;
  if(v.canPlayType('application/vnd.apple.mpegurl')){
    v.src=source; play();
  }else if(window.Hls && Hls.isSupported()){
    const h=media=new Hls({maxBufferLength:32,backBufferLength:30,maxMaxBufferLength:60,enableWorker:false});
    h.on(Hls.Events.MANIFEST_PARSED,()=>{if(intent)play()});
    h.on(Hls.Events.ERROR,(_,d)=>{
      if(!d.fatal)return;
      if(retry++<1){
        if(d.type===Hls.ErrorTypes.NETWORK_ERROR){h.startLoad();return}
        if(d.type===Hls.ErrorTypes.MEDIA_ERROR){h.recoverMediaError();return}
      }
      fail();
    });
    h.loadSource(source);h.attachMedia(v);
  }else fail('请用 Safari 或较新版的浏览器打开');
}
v.onloadedmetadata=()=>{if(requested>0){v.currentTime=requested;requested=0}};
v.onwaiting=waiting;
v.onplaying=()=>{clearTimeout(waitTimer);tip('');action('');seen=true;retry=0;state()};
v.oncanplay=()=>{if(!failed && intent && !seen && v.paused)action('播放')};
v.onplay=state;
v.onpause=()=>{state();if(!failed && !v.ended && !v.seeking && !seen)action('播放')};
v.onerror=()=>{if(!media && v.error)fail()};
v.ontimeupdate=sync;
v.onended=()=>{if(intent)go(0)};
v.onclick=()=>{if(main.classList.contains('rest'))wake();else toggle()};
$('#toggle').onclick=toggle;$('#restart').onclick=play;
for(const b of chapters){
  const i=document.createElement('i');i.style.left=(+b.dataset.t/480*100)+'%';$('#ticks').append(i);
  b.onclick=()=>go(+b.dataset.t);
}
progress.oninput=()=>{moving=true;sync();wake()};
progress.onchange=()=>{moving=false;go(progress.value/24)};
progress.onpointercancel=()=>{moving=false;sync();wake()};
document.onpointermove=e=>{if(e.pointerType==='mouse')wake()};
document.onfocusin=wake;
document.onkeydown=e=>{
  wake();
  if(e.target.tagName==='INPUT')return;
  if(e.code==='Space' && e.target.tagName!=='BUTTON'){e.preventDefault();toggle()}
  if(e.code==='ArrowRight'||e.code==='ArrowLeft'){e.preventDefault();go(v.currentTime+(e.code==='ArrowRight'?5:-5))}
};
$('#full').onclick=async()=>{
  try{
    if(document.fullscreenElement)await document.exitFullscreen();
    else if(document.webkitFullscreenElement)document.webkitExitFullscreen();
    else if(main.requestFullscreen)await main.requestFullscreen();
    else if(main.webkitRequestFullscreen)main.webkitRequestFullscreen();
    else if(v.webkitEnterFullscreen)v.webkitEnterFullscreen();
    else tip('请横过手机观看');
  }catch(e){if(v.webkitEnterFullscreen && v.readyState>0)v.webkitEnterFullscreen();else tip('请横过手机观看')}
};
document.onfullscreenchange=document.onwebkitfullscreenchange=()=>{
  const on=!!(document.fullscreenElement||document.webkitFullscreenElement), label=on?'退出全屏':'全屏';
  $('#full span').textContent=label;$('#full').setAttribute('aria-label',label);
  $('#corners').setAttribute('d',on?'M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5':'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5');wake()
};
$('#share').onclick=async()=>{
  const url=new URL('.',location.href).href;
  if(navigator.share){
    try{await navigator.share({title:document.title,url});return}catch(e){if(e.name==='AbortError')return}
  }
  try{await navigator.clipboard.writeText(url);tip('观看链接已复制')}
  catch(e){window.prompt('复制观看链接',url)}
};
setup();sync();wake();
