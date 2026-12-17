/* Numbers count up when they come into view and reset when they leave, so they play again on the way back.
   Without JavaScript, or with reduced motion on, the plain numbers show. */
(function(){
  var hd=document.querySelector('header');
  if(hd&&document.querySelector('.night')){
    var tick=function(){hd.classList.toggle('top',scrollY<24&&!(menu&&menu.open));};
    addEventListener('scroll',tick,{passive:true});
  }
  var menu=document.querySelector('.menu');
  if(menu){
    menu.addEventListener('click',function(e){if(e.target.closest('a'))menu.open=false;});
    document.addEventListener('click',function(e){if(menu.open&&!menu.contains(e.target))menu.open=false;});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'&&menu.open){menu.open=false;menu.querySelector('summary').focus();}});
  }
  if(tick){tick();if(menu)menu.addEventListener('toggle',tick);}
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||!('IntersectionObserver' in window))return;
  var items=[].map.call(document.querySelectorAll('.stat,.run b,.facts.big dd,.figs b,.facts-light b'),function(el){
    var text=el.textContent.trim(),parts=text.split(/(\d[\d,]*(?:\.\d+)?)/);
    var sr=document.createElement('span'),v=document.createElement('span');
    sr.className='sr';sr.textContent=text;v.className='v';v.setAttribute('aria-hidden','true');v.textContent=text;
    el.textContent='';el.appendChild(sr);el.appendChild(v);el.classList.add('num');
    var group=[].slice.call(el.parentElement.parentElement.children);
    var first=el.matches('.stat,.run b');
    return {first:first,el:el,v:v,text:text,parts:parts,delay:Math.max(0,group.indexOf(el.parentElement))*110,raf:0};
  });
  function at(it,k){
    return it.parts.map(function(p,i){
      if(i%2===0||(it.first&&i>1))return p;
      var dec=(p.split('.')[1]||'').length,n=parseFloat(p.replace(/,/g,''))*k,s=n.toFixed(dec);
      return p.indexOf(',')>-1?Number(s).toLocaleString('en-US',{minimumFractionDigits:dec}):s;
    }).join('');
  }
  function play(it){
    cancelAnimationFrame(it.raf);it.el.classList.add('on');it.el.parentElement.classList.add('on');
    if(it.parts.length<2)return;
    var t0=null;it.v.textContent=at(it,0);
    (function step(t){
      if(t!==undefined){if(t0===null)t0=t+it.delay;
        var p=Math.max(0,Math.min(1,(t-t0)/1500)),k=1-Math.pow(1-p,3);
        it.v.textContent=p<1?at(it,k):it.text;if(p===1)return;}
      it.raf=requestAnimationFrame(step);
    })();
  }
  function reset(it){cancelAnimationFrame(it.raf);it.el.classList.remove('on');it.el.parentElement.classList.remove('on');}
  var io=new IntersectionObserver(function(es){es.forEach(function(e){
    var it=items.filter(function(x){return x.el===e.target;})[0];
    if(e.isIntersecting)play(it);else reset(it);
  });},{threshold:.2});
  items.forEach(function(it){it.v.style.transitionDelay=it.delay+'ms';io.observe(it.el);});
  var mo=new IntersectionObserver(function(es){es.forEach(function(e){e.target.classList.toggle('on',e.isIntersecting);});},{threshold:.25});
  [].forEach.call(document.querySelectorAll('.mosca'),function(m){mo.observe(m);});
})();
