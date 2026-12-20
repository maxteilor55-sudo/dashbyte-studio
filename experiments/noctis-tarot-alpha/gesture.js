(() => {
  const selector = '#revealGrid .flip,.turn-card';
  const reset = el => ['--rx','--ry','--rz','--sx','--sy','--shine','--beam'].forEach(p=>el.style.removeProperty(p));
  const set = (el,key,val) => el.style.setProperty('--'+key,val);
  const clamp = (n,l,h) => Math.min(h,Math.max(l,n));
  let held, frame, latest, hover;
  function paint(e, el, x, y, free) {
    const rect=el.getBoundingClientRect(); if(!rect.width||!rect.height)return;
    const px=clamp((e.clientX-rect.left)/rect.width,0,1), py=clamp((e.clientY-rect.top)/rect.height,0,1);
    const rx=free?clamp(-y*.38,-88,88):(0.5-py)*24;
    const ry=free?clamp(x*1.35,-720,720):clamp(x*.31+(px-.5)*12,-33,33);
    set(el,'rx',rx+'deg');set(el,'ry',ry+'deg');set(el,'rz',clamp(x*.025,-9,9)+'deg');
    set(el,'sx',(px*100)+'%');set(el,'sy',(py*100)+'%');
    set(el,'beam',(124+Math.sin(ry*Math.PI/180)*63)+'deg');
    set(el,'shine',String(clamp(.45+Math.abs(Math.sin(ry*Math.PI/180))*.48,.45,.93)));
  }
  function queue(e, el, x, y, free) {
    latest=[e,el,x,y,free];
    if(!frame) frame=requestAnimationFrame(()=>{frame=0;if(latest)paint(...latest);latest=null;});
  }
  function decorate(root) {
    const cards=[...(root.matches?.(selector)?[root]:[]),...(root.querySelectorAll?.(selector)||[])];
    for(const card of cards){
      const target=card.classList.contains('flip')?card:card.querySelector('.turn-inner');
      if(!target||target.querySelector(':scope > .noctis-edge'))continue;
      const edge=document.createElement('span');edge.className='noctis-edge';edge.setAttribute('aria-hidden','true');target.prepend(edge);
    }
  }
  decorate(document);
  const obs = new MutationObserver(rs=>rs.forEach(r=>r.addedNodes.forEach(n=>{if(n.nodeType===1)decorate(n)})));
  obs.observe(document.body,{childList:true,subtree:true});
  const read = document.querySelector('#revealGrid');
  const help = document.createElement('p');help.className='noctis-gesture';help.textContent='Коснись карты, чтобы открыть. ';
  const mode=document.createElement('button');mode.type='button';mode.textContent='Взять карты в руки';mode.setAttribute('aria-pressed','false');
  mode.addEventListener('click',()=>{let on=document.body.classList.toggle('hand-mode');mode.setAttribute('aria-pressed',String(on));mode.textContent=on?'Вернуть карты на стол':'Взять карты в руки';});
  help.append(mode);read?.after(help);
  const modal=document.querySelector('#modalArt');
  if(modal){
    const hint=document.createElement('p');hint.className='noctis-gesture';hint.id='noctis-modal-gesture';
    hint.textContent='Потяни карту в любую сторону, чтобы рассмотреть её.';
    const content=document.querySelector('#modalContent');
    (content?.parentElement||modal.parentElement).prepend(hint);
  }
  // Free-orbit mode owns drag only. Clicks and keyboard still use the original flow.
  let swallowed;
  document.addEventListener('pointerdown',e=>{
    const el=e.target.closest(selector);
    if(!el||!e.isPrimary||e.button!==0||!(el.closest('#modalArt,#inspectArt')||document.body.classList.contains('hand-mode')))return;
    held={el,id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};swallowed=null;e.stopPropagation();
  },true);
  document.addEventListener('pointermove',e=>{
    if(held&&held.id===e.pointerId){
      const {el,x,y}=held, dx=e.clientX-x,dy=e.clientY-y;
      if(!held.moved&&Math.hypot(dx,dy)>6){held.moved=true;el.setPointerCapture(e.pointerId);el.classList.add('is-hand','dragging');}
      if(held.moved){queue(e,el,dx,dy,true);e.stopPropagation();}
      return;
    }
    const el=e.target.closest(selector);
    if(e.pointerType!=='mouse' && el?.classList.contains('dragging')) {
      set(el,'shine','.7');set(el,'beam', (120 + Math.sin(e.clientX/100)*40)+'deg');
      if(!el.dataset.lightReset){el.dataset.lightReset='true';el.addEventListener('lostpointercapture',()=>{reset(el);delete el.dataset.lightReset;},{once:true});}
      return;
    }
    if(hover && hover!==el){reset(hover);hover=null;}
    if(el&&!el.classList.contains('dragging')&&e.pointerType==='mouse'){hover=el;queue(e,el,0,0,false);}
  },true);
  for(const name of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(name,e=>{
    if(!held||held.id!==e.pointerId)return;
    if(name==='lostpointercapture'&&e.target!==held.el)return;
    const {el,moved,x}=held;held=null;
    if(latest?.[1]===el)latest=null;
    el.classList.remove('dragging','is-hand');reset(el);
    if(!moved||name!=='pointerup')return;
    swallowed=el;setTimeout(()=>{if(swallowed===el)swallowed=null;},400);
    const nearest=Math.round((e.clientX-x)*1.35/180);
    if(Math.abs(nearest)%2===1){
      if(el.classList.contains('flip'))turnReveal(Number(el.id.slice(4)));
      else if(!el.closest('button'))turnTo(el,!el.classList.contains('turned'));
    }
    e.stopPropagation();
  },true);
  window.addEventListener('click',e=>{if(swallowed?.contains(e.target)){swallowed=null;e.preventDefault();e.stopImmediatePropagation();}},true);
  document.addEventListener('pointerleave',()=>{if(hover){if(latest?.[1]===hover)latest=null;reset(hover);hover=null;}});
})();
