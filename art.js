/* Moving project pictures, drawn in the browser. Each runs only while it is on screen.
   With reduced motion on, each draws one still frame. */
(function(){
  var T='#58c6c2',L='#c4f1ed',A='#f2a65a',N='#050b0d',TAU=6.28318;
  function rng(s){return function(){s=(s*16807)%2147483647;return s/2147483647;};}
  function ease(x){x=x<0?0:x>1?1:x;return x*x*(3-2*x);}
  function rot(p,ax,ay){var c=Math.cos(ay),s=Math.sin(ay),x=c*p[0]+s*p[2],z=-s*p[0]+c*p[2];c=Math.cos(ax);s=Math.sin(ax);return [x,c*p[1]-s*z,s*p[1]+c*z];}
  function dot(g,x,y,r,c,a){g.globalAlpha=a;g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,7);g.fill();}
  function glow(g,x,y,r,a){var d=g.createRadialGradient(x,y,0,x,y,r);d.addColorStop(0,'rgba(242,166,90,'+a+')');d.addColorStop(1,'rgba(242,166,90,0)');g.globalAlpha=1;g.fillStyle=d;g.fillRect(x-r,y-r,2*r,2*r);}
  var S={};

  // BlastMap: one stolen identity reaches everything; with least privilege it reaches little
  S.blast=function(){
    var r=rng(11),lv=[[{a:0,lo:0,hi:TAU,ok:1}]],rr=[0,.13,.27,.43,.62,.85],n=[0,9,4,3,3,2],l,i,j;
    for(l=1;l<6;l++){lv[l]=[];lv[l-1].forEach(function(p){var c=n[l]-(l>2&&r()<.3?1:0);for(j=0;j<c;j++){var w=(p.hi-p.lo)/c,o={p:p,lo:p.lo+w*j,hi:p.lo+w*j+w,d:rr[l]*(1+.03*(r()-.5)),l:l,s:r()};o.a=(o.lo+o.hi)/2+w*.2*(r()-.5);o.ok=p.ok&&(l===1?j===7||j===2:l===2?j<2:r()<.6);lv[l].push(o);}});}
    lv[0][0].d=0;var all=[].concat.apply([],lv.slice(1));
    return {still:9.6,draw:function(g,w,h,t,cx,cy){
      var R=Math.min(w,h)*.72,u=(t%13),grow=ease(u/5)*1.2,cut=ease((u-6.4)/1.8),off=ease((u-11.6)/1.2),turn=t*.018;
      function P(o){return [cx+Math.cos(o.a+turn)*o.d*R,cy+Math.sin(o.a+turn)*o.d*R*.82];}
      [0,1].forEach(function(hot){g.lineWidth=hot?1.5:1;g.strokeStyle=hot?A:T;g.globalAlpha=hot?.85*(1-off):.36;g.beginPath();
        all.forEach(function(o){var on=o.d<grow&&(o.ok||o.s>cut);o.on=on;if(!!hot!==on)return;var a=P(o.p),b=P(o),m=(o.p.d+o.d)/2*R,x=o.p.l?o.p.a:o.a;g.moveTo(a[0],a[1]);g.quadraticCurveTo(cx+Math.cos(x+turn)*m,cy+Math.sin(x+turn)*m*.82,b[0],b[1]);});g.stroke();});
      all.forEach(function(o){var b=P(o),e=o.on?1-off:0;dot(g,b[0],b[1],(o.l>3?1.5:2.1)+(e?.7:0),e>.2?A:L,e>.2?.95:.75);});
      if(u<5){g.globalAlpha=.5*(1-u/5);g.strokeStyle=A;g.lineWidth=1.2;g.beginPath();g.ellipse(cx,cy,grow*R,grow*R*.82,0,0,7);g.stroke();}
      glow(g,cx,cy,R*.16,.5+.15*Math.sin(t*3));dot(g,cx,cy,5.5,'#ffd9b0',1);
    }};
  };

  // Agent Clearance: an engraved seal turning, with one certified line traced through it
  S.seal=function(){
    var RB=[1.12,.79,.5,.24],AM=[.15,.135,.105,.085],NN=[16,12,8,5],LN=[22,19,15,10];
    return {still:5,draw:function(g,w,h,t,cx,cy){
      var K=Math.min(w,h)*.5;
      function pt(b,ph,th){var r=RB[b]+AM[b]*Math.sin(NN[b]*th+ph+t*.35*(b%2?-1:1))*Math.cos(ph*.5)+.03*Math.sin(NN[b]*2*th+ph*2),q=th+t*.06*(b%2?-1:1),p=rot([r*Math.cos(q),r*Math.sin(q),0],-.78+.07*Math.sin(t*.3),.12*Math.sin(t*.23)),k=3.4/(3.4-p[2]);return [cx+K*(p[0]*.95-p[1]*.31)*k,cy-K*(p[0]*.31+p[1]*.95)*k,p[2]];}
      g.lineWidth=1.1;g.strokeStyle='#6ad0cc';
      for(var b=0;b<4;b++)for(var l=0;l<LN[b];l++){var M=NN[b]*9,ph=TAU*l/LN[b];g.globalAlpha=.46;g.beginPath();for(var i=0;i<=M;i++){var q=pt(b,ph,TAU*i/M);if(i)g.lineTo(q[0],q[1]);else g.moveTo(q[0],q[1]);}g.stroke();}
      var c=t%9,f0=ease((c-6)/3),f1=ease(c/4.5);g.globalAlpha=1;g.strokeStyle=A;g.lineWidth=2;g.beginPath();var e=null;
      for(i=0;i<=170;i++){q=pt(1,.9,TAU*(f0+(f1-f0)*i/170)-1);if(i)g.lineTo(q[0],q[1]);else g.moveTo(q[0],q[1]);e=q;}g.stroke();if(f1>f0+.01){glow(g,e[0],e[1],22,.6);dot(g,e[0],e[1],3.6,'#ffd9b0',1);}
    }};
  };

  // Algorithm Survival Tracker: lattice cryptography, and a search for a short path through it
  S.lattice=function(){
    var pts=[],a,b,c;for(a=-8;a<=8;a++)for(b=-5;b<=5;b++)for(c=-8;c<=5;c++)pts.push([a,b,c]);
    function pos(q){return [q[0]*.62+q[1]*.21+q[2]*.13,q[1]*.6+q[2]*.05,q[2]*.62+q[0]*.04];}
    return {still:5.2,draw:function(g,w,h,t,cx,cy){
      var K=Math.max(w,h)*.17,ay=.62+.16*Math.sin(t*.13),ax=.42+.07*Math.sin(t*.17);
      function P(q){var p=rot(pos(q),ax,ay),z=p[2]-1.2;if(z>5)return null;var k=6.2/(6.2-z);return [cx+K*p[0]*k,cy-K*p[1]*k,k];}
      g.strokeStyle=T;g.lineWidth=1;g.globalAlpha=.2;g.beginPath();
      pts.forEach(function(q){var p=q.s=P(q);if(!p||q[0]===8)return;var n=P([q[0]+1,q[1],q[2]]);if(n){g.moveTo(p[0],p[1]);g.lineTo(n[0],n[1]);}});g.stroke();
      pts.forEach(function(q,i){var p=q.s;if(!p||p[0]<-20||p[1]<-20||p[0]>w+20||p[1]>h+20)return;var tw=.75+.25*Math.sin(t*1.3+i*2.4);if(p[2]>1.75)dot(g,p[0],p[1],p[2]*3.2,T,.16);else dot(g,p[0],p[1],Math.max(.9,p[2]*2.05),p[2]>1.05?L:T,Math.min(1,(p[2]-.28)*1.4)*tw);});
      var u=t%9.5,cy0=Math.floor(t/9.5),r=rng(cy0*97+13),v=[-3,-2,1],path=[v],i;for(i=0;i<7;i++){v=v.slice();v[[0,1,2][i%3===2?2:(r()<.6?0:1)]]+=(i%3===2&&r()<.5)?-1:1;path.push(v);}
      var s=Math.min(7,u/.8),al=1-ease((u-8.4)/1);g.strokeStyle=A;g.lineWidth=2.4;g.lineJoin='round';g.globalAlpha=al;g.beginPath();var e=null;
      for(i=0;i<=Math.ceil(s);i++){var p=P(path[i]);if(!p)return;if(i>s){var o=P(path[i-1]),f=ease(s-(i-1));p=[o[0]+(p[0]-o[0])*f,o[1]+(p[1]-o[1])*f];}if(i)g.lineTo(p[0],p[1]);else g.moveTo(p[0],p[1]);e=p;}g.stroke();
      for(i=0;i<=s;i++){p=P(path[i]);dot(g,p[0],p[1],4.2,A,al);}glow(g,e[0],e[1],26,.55*al);dot(g,e[0],e[1],4.6,'#ffd9b0',al);
    }};
  };

  // SilentFall and the malware brief: a quiet signal spreading out, and where it lands
  S.waves=function(){return {still:3,draw:function(g,w,h,t,cx,cy){
    var K=Math.max(w*.62,h*.8),ox=.35,oz=.45,ct=Math.cos(.62),st=Math.sin(.62);
    function P(x,y,z){var p=rot([x,y,z],0,.22),qy=ct*p[1]-st*p[2],qz=st*p[1]+ct*p[2];if(qz>2.5)return null;var k=3.2/(3.2-qz);return [cx+K*(p[0]-.15)*k*.72,cy-K*qy*k*.72,k];}
    for(var j=0;j<112;j++)for(var i=0;i<176;i++){var x=(i-88)/33,z=(j-66)/25,d=Math.hypot(x-ox,z-oz),y=.17*Math.sin(9*d-t*1.7)*Math.exp(-d*.5),p=P(x,y,z);if(!p||p[0]<0||p[0]>w||p[1]>h)continue;var e=(.42+Math.max(0,y*9+.25))*Math.min(1,p[2]*.95),q=1.7*p[2];g.globalAlpha=Math.min(1,e);g.fillStyle=e>1.1?L:T;g.fillRect(p[0]-q/2,p[1]-q/2,q,q);}
    var b=[-.85,-.45];g.strokeStyle=A;g.lineWidth=1.8;g.globalAlpha=.55;g.beginPath();function ray(f){return P(ox+(b[0]-ox)*f,.1+.6*Math.sin(Math.PI*f),oz+(b[1]-oz)*f);}
    for(i=0;i<=50;i++){p=ray(i/50);if(i)g.lineTo(p[0],p[1]);else g.moveTo(p[0],p[1]);}g.stroke();var f=(t%3.2)/2.2;[0,1].forEach(function(v){p=ray(v);glow(g,p[0],p[1],20,.4);dot(g,p[0],p[1],4.5,A,1);});if(f<1){p=ray(ease(f));glow(g,p[0],p[1],26,.7);dot(g,p[0],p[1],3.8,'#ffe6cc',1);}else{p=ray(1);var v=(f-1)/.45;g.globalAlpha=1-v;g.beginPath();g.arc(p[0],p[1],6+v*26,0,7);g.stroke();}
  }};};

  // Policy brief: the same pattern repeated, one copy singled out
  S.echo=function(){return {still:2,draw:function(g,w,h,t,cx,cy){
    var n=30,hot=Math.floor(t/2.6),f=(t/2.6)%1,pick=(hot*11+19)%24+4;
    for(var l=0;l<n;l++){var u=l/(n-1),c=l===pick,y0=h*(.12+.46*u*u+.36*u),am=h*(.034+.062*u),x0=w*(.28-.34*u),x1=w*(1.04+.14*u);
      [1,-.82].forEach(function(s){g.beginPath();for(var i=0;i<=150;i++){var q=i/150,th=q*26+t*.7,e=Math.pow(Math.abs(Math.sin(q*9.4248+t*.12)),.8),a=(Math.sin(th)*(.65+.35*Math.sin(th*.37))+.35*Math.sin(th*2.7+.8))*e*s,x=x0+(x1-x0)*q,y=y0-a*am*1.4;if(i)g.lineTo(x,y);else g.moveTo(x,y);}
        g.strokeStyle=T;g.lineWidth=1;g.globalAlpha=.34+.5*u;g.stroke();if(c){g.strokeStyle=A;g.lineWidth=2;g.globalAlpha=Math.sin(Math.PI*f);g.stroke();}});}
  }};};

  // Tabletop exercise: a city's networks, and an outage moving through them
  S.grid=function(){
    var n=26,r=rng(5),H=[],G=[],i,j;for(i=0;i<=n;i++)for(j=0;j<=n;j++){H.push([i,j,r()<.42?r()*r()*4.2:0,1.4*Math.sin(i*.9)*Math.cos(j*.8)]);}
    for(i=0;i<26;i++)G.push([Math.floor(r()*n),Math.floor(r()*n),r()<.5,r()*9]);
    return {still:6,draw:function(g,w,h,t,cx,cy){
      var K=Math.max(w,h)*.034,y0=cy-K*n*.53,u=t%12,R=9*ease(u/6)*(1-ease((u-8.5)/3));
      function X(a,b){return cx+(a-b)*K*1.06;}function Y(a,b,z){return y0+(a+b)*K*.53-z*K*.9;}
      function hot(q){return Math.hypot(q[0]-15,q[1]-13)+q[3]<R;}
      [0,1].forEach(function(v){g.strokeStyle=v?A:T;g.globalAlpha=v?.85:.36;g.lineWidth=v?1.4:1;g.beginPath();H.forEach(function(q,k){var z=hot(q);if(z!==!!v)return;var x=X(q[0],q[1]),y=Y(q[0],q[1],0);if(q[0]<n){g.moveTo(x,y);g.lineTo(X(q[0]+1,q[1]),Y(q[0]+1,q[1],0));}if(q[1]<n){g.moveTo(x,y);g.lineTo(X(q[0],q[1]+1),Y(q[0],q[1]+1,0));}if(q[2]){g.moveTo(x,y);g.lineTo(x,Y(q[0],q[1],q[2]));}});g.stroke();});
      H.forEach(function(q){var v=hot(q);dot(g,X(q[0],q[1]),Y(q[0],q[1],q[2]),v?2.5:q[2]?2:1.3,v?A:L,q[2]||v?.95:.5);});
      G.forEach(function(q){var f=(t*1.6+q[3])%n,a=q[2]?f:q[0],b=q[2]?q[1]:f;if(Math.hypot(a-15,b-13)<R)return;dot(g,X(a,b),Y(a,b,0),2.1,'#eafffd',.95);});
    }};
  };

  // DeepSight: video frames passing, one region that does not match
  S.frames=function(){return {still:2.2,draw:function(g,w,h,t,cx,cy){
    for(var f=0;f<12;f++){var z=((f+t*.35)%12)/11.99,fade=Math.min(1,z*5)*Math.min(1,(1-z)*7),s=.32+.46*z,x=w*(.84-.4*z),y=h*(.3+.24*z),W=w*s*.5,HH=Math.min(W*.5625,h*.36*(s/.78)),id=Math.round(f+12*Math.floor((f+t*.35)/12)),bad=id%3===0,i,l;
      g.globalAlpha=fade*(.4+.6*z);g.strokeStyle=T;g.lineWidth=1.3;g.strokeRect(x-W,y-HH,2*W,2*HH);
      g.globalAlpha=fade*(.2+.42*z);g.lineWidth=1;g.beginPath();
      for(l=0;l<16;l++){var v=-1+2*(l+.5)/16;for(i=0;i<=34;i++){var q=-1+i/17,e=Math.exp(-(q*q*2.4+v*v*1.8)*1.6),d=.16*e*Math.sin(5*q+3.2*v+t*.9)+.06*e*Math.sin(13*q-6*v+t*1.3);if(i)g.lineTo(x+q*W,y+(v+d)*HH);else g.moveTo(x+q*W,y+(v+d)*HH);}}g.stroke();
      if(bad&&z>.3){g.globalAlpha=fade*Math.min(1,(z-.3)*3);g.strokeStyle=A;g.lineWidth=1.3;g.beginPath();for(l=0;l<9;l++){v=-.5+l*.08;for(i=0;i<=22;i++){q=.08+i*.022;d=.05*Math.sin(40*q+9*l+t*7);if(i)g.lineTo(x+q*W,y+(v+d)*HH);else g.moveTo(x+q*W,y+(v+d)*HH);}}g.stroke();g.strokeRect(x+.04*W,y-.6*HH,.56*W,.84*HH);}
    }
  }};};

  // Programmable Authority: the sensor drifts away from the truth, and control passes to a backup
  S.handoff=function(){return {still:8,draw:function(g,w,h,t){
    var u=t%11,head=Math.min(1,u/7),al=1-ease((u-10)/1),x0=w*.07,x1=w*.91,sw=.56,cy=h*.47,am=h*.032,i,x,X;
    function tru(q){return cy+am*(Math.sin(q*31)+.5*Math.sin(q*17+1));}
    function say(q){var d=Math.max(0,q-.2);return tru(q)-h*.34*Math.pow(d/.8,1.25)+am*.5*Math.sin(q*83);}
    g.globalAlpha=.09;g.fillStyle=T;g.fillRect(x0,cy-h*.1,x1-x0,h*.2);g.globalAlpha=.35;g.strokeStyle=T;g.lineWidth=1;g.setLineDash([3,6]);g.beginPath();g.moveTo(x0,cy-h*.1);g.lineTo(x1,cy-h*.1);g.moveTo(x0,cy+h*.1);g.lineTo(x1,cy+h*.1);g.stroke();g.setLineDash([]);
    g.strokeStyle=A;g.lineWidth=1;g.globalAlpha=.3*al;g.beginPath();for(i=0;i<=90;i++){x=i/90;if(x>head)break;X=x0+(x1-x0)*x;g.moveTo(X,tru(x));g.lineTo(X,say(x));}g.stroke();
    [[say,A],[tru,'#8fe6e1']].forEach(function(f){g.strokeStyle=f[1];g.lineWidth=2.2;g.lineJoin='round';g.globalAlpha=al;g.beginPath();for(i=0;i<=300;i++){x=i/300;if(x>head)break;X=x0+(x1-x0)*x;if(i)g.lineTo(X,f[0](x));else g.moveTo(X,f[0](x));}g.stroke();});
    X=x0+(x1-x0)*head;glow(g,X,say(head),22,.55*al);dot(g,X,say(head),4,'#ffd9b0',al);dot(g,X,tru(head),4,'#eafffd',al);
    var by=h*.79,s=x0+(x1-x0)*sw;g.globalAlpha=.18;g.fillStyle=L;g.fillRect(x0,by,x1-x0,4);g.globalAlpha=al;g.fillStyle=A;g.fillRect(x0,by,Math.min(X,s)-x0,4);if(X>s){g.fillStyle=T;g.fillRect(s,by,X-s,4);var r=Math.min(1,(head-sw)/.1);g.strokeStyle=L;g.lineWidth=1.4;g.globalAlpha=al*(1-r*.35);g.beginPath();g.moveTo(s,by-4);g.lineTo(s,h*.22);g.stroke();if(r<1){g.globalAlpha=al*(1-r);g.beginPath();g.arc(s,by+2,4+r*26,0,7);g.stroke();}}
  }};};

  // Closing band: traffic around a planet, one object leaving its track
  S.orbit=function(){
    var r=rng(21),s=[],i;for(i=0;i<320;i++){var k=r();s.push([k<.5?1.14+.03*r():k<.85?1.22+.06*r():1.9+.2*r(),k<.4?53:k<.6?72:k<.85?97:55,Math.floor(r()*24)/24*TAU,r()*TAU,.1+.3*r()*r(),.35+.65*r()]);}
    return {still:6,draw:function(g,w,h,t,cx,cy){
      var K=Math.min(w,h)*.36,d=g.createRadialGradient(cx,cy,K*.8,cx,cy,K*1.5);d.addColorStop(0,'rgba(88,198,194,0)');d.addColorStop(.28,'rgba(88,198,194,.42)');d.addColorStop(.42,'rgba(88,198,194,.14)');d.addColorStop(1,'rgba(88,198,194,0)');g.globalAlpha=1;g.fillStyle=d;g.fillRect(0,0,w,h);
      d=g.createRadialGradient(cx+K*.28,cy+K*.2,K*.2,cx,cy,K);d.addColorStop(0,N);d.addColorStop(.8,'#06171a');d.addColorStop(1,'#0e363a');g.fillStyle=d;g.beginPath();g.arc(cx,cy,K,0,7);g.fill();
      s.forEach(function(o){var inc=o[1]/57.3,th=o[3]+t*.28/Math.pow(o[0],1.5),pr=null;for(var j=0;j<=5;j++){var a=th-o[4]*(1-j/5),x=Math.cos(a),z=Math.sin(a),p=rot(rot([x,z*Math.sin(inc),z*Math.cos(inc)],0,o[2]),.42,.5),q=[cx+K*o[0]*p[0],cy-K*o[0]*p[1],p[2]],v=q[2]>0||Math.hypot(q[0]-cx,q[1]-cy)>K;if(pr&&v){g.globalAlpha=o[5]*(j/5)*(q[2]>0?.85:.35);g.strokeStyle=o[5]>.8?L:T;g.lineWidth=1.1;g.beginPath();g.moveTo(pr[0],pr[1]);g.lineTo(q[0],q[1]);g.stroke();}pr=v?q:null;}});
      var u=(t%11)/9,e=null;g.strokeStyle=A;g.lineWidth=2;for(i=0;i<=80;i++){var f=ease(Math.min(1,u))*i/80,a=(-8-205*f)/57.3,y=f>.6?(f-.6)/.4:0,R=1.34+1.05*y*y,x=R*Math.cos(a),yy=.4*R*Math.sin(a)+.62*y*y,p=[cx+K*(x*.94-yy*.34),cy-K*(-x*.19+yy*.94)];if(e){g.globalAlpha=(i/80)*(1-ease((u-1.05)/.16));g.beginPath();g.moveTo(e[0],e[1]);g.lineTo(p[0],p[1]);g.stroke();}e=p;}if(u<1.15){glow(g,e[0],e[1],24,.6);dot(g,e[0],e[1],3.8,'#ffd9b0',1);}
    }};
  };

  function start(cv){
    var g=cv.getContext('2d'),box=cv.parentElement,sc=S[cv.dataset.art]&&S[cv.dataset.art](),w=0,h=0,k=1,raf=0,t0=null,base=0,now=0,last=0,still=matchMedia('(prefers-reduced-motion: reduce)').matches;if(!sc)return;
    function draw(t){if(!w)return;g.setTransform(k,0,0,k,0,0);g.globalCompositeOperation='source-over';g.globalAlpha=1;g.fillStyle=N;g.fillRect(0,0,w,h);var wide=w>700;sc.draw(g,w,h,t,w*(wide?+(cv.dataset.x||.5):.5),h*(wide?+(cv.dataset.y||.5):+(cv.dataset.ym||cv.dataset.y||.5)));g.globalAlpha=1;}
    function size(){w=box.clientWidth;h=box.clientHeight;if(!w||!h)return;k=Math.min(1.75,devicePixelRatio||1);cv.width=w*k;cv.height=h*k;draw(now);}
    function step(s){if(t0===null)t0=s;raf=requestAnimationFrame(step);if(s-last<30)return;last=s;now=base+(s-t0)/1000;draw(now);}
    function stop(){cancelAnimationFrame(raf);raf=0;base=now;t0=null;}
    if(still)now=sc.still;size();box.classList.add('on');
    if('ResizeObserver' in window)new ResizeObserver(size).observe(box);else addEventListener('resize',size);
    cv.still=function(t){stop();now=t;draw(t);};cv.mid=sc.still;
    if(still||!('IntersectionObserver' in window))return;
    new IntersectionObserver(function(e){if(e[e.length-1].isIntersecting){if(!raf)raf=requestAnimationFrame(step);}else stop();},{threshold:.05}).observe(box);
  }
  [].forEach.call(document.querySelectorAll('canvas.move'),start);
})();
