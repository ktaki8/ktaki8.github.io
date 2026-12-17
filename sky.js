/* Satellites around a turning Earth: ground stations track them, and the framed one changes its orbit.
   An illustration, not live orbital data. Coastlines: Natural Earth (public domain).
   Stops when off screen. With reduced motion on, it draws one still frame. */
(function(){
  var B=atob('AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIABAAAAAAAAAAAAAMAAAAAAAAAAAAAAAAAYAAAAAAAAAAAAAAAAMAAAAAAAAAAAIAAAAAAcAAAAAAAAAABAAAAAAHAAAAAAAAAAAAgQAAAAADwAAAAAAAAAAAAgAAAAAOADAAAAAAAAAIADAAAAAAD4AgAAAAAAAACABwAAAAAA4A8AAMADAAAAPH4AAAAAAAD8AwAA+AEAAAD/PwAAAAAAAPwHAAD4AwAAAP7/AAAAAAAA4D8AAIA/AAAAwP8fAAAAAAAA+D8AAOA/BgAA4P8PAAAAAAAA8P8AAMB/DAAAAP8fCAAAAAAAgP8HAAD/wwAAAMD/AAAAAAAAAPz/AADg/xkAAADwG0AAAAAAAID/fwAA4P8RAAAAwAkAAAAAAACA//8AAMD/AQAAAAARAAAAAAAAAP//AwCA/wMAAAAQAEEAAAAAAAD8/x8AAPwfAAAADAAHAAAAAAAA8P9/AADg/wAAABAIeAIAAAAAAAD+/wAAAP8fAACAu6AAAAAAAAAA4P8HAADw/wcAABAHAAAAAAAAAAD8fwAAAP7/AACA4gAAAAAAAAAAgP8DAAD4/x8AABQMAAAAAAAAAAD4BwCA////AUCAAAIAAAAAAAAA+B8AAP7//x8AAwIAAAAAAAAAABAKAAD8//9HAAZgAAAAAAAAAAAwAAAA+P//FwAG+CAAAAAAAAAADQAAAPz//3kABzwIAAAAAAAA8AcKAAD//38/4MMHAgAAAAAAAMcQAADw///7Bz5+AAAAAAAAABwYAADA///3D/7/BwAAAAAAgB4AAADA//99wv//CwAAAAAA8AMBAAD4/9/3//9/AAAAAACA/wQAAMD//+////8AAAAAAOD/AwAA4L/h////DwEAAAAA/38AAAB+AP///z8MAAAAAP//AAAAOcD///+fDAAAAOD/HwAAOAB//v8/AgAAAMD/fwAAcOh2////AQAAAPj/DwAAXY/7//+fAAAA8P+/AAD89/3//w8AAAD+/xMA8P////9/AAAA//8HAPT/////BwAA+H8/ANT/////RwAA/98HgJH///8HAxD+hwOAkf///0OA8T8MAHD+//9f4P+PYQD2////B/9/Ygzb////8f+ZA5z3/3/+m3jg6f//AGscAP13AHY8ALgFwOABYgSQHwEAAAcJgAIA'),D=Math.PI/180,S=2.3,land=[],n=0;
  for(var la=-60;la<=84;la+=S){var c=Math.max(1,Math.round(Math.cos(la*D)*360/S));for(var i=0;i<c;i++,n++)if(B.charCodeAt(n>>3)>>(n&7)&1)land.push(ll(la,i*360/c-180));}
  function ll(a,o){return [Math.cos(a*D)*Math.sin(o*D),Math.sin(a*D),Math.cos(a*D)*Math.cos(o*D)];}
  var ct=Math.cos(20*D),st=Math.sin(20*D);
  function view(x,y,z){return [x,y*ct-z*st,y*st+z*ct];}           // third value points at the viewer
  function spin(p,a){var s=Math.sin(a),c=Math.cos(a);return view(p[0]*c+p[2]*s,p[1],p[2]*c-p[0]*s);}
  function orb(a,inc,node,th){var x=Math.cos(th)*a,w=Math.sin(th)*a,y=w*Math.sin(inc*D),z=w*Math.cos(inc*D),s=Math.sin(node*D),c=Math.cos(node*D);return view(x*c+z*s,y,z*c-x*s);}
  function hid(p){return p[2]<0&&p[0]*p[0]+p[1]*p[1]<1;}
  function ease(x){x=x<0?0:x>1?1:x;return x*x*(3-2*x);}
  var sites=[[40.4,-80],[48,11],[33.5,-7.6],[-33.9,18.4],[1.3,103.8],[-35,149],[64,-147],[-33,-70]].map(function(q){return ll(q[0],q[1]);});
  // radius, inclination, node, start, seconds per turn, size
  var sats=[[1.24,52,40,.3,17,.8],[1.36,97,-25,2.2,21,.9],[1.55,28,100,4.1,27,.95],[1.3,74,150,5.2,19,.75],[1.68,10,0,1.2,34,1],[1.46,118,70,3.4,24,.85]];
  var seed=7;function rnd(){seed=(seed*16807)%2147483647;return seed/2147483647;}
  var small=[];for(i=0;i<70;i++)small.push([1.12+rnd()*.62,rnd()*130,rnd()*360,rnd()*6.28,16+rnd()*26]);
  // the framed satellite moves from orbit A to orbit B and later back
  var A=[1.27,38,-30],Z=[1.6,66,-8],T=56,P=14,U=5,ph=0,best=-9;
  for(i=0;i<360;i++){var q=orb(1.4,50,-20,i*D);if(q[2]-Math.abs(q[0]-.35)*.6>best){best=q[2]-Math.abs(q[0]-.35)*.6;ph=i*D;}}
  function mix(t){t=((t%T)+T)%T;return t<28?ease((t-U)/4.5):1-ease((t-28-U)/4.5);}
  function tgt(t){var m=mix(t);return orb(A[0]+(Z[0]-A[0])*m,A[1]+(Z[1]-A[1])*m,A[2]+(Z[2]-A[2])*m,ph+(t-U-1.6)*6.2832/P);}
  function start(cv){
    var g=cv.getContext('2d'),box=cv.parentElement,w=0,h=0,k=1,R=1,cx=0,cy=0,raf=0,t0=null,base=0,now=0,still=matchMedia('(prefers-reduced-motion: reduce)').matches;
    var fy=+(cv.dataset.y||.5),fr=+(cv.dataset.r||.3);
    function size(){w=box.clientWidth;h=box.clientHeight;if(!w||!h)return;k=Math.min(2,devicePixelRatio||1);cv.width=w*k;cv.height=h*k;R=Math.min(w,h)*fr;cx=w*(w>700?+(cv.dataset.x||.5):.5);cy=h*fy;draw(now);}
    function X(p){return cx+p[0]*R*(1+p[2]*.05);}function Y(p){return cy-p[1]*R*(1+p[2]*.05);}
    function ring(a,inc,node,col,al,dash){
      [0,1].forEach(function(front){g.beginPath();var on=false,pv=null;
        for(var j=0;j<=120;j++){var p=orb(a,inc,node,j*Math.PI/60),ok=!hid(p)&&(p[2]>=0)===!!front;if(ok){if(!on)g.moveTo(X(pv||p),Y(pv||p));g.lineTo(X(p),Y(p));}on=ok;pv=hid(p)?null:p;}
        g.setLineDash(dash||[]);g.strokeStyle=col;g.globalAlpha=al*(front?1:.42);g.lineWidth=1;g.stroke();});
      g.setLineDash([]);g.globalAlpha=1;
    }
    function trail(f,t,len,col,wd){var b=f(t);for(var j=1;j<=22;j++){var p=f(t-j*len/22);if(!hid(p)&&!hid(b)){g.globalAlpha=(1-j/23)*(p[2]<0?.35:.9);g.strokeStyle=col;g.lineWidth=wd*(1-j/30);g.beginPath();g.moveTo(X(b),Y(b));g.lineTo(X(p),Y(p));g.stroke();}b=p;}g.globalAlpha=1;}
    function craft(p,q,z,hot){ // body, two solar panels, a dish
      if(hid(p))return;var s=z*R*.052*(1+p[2]*.14),an=Math.atan2(Y(q)-Y(p),X(q)-X(p));
      g.save();g.translate(X(p),Y(p));g.rotate(an);g.globalAlpha=p[2]<0?.5:1;
      g.strokeStyle='#9fe3df';g.lineWidth=Math.max(.8,s*.12);g.beginPath();g.moveTo(0,-s*2.5);g.lineTo(0,s*2.5);g.stroke();
      [-1,1].forEach(function(d){g.save();g.translate(0,d*s*1.75);g.fillStyle=hot?'#1b6f78':'#14565c';g.fillRect(-s*.55,-s*.85,s*1.1,s*1.7);g.strokeStyle='#8fdcd8';g.lineWidth=Math.max(.6,s*.07);g.strokeRect(-s*.55,-s*.85,s*1.1,s*1.7);g.beginPath();[-.28,.28].forEach(function(y){g.moveTo(-s*.55,y*s);g.lineTo(s*.55,y*s);});g.moveTo(0,-s*.85);g.lineTo(0,s*.85);g.stroke();g.restore();});
      g.fillStyle='#fbf7ee';g.fillRect(-s*.62,-s*.5,s*1.24,s);g.fillStyle=hot?'#f2a65a':'#b9c9c6';g.fillRect(-s*.62,-s*.5,s*.4,s);g.restore();
    }
    function link(sp,p,col,al,t,o){ // ground station to satellite
      g.strokeStyle=col;g.globalAlpha=al;g.lineWidth=1;g.beginPath();g.moveTo(X(sp),Y(sp));g.lineTo(X(p),Y(p));g.stroke();
      for(var j=0;j<2;j++){var f=((t*.7+o+j*.5)%1);g.globalAlpha=Math.min(1,al*2)*Math.sin(f*Math.PI);g.fillStyle=col;g.beginPath();g.arc(X(sp)+(X(p)-X(sp))*f,Y(sp)+(Y(p)-Y(sp))*f,1.7,0,7);g.fill();}g.globalAlpha=1;
    }
    function sees(sp,p){var l=Math.hypot(p[0],p[1],p[2]),d=(sp[0]*p[0]+sp[1]*p[1]+sp[2]*p[2]);return sp[2]>.08&&d>1.015&&d/l>.6&&!hid(p);}
    function draw(t){
      if(!w)return;g.setTransform(k,0,0,k,0,0);g.globalAlpha=1;g.fillStyle='#050b0d';g.fillRect(0,0,w,h);
      var a=-.3+t*.055,m=mix(t),u=((t%28)+28)%28,fwd=((t%T)+T)%T<28,old=fwd?A:Z,nu=fwd?Z:A,j,p,gr;
      seed=99;for(j=0;j<90;j++){g.globalAlpha=.12+rnd()*.4;g.fillStyle='#cfe9e6';g.fillRect(rnd()*w,rnd()*h,1.1,1.1);}g.globalAlpha=1;
      gr=g.createRadialGradient(cx,cy,R*.9,cx,cy,R*1.5);gr.addColorStop(0,'rgba(88,198,194,.34)');gr.addColorStop(.3,'rgba(88,198,194,.1)');gr.addColorStop(1,'rgba(88,198,194,0)');g.fillStyle=gr;g.fillRect(0,0,w,h);
      var S0=sats.map(function(s){var f=function(x){return orb(s[0],s[1],s[2],s[3]+x*6.2832/s[4]);};return {s:s,f:f,p:f(t),q:f(t+.12)};});
      var C={p:tgt(t),q:tgt(t+.12)};
      function layer(front){
        small.forEach(function(s){var p=orb(s[0],s[1],s[2],s[3]+t*6.2832/s[4]);if((p[2]>=0)!==front||hid(p))return;g.globalAlpha=front?.8:.35;g.fillStyle='#8fdcd8';g.beginPath();g.arc(X(p),Y(p),front?1.25:.95,0,7);g.fill();});g.globalAlpha=1;
        S0.forEach(function(o){if((o.p[2]>=0)===front){trail(o.f,t,2.6,'#58c6c2',1.6);craft(o.p,o.q,o.s[5],false);}});
      }
      S0.forEach(function(o){ring(o.s[0],o.s[1],o.s[2],'#58c6c2',.2);});
      layer(false);
      // Earth
      gr=g.createRadialGradient(cx-R*.42,cy-R*.46,R*.1,cx,cy,R);gr.addColorStop(0,'#12393d');gr.addColorStop(.62,'#0a2226');gr.addColorStop(1,'#061417');g.fillStyle=gr;g.beginPath();g.arc(cx,cy,R,0,7);g.fill();
      g.strokeStyle='rgba(143,220,216,.55)';g.lineWidth=1.1;g.stroke();
      var bk=[[],[],[],[]];for(j=0;j<land.length;j++){p=spin(land[j],a);if(p[2]>.03)bk[Math.max(0,Math.min(3,Math.floor((p[2]*.55-p[0]*.4+p[1]*.42+.18)*4)))].push(p);}
      var ds=Math.max(1.1,R*.0155);bk.forEach(function(l,b){g.fillStyle=['#1d5557','#33888a','#62c4c0','#b4ece7'][b];l.forEach(function(p){var z=ds*(.55+.45*p[2]);g.fillRect(X(p)-z/2,Y(p)-z/2,z,z);});});
      // orbit of the framed satellite: old path dashed, new path solid
      var gone=1-ease((u-U-5)/6),come=ease((u-U)/2.2);
      if(u>=U&&gone>0)ring(old[0],old[1],old[2],'#f2a65a',.6*gone,[4,6]);
      if(u<U)ring(old[0],old[1],old[2],'#f2a65a',.75);else ring(nu[0],nu[1],nu[2],'#f2a65a',.75*come);
      // tracking links
      var G=sites.map(function(s){return spin(s,a);}),bi=-1,bd=0;
      G.forEach(function(sp,i){if(sp[2]<=.05)return;g.fillStyle='#f2a65a';g.beginPath();g.arc(X(sp),Y(sp),2.3,0,7);g.fill();
        var f=(t*.45+i*.3)%1;g.globalAlpha=(1-f)*.6*sp[2];g.strokeStyle='#f2a65a';g.lineWidth=1;g.beginPath();g.arc(X(sp),Y(sp),2.3+f*R*.07,0,7);g.stroke();g.globalAlpha=1;
        var d=(sp[0]*C.p[0]+sp[1]*C.p[1]+sp[2]*C.p[2])/Math.hypot(C.p[0],C.p[1],C.p[2]);if(sees(sp,C.p)&&d>bd){bd=d;bi=i;}});
      S0.forEach(function(o,i){var b=-1,e=0;G.forEach(function(sp,n){var d=sp[0]*o.p[0]+sp[1]*o.p[1]+sp[2]*o.p[2];if(n!==bi&&sees(sp,o.p)&&d>e){e=d;b=n;}});if(b>=0)link(G[b],o.p,'#58c6c2',.5,t,i*.17);});
      if(bi>=0)link(G[bi],C.p,'#f2a65a',.85,t,0);
      layer(true);
      trail(tgt,t,3.2,'#f2a65a',2.2);
      var burn=u>U-.1&&u<U+3.4;
      if(burn&&!hid(C.p)){var an=Math.atan2(Y(C.q)-Y(C.p),X(C.q)-X(C.p));for(j=0;j<16;j++){var f=(t*1.7+j/16)%1,sp2=Math.sin(j*12.9)*.34;g.globalAlpha=(1-f)*.85;g.fillStyle=f<.35?'#fff1dc':'#f2a65a';g.beginPath();g.arc(X(C.p)-Math.cos(an+sp2)*R*(.06+f*.24),Y(C.p)-Math.sin(an+sp2)*R*(.06+f*.24),R*.014*(1-f*.6),0,7);g.fill();}g.globalAlpha=1;}
      craft(C.p,C.q,1.35,true);
      // tracking frame
      var x=X(C.p),y=Y(C.p),b=R*(.21+(burn?.03*Math.sin(t*9):0)),c=b*.38;g.globalAlpha=hid(C.p)?.35:1;g.strokeStyle='#ffbf80';g.lineWidth=1.5;g.beginPath();
      [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(function(v){g.moveTo(x+v[0]*b,y+v[1]*(b-c));g.lineTo(x+v[0]*b,y+v[1]*b);g.lineTo(x+v[0]*(b-c),y+v[1]*b);});g.stroke();g.globalAlpha=1;
    }
    function step(s){if(t0===null)t0=s;now=base+(s-t0)/1000;draw(now);raf=requestAnimationFrame(step);}
    function stop(){cancelAnimationFrame(raf);raf=0;base=now;t0=null;}
    if(still)now=U+2.6; size();box.classList.add('on');
    if('ResizeObserver' in window)new ResizeObserver(size).observe(box);else addEventListener('resize',size);
    cv.still=function(t){stop();now=t;draw(t);};
    if(still||!('IntersectionObserver' in window))return;
    new IntersectionObserver(function(e){if(e[e.length-1].isIntersecting){if(!raf)raf=requestAnimationFrame(step);}else stop();},{threshold:.05}).observe(box);
  }
  [].forEach.call(document.querySelectorAll('canvas.sky'),start);
})();
