(() => {
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const stack=document.querySelector('.stack-card'), home=stack.closest('.home-stack'), deck=$('#deckWrap'), tray=$('#pickedTray');
  const dialog=$('#cardInspect'), inspect=$('#inspectArt'), close=dialog.querySelector('.inspect-close');
  const originalShuffle=shuffle, originalDeal=renderDeck, originalPick=pickCard;
  let nextOrder, homeDrag, pickDrag, ignoreStackClickUntil=0, ignorePick=null, lastFocus;
  let homeOrder=originalShuffle(CARDS), faceUp=false, shuffling=false, faceTicket=0, pending, turnAnimation;
  const front=home.querySelector('.home-front'), rotor=home.querySelector('.home-rotor'), stackStatus=$('#stackStatus');
  shuffle=function(items){if(items===CARDS&&nextOrder){const order=nextOrder;nextOrder=null;return order.slice()}return originalShuffle(items)};
  function preload(c){
    if(pending?.id===c.id)return pending;
    const img=new Image();img.className='home-face-image';img.alt=c.name;img.draggable=false;
    img.decoding='async';img.fetchPriority='high';img.src='cards/'+c.id+'.jpg';
    const entry={id:c.id,img,ready:false,promise:null};
    entry.promise=img.decode().then(()=>{entry.ready=true;return true},()=>false);
    pending=entry;return entry;
  }
  preload(homeOrder[0]);
  function rotateFace(up){
    const from=faceUp?180:0,to=up?180:0,c=homeOrder[0];
    turnAnimation?.cancel();faceUp=up;
    stack.classList.toggle('face-up',up);
    stack.setAttribute('aria-pressed',String(up));front.setAttribute('aria-hidden',String(!up));
    stack.setAttribute('aria-label',up?c.name+'. Повернуть рубашкой вверх':'Перевернуть верхнюю карту');
    stackStatus.textContent=up?c.name:'';
    if(from===to||reduced())return null;
    turnAnimation=rotor.animate([
      {transform:`translateZ(0px) rotateY(${from}deg)`},
      {transform:'translateZ(29px) rotateY(90deg)',offset:.48},
      {transform:`translateZ(0px) rotateY(${to}deg)`}
    ],{duration:435,easing:'cubic-bezier(.27,.58,.28,1)'});
    return turnAnimation;
  }
  function handFace(up){
    const ticket=++faceTicket;
    if(!up)return rotateFace(false);
    const c=homeOrder[0],entry=preload(c);
    const show=()=>{
      if(ticket!==faceTicket||homeOrder[0].id!==c.id||shuffling)return;
      if(!entry.ready){if(pending===entry)pending=null;toast('Не удалось загрузить изображение карты');return;}
      if(front.dataset.cardId!==c.id){front.replaceChildren(entry.img);front.dataset.cardId=c.id;}
      haptic('light');rotateFace(true);
    };
    if(entry.ready)show();else entry.promise.then(show);
  }
  function shuffleHome(dir=1){
    if(shuffling)return;
    const prev=homeOrder[0].id, order=originalShuffle(CARDS);
    if(order[0].id===prev){const i=1+Math.floor(entropy()*(order.length-1));[order[0],order[i]]=[order[i],order[0]];}
    shuffling=true;home.classList.add('home-shuffling');
    const closing=handFace(false);
    homeOrder=order;nextOrder=order.slice();preload(order[0]);haptic('light');
    const revealStatus=()=>{shuffling=false;home.classList.remove('home-shuffling');stackStatus.textContent='Колода перетасована. Сверху новая карта.';};
    if(reduced()){revealStatus();return;}
    const run=()=>{
      const fan=home.querySelector('.stack-fan');
      const strips=Array.from({length:5},(_,i)=>{
        const el=document.createElement('span');el.className='shuffle-slip';el.setAttribute('aria-hidden','true');home.append(el);return [el,i];
      });
      const distance=Math.min(106,home.clientWidth*.25);
      const packets=[stack,fan].map((el,i)=>{
        const base=getComputedStyle(el).transform, n=(i?1:-1)*dir, x=n*distance;
        return el.animate([
          {transform:base,zIndex:i?1:3},
          {transform:base+` translate(${x}px,${i?16:-19}px) rotate(${n*25}deg)`,offset:.24,zIndex:i?2:4},
          {transform:base+` translate(${x*.62}px,${i?22:-18}px) rotate(${n*13}deg)`,offset:.51,zIndex:i?2:4},
          {transform:base+` translate(${-x*.14}px,${i?-3:5}px) rotate(${n*4}deg)`,offset:.81,zIndex:i?2:4},
          {transform:base,zIndex:i?1:3}
        ],{duration:720,easing:'cubic-bezier(.24,.63,.24,1)'});
      });
      const slips=strips.map(([el,i])=>{
        const n=(i%2?1:-1)*dir,x=n*distance*.85;
        return el.animate([
          {transform:`translate(-50%,-50%) translateX(${x}px) rotate(${n*20}deg)`,opacity:0},
          {transform:`translate(-50%,-50%) translateX(${x*.57}px) translateY(${-18+i*5}px) rotate(${n*10}deg)`,opacity:1,offset:.21},
          {transform:`translate(-50%,-50%) translateX(${-x*.24}px) translateY(${13-i*4}px) rotate(${-n*7}deg)`,opacity:1,offset:.52},
          {transform:'translate(-50%,-50%) rotate(0deg)',opacity:0}
        ],{delay:155+i*46,duration:387,easing:'cubic-bezier(.21,.62,.27,1)'});
      });
      Promise.allSettled([...packets,...slips].map(a=>a.finished)).then(()=>{strips.forEach(([e])=>e.remove());revealStatus();});
    };
    if(closing)closing.finished.catch(()=>{}).then(run);else run();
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
    const n=picked.length;if(n>=spread||card.disabled||card.classList.contains('chosen')){ghost?.remove();return}
    const g=ghost||(!reduced()?ghostOf(card,card.getBoundingClientRect()):null);
    const ix=pool.findIndex(c=>c.id===card.dataset.candidate);
    if(ix<0){g?.remove();return}
    if(ix)[pool[0],pool[ix]]=[pool[ix],pool[0]];
    originalPick(card,i);
    labelPlaces();
    finishFlight(g,tray.children[n]);
  }
  pickCard=(card,i)=>choose(card,i);
  let round=0;
  function labelPlaces(){[...tray.children].forEach((el,i)=>el.setAttribute('aria-label','Позиция '+(i+1)+' из '+spread))}
  renderDeck=function(){
    originalDeal();labelPlaces();tray.style.visibility='';
    const stamp=++round,cards=[...deck.querySelectorAll('.floating-card')], note=$('#pickNote'), normal=note.textContent;
    cards.forEach((card,i)=>{card.dataset.ritualSlot=i;card.dataset.candidate=pool[i].id});
    if(reduced())return;
    note.textContent='Перемешиваем колоду…';tray.style.visibility='hidden';
    cards.forEach(card=>{card.disabled=true;card.style.visibility='hidden'});
    const distance=Math.min(116,deck.clientWidth*.29);
    const piles=[-1,1,-1,1].map((dir,i)=>{
      const el=document.createElement('span');el.className='ritual-packet';el.innerHTML=cardBack();el.setAttribute('aria-hidden','true');
      el.style.width=cards[0].offsetWidth+'px';deck.append(el);
      const base='translate(-50%,-50%) ', x=dir*distance*(i<2?.83:.44);
      const anim=el.animate([
        {transform:base+'rotate(0deg)',opacity:i<2?1:0},
        {transform:base+`translate(${x}px,${i<2?-14:13}px) rotate(${dir*18}deg)`,opacity:1,offset:.34},
        {transform:base+`translate(${-x*.31}px,${8+i*2}px) rotate(${-dir*8}deg)`,opacity:1,offset:.66},
        {transform:base+`translateY(${i*1.6}px) rotate(0deg)`,opacity:1}
      ],{duration:500,delay:i*24,easing:'cubic-bezier(.27,.65,.25,1)',fill:'both'});
      return [el,anim.finished.catch(()=>{})];
    });
    Promise.all(piles.map(([,p])=>p)).then(()=>{
      piles.forEach(([el])=>el.remove());
      if(stamp!==round||currentView!=='deal')return;
      note.textContent='Раздаём карты…';tray.style.visibility='';
      [...tray.children].forEach((el,i)=>el.animate([{opacity:0,transform:'translateY(12px) scale(.8)'},{opacity:1,transform:'none'}],{duration:260,delay:35*i,easing:'ease-out',fill:'backwards'}));
      const seq=cards.map((card,i)=>{
        const end=getComputedStyle(card).transform;card.style.visibility='';
        return card.animate([{transform:'translate(0,-12px) scale(.93)',opacity:0},{transform:end,opacity:1}],{duration:315,delay:i*45,easing:'cubic-bezier(.2,.7,.25,1)',fill:'backwards'}).finished.catch(()=>{});
      });
      return Promise.all(seq).then(()=>{if(stamp===round&&currentView==='deal'){note.textContent=normal;cards.forEach(card=>card.disabled=false);}});
    });
  };
  function arrive(items,step){
    if(reduced())return;
    [...items].forEach((el,i)=>el?.animate([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:275,delay:step*i,easing:'ease-out',fill:'backwards'}));
  }
  const oldRenderReading=renderReading;
  renderReading=function(r){oldRenderReading(r);arrive([$('#readQuestion'),...$('#resultsGrid').children,$('#readingSheet')],38)};
  const oldReveal=goReveal;
  goReveal=function(){oldReveal();if(currentView==='reveal')arrive($('#revealGrid').children,62)};
  deck.addEventListener('pointerdown',e=>{
    const card=e.target.closest('.floating-card');if(!card||card.disabled||card.classList.contains('chosen')||!e.isPrimary||e.button!==0)return;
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
