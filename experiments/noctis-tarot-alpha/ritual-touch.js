(() => {
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stack=document.querySelector('.stack-card'), home=stack.closest('.home-stack'), deck=$('#deckWrap'), tray=$('#pickedTray');
  const dialog=$('#cardInspect'), inspect=$('#inspectArt'), close=dialog.querySelector('.inspect-close');
  const originalShuffle=shuffle, originalDeal=renderDeck, originalPick=pickCard;
  let nextOrder, homeDrag, pickDrag, ignoreStackClickUntil=0, ignorePick=null, lastFocus;
  let homeOrder=originalShuffle(CARDS), faceUp=false, shuffling=false;
  const front=home.querySelector('.home-front'), stackStatus=$('#stackStatus');
  shuffle=function(items){if(items===CARDS&&nextOrder){const order=nextOrder;nextOrder=null;return order.slice()}return originalShuffle(items)};
  function handFace(up){
    const c=homeOrder[0];faceUp=up;
    if(up && front.dataset.cardId!==c.id){
      front.innerHTML=cardArt(c,false,false);front.dataset.cardId=c.id;
    }
    stack.classList.toggle('face-up',up);
    stack.setAttribute('aria-pressed',String(up));front.setAttribute('aria-hidden',String(!up));
    stack.setAttribute('aria-label',up?c.name+'. Повернуть рубашкой вверх':'Перевернуть верхнюю карту');
    stackStatus.textContent=up?c.name:'';
  }
  function shuffleHome(dir=1){
    if(shuffling)return;
    const prev=homeOrder[0].id, order=originalShuffle(CARDS);
    if(order[0].id===prev){const i=1+Math.floor(entropy()*(order.length-1));[order[0],order[i]]=[order[i],order[0]];}
    homeOrder=order;nextOrder=order.slice();haptic('light');handFace(false);
    stackStatus.textContent='Колода перетасована. Сверху новая карта.';
    if(reduced())return;
    shuffling=true;home.classList.add('home-shuffling');
    const fan=home.querySelector('.stack-fan'), packets=[stack,fan];
    const distance=Math.min(113,home.clientWidth*.25);
    const runs=packets.map((el,i)=>{
      const base=getComputedStyle(el).transform, n=(i?1:-1)*dir, x=n*distance;
      el.getAnimations().forEach(a=>a.cancel());
      return el.animate([
        {transform:base,zIndex:i?1:2},
        {transform:base+` translate(${x}px,${i?20:-22}px) rotate(${n*23}deg)`,offset:.29,zIndex:i?3:2},
        {transform:base+` translate(${-x*.27}px,${i?-15:22}px) rotate(${-n*11}deg)`,offset:.57,zIndex:i?3:2},
        {transform:base+` translate(${-x*.15}px,${i?-4:7}px) rotate(${n*5}deg)`,offset:.83,zIndex:i?3:2},
        {transform:base,zIndex:i?1:2}
      ],{duration:570,easing:'cubic-bezier(.27,.64,.27,1)'});
    });
    Promise.allSettled(runs.map(a=>a.finished)).then(()=>{shuffling=false;home.classList.remove('home-shuffling')});
  }
  stack.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0||shuffling)return;
    ignoreStackClickUntil=0;homeDrag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};stack.setPointerCapture(e.pointerId);
  });
  stack.addEventListener('pointermove',e=>{
    if(homeDrag?.id!==e.pointerId)return;
    const dx=e.clientX-homeDrag.x,dy=e.clientY-homeDrag.y;
    if(Math.hypot(dx,dy)>6)homeDrag.moved=true;
    if(!homeDrag.moved)return;
    const set=(p,v)=>stack.style.setProperty(p,v);
    set('--deck-x',Math.max(-59,Math.min(59,dx/2.5))+'px');set('--deck-y',Math.max(-37,Math.min(37,dy/3))+'px');
    set('--deck-tilt',Math.max(-22,Math.min(22,dx/6))+'deg');
    set('--deck-rx',Math.max(-24,Math.min(24,-dy/5))+'deg');
    set('--deck-ry',Math.max(-28,Math.min(28,dx/5))+'deg');
    stack.classList.add('in-hand');
  });
  for(const type of ['pointerup','pointercancel'])stack.addEventListener(type,e=>{
    if(homeDrag?.id!==e.pointerId)return;const {x,y,moved}=homeDrag;homeDrag=null;
    stack.classList.remove('in-hand');
    for(const p of ['--deck-x','--deck-y','--deck-tilt','--deck-rx','--deck-ry'])stack.style.removeProperty(p);
    if(!moved)return;ignoreStackClickUntil=performance.now()+350;
    if(type==='pointerup'){
      const dx=e.clientX-x,dy=e.clientY-y;
      if(Math.abs(dx)>=65&&Math.abs(dx)>=Math.abs(dy)*.8)shuffleHome(Math.sign(dx));
      else if(Math.abs(dx)>=26||Math.abs(dy)>=37)handFace(!faceUp);
    }
  });
  stack.addEventListener('click',()=>{if(shuffling||performance.now()<ignoreStackClickUntil)return;handFace(!faceUp)});
  stack.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();shuffleHome(e.key==='ArrowRight'?1:-1)}});
  function ghostOf(card,box){
    const g=document.createElement('img');g.src=card.querySelector('img').currentSrc||card.querySelector('img').src;
    g.className='flight-card';g.alt='';g.setAttribute('aria-hidden','true');
    Object.assign(g.style,{width:box.width+'px',height:box.height+'px',left:box.left+'px',top:box.top+'px'});
    document.body.append(g);return g;
  }
  function finishFlight(g,dest){
    if(!g||!dest||reduced()){g?.remove();return}
    const from=g.getBoundingClientRect(),to=dest.getBoundingClientRect(),dx=to.left-from.left,dy=to.top-from.top;
    const final=`translate(${dx}px,${dy}px) scale(${to.width/from.width},${to.height/from.height})`;
    const current=getComputedStyle(g).transform;
    g.style.left=from.left+'px';g.style.top=from.top+'px';
    const a=g.animate([{transform:'none',opacity:1},{transform:`translate(${dx*.35}px,${dy*.5-28}px) rotate(-9deg) scale(.93)`,offset:.55},{transform:final,opacity:.08}],{duration:335,easing:'cubic-bezier(.2,.72,.3,1)',fill:'forwards'});
    dest.classList.add('receiving');a.finished.catch(()=>{}).finally(()=>{g.remove();dest.classList.remove('receiving')});
  }
  function choose(card,i,ghost){
    const n=picked.length;if(n>=spread||card.classList.contains('chosen')){ghost?.remove();return}
    const g=ghost||(!reduced()?ghostOf(card,card.getBoundingClientRect()):null);
    originalPick(card,i);
    finishFlight(g,tray.children[n]);
  }
  pickCard=(card,i)=>choose(card,i);
  renderDeck=function(){
    originalDeal();const cards=[...deck.querySelectorAll('.floating-card')];
    cards.forEach((card,i)=>{card.dataset.ritualSlot=i;if(reduced())return;
      const wave=(i-(cards.length-1)/2)*5;
      card.animate([{transform:'translate(0,30px) rotate(0deg)',opacity:.23},{transform:`translate(${wave*2.7}px,-25px) rotate(${wave*1.6}deg)`,opacity:.94,offset:.46},{transform:getComputedStyle(card).transform,opacity:1}],{duration:445+i*27,easing:'cubic-bezier(.24,.75,.32,1)'});
    });
  };
  deck.addEventListener('pointerdown',e=>{
    const card=e.target.closest('.floating-card');if(!card||card.classList.contains('chosen')||!e.isPrimary||e.button!==0)return;
    ignorePick=null;pickDrag={id:e.pointerId,card,x:e.clientX,y:e.clientY,box:card.getBoundingClientRect(),ghost:null};
  });
  deck.addEventListener('pointermove',e=>{
    const state=pickDrag;if(state?.id!==e.pointerId)return;
    const dx=e.clientX-state.x,dy=e.clientY-state.y;
    if(!state.ghost&&Math.hypot(dx,dy)>8){state.ghost=ghostOf(state.card,state.box);state.card.classList.add('pick-grabbed');state.card.setPointerCapture(e.pointerId);tray.classList.add('drop-active')}
    if(state.ghost)state.ghost.style.transform=`translate(${dx}px,${dy}px) rotate(${Math.min(10,Math.max(-10,dx/15))}deg)`;
  });
  function drop(e){
    const state=pickDrag;if(state?.id!==e.pointerId)return;pickDrag=null;tray.classList.remove('drop-active');
    if(!state.ghost)return;
    state.card.classList.remove('pick-grabbed');ignorePick=state.card;setTimeout(()=>{if(ignorePick===state.card)ignorePick=null},400);
    const b=tray.getBoundingClientRect(),dy=e.clientY-state.y;
    const target=e.clientY>=b.top-32&&e.clientY<=b.bottom+38&&e.clientX>=b.left-30&&e.clientX<=b.right+30;
    if(e.type==='pointerup'&&(target||dy>=52))choose(state.card,Number(state.card.dataset.ritualSlot),state.ghost);
    else state.ghost.remove();
  }
  deck.addEventListener('pointerup',drop);deck.addEventListener('pointercancel',drop);
  deck.addEventListener('click',e=>{if(ignorePick?.contains(e.target)){ignorePick=null;e.stopImmediatePropagation();e.preventDefault()}},true);
  function openInspect(el){
    const card=picked[Number(el.id.slice(4))];if(!card)return;
    lastFocus=el;inspect.innerHTML=cardArt(card,false);enableCardKeys(inspect);
    $('#inspectName').textContent=card.name;dialog.showModal();close.focus();
  }
  function inspectOnTap(e){
    const el=e.target.closest('#revealGrid .flip[data-seen]');
    if(!el||dialog.open)return;
    if(e.type==='keydown'&&!['Enter',' '].includes(e.key))return;
    if(e.defaultPrevented)return;
    e.preventDefault();e.stopImmediatePropagation();openInspect(el);
  }
  document.addEventListener('click',inspectOnTap,true);
  document.addEventListener('keydown',inspectOnTap,true);
  close.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
  dialog.addEventListener('close',()=>{inspect.textContent='';lastFocus?.focus({preventScroll:true});lastFocus=null});
})();
