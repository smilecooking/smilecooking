const toggle = document.querySelector('.menu-btn'), nav=document.querySelector('#site-nav');
const closeMenu=()=>{if(nav.dataset.open==='1')toggle.click()};
new MutationObserver(()=>toggle.setAttribute('aria-label',nav.dataset.open==='1'?'メニューを閉じる':'メニューを開く')).observe(nav,{attributes:true,attributeFilter:['data-open']});
document.addEventListener('click',e=>{if(!e.target.closest('.nav,.menu-btn'))closeMenu()});
document.addEventListener('focusin',e=>{if(!e.target.closest('.nav,.menu-btn'))closeMenu()});
window.matchMedia('(width >= 1120px)').addEventListener('change',closeMenu);
const dock=document.querySelector('.dock'),heroButton=document.querySelector('.hero .linebtn') || document.querySelector('main .hero'),end=document.querySelector('.final');
const header=document.querySelector('.header'),inlineCtas=[...document.querySelectorAll('main .linebtn')];
const syncType=()=>{
  document.documentElement.classList.toggle('large-text',parseFloat(getComputedStyle(document.documentElement).fontSize)>17);
};
syncType();
new ResizeObserver(syncType).observe(document.querySelector('main p'));
new ResizeObserver(()=>document.documentElement.style.setProperty('--measured',header.offsetHeight+'px')).observe(header);
function updateDock(){
  const visible=heroButton.getBoundingClientRect().bottom<header.offsetHeight && end.getBoundingClientRect().top>innerHeight &&
      !inlineCtas.some(b=>{const r=b.getBoundingClientRect();return r.top<innerHeight && r.bottom>header.offsetHeight});
  dock.hidden=!visible;
}
new ResizeObserver(updateDock).observe(document.body);
addEventListener('scroll',updateDock,{passive:true});addEventListener('resize',updateDock);
updateDock();
function followLink(){
  const t=document.getElementById(location.hash.slice(1));
  if (!t)return;
  for(let el=t;el;el=el.parentElement)if(el.matches('details'))el.open=true;
  if(t.matches('[role=tabpanel]'))document.getElementById(t.getAttribute('aria-labelledby')).click();
  if(t.matches('details,[role=tabpanel]'))t.scrollIntoView({block:'start'});
}
window.addEventListener('hashchange',followLink);
document.addEventListener('DOMContentLoaded',followLink);

// Keep both portraits available without scripting. Add enlargement only when supported.
const portraits=document.querySelectorAll('.portrait[data-teacher]');
if(portraits.length && typeof HTMLDialogElement!=='undefined' && HTMLDialogElement.prototype.showModal){
  const dialog=document.createElement('dialog');
  dialog.className='teacher-zoom';
  dialog.setAttribute('aria-labelledby','teacher-zoom-title');
  dialog.innerHTML=`<header><strong id="teacher-zoom-title"></strong><button type="button" autofocus aria-label="閉じる"><svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button></header><div class="large-face"></div>`;
  document.body.append(dialog);
  const face=dialog.querySelector('.large-face');
  dialog.querySelector('button').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
  for(const portrait of portraits){
    const open=document.createElement('button');
    open.type='button';
    open.className='portrait-open';
    open.setAttribute('aria-label',portrait.dataset.teacher+'の写真を拡大');
    open.setAttribute('aria-haspopup','dialog');
    open.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6M7 10h6M10 7v6"/></svg>';
    open.addEventListener('click',()=>{
      dialog.querySelector('strong').textContent=portrait.dataset.teacher;
      face.classList.toggle('face-mai',portrait.classList.contains('face-mai'));
      face.classList.toggle('face-team',portrait.classList.contains('face-team'));
      face.replaceChildren(portrait.querySelector('img').cloneNode());
      dialog.showModal();
    });
    portrait.append(open);
  }
}

// A breadcrumb alone cannot tell a visitor whether they came from a lesson or the fee guide.
// Carry only internal paths and fragments, never campaign parameters or external referrers.
(function setupReturnLink(){
  const back=document.querySelector('a[data-return]');
  const slot='smile:next';
  const local=u=>u.pathname+u.hash;
  let previous=history.state?.smilePrevious;
  const restore=()=>{
    if(previous && history.state?.smilePrevious!==previous)
      history.replaceState({...history.state,smilePrevious:previous},'');
  };
  try{
    const pending=JSON.parse(sessionStorage.getItem(slot));
    sessionStorage.removeItem(slot);
    const kind=performance.getEntriesByType('navigation')[0]?.type;
    if(pending && kind==='navigate' && Date.now()-pending.time<30000 && pending.to===local(location)){
      previous=pending;
      restore();
    }
  }catch{} // Direct entry and blocked storage keep the built-in parent link.
  addEventListener('hashchange',restore);
  if(back && previous){
    const from=new URL(previous.from,location.origin);
    if(from.origin===location.origin && from.pathname!==location.pathname){
      back.href=from.href;
      back.lastElementChild.textContent=previous.name+'に戻る';
      back.addEventListener('click',event=>{
        if(!plain(event) || !window.navigation || !previous.key)return;
        const entry=navigation.entries().find(e=>e.key===previous.key && e.index<navigation.currentEntry.index);
        if(!entry?.url || local(new URL(entry.url))!==previous.from)return;
        event.preventDefault();
        // Traverse directly to the source, skipping this page's table-of-contents entries.
        navigation.traverseTo(entry.key).committed.catch(()=>location.assign(back.href));
      });
    }
  }
  function plain(e){
    return !e.defaultPrevented && e.button===0 && !(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey);
  }
  document.addEventListener('click',event=>{
    const a=event.target.closest('a[href]');
    if(!plain(event)||!a||a.target||a.hasAttribute('download')||a===back)return;
    const to=new URL(a.href);
    if(to.origin!==location.origin||to.pathname===location.pathname)return;
    const record={to:local(to),from:local(location),name:document.body.dataset.pageName,
      key:window.navigation?.currentEntry?.key,time:Date.now()};
    try{sessionStorage.setItem(slot,JSON.stringify(record))}catch{}
  });
})();
