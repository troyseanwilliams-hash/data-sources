
(function(){
var $=function(i){return document.getElementById(i)};
var num=function(i){var e=$(i);if(!e)return 0;var v=parseFloat(e.value);return isFinite(v)?v:0};
var money=function(n){return (n<0?'-':'')+'$'+Math.round(Math.abs(n)).toLocaleString('en-US')};
var css=function(v){return getComputedStyle(document.documentElement).getPropertyValue(v).trim()};
function show(rows,note,err){
  var o=$('out');if(err){o.innerHTML='<p class="err">'+err+'</p>';clearChart();return}
  var h='<dl>';rows.forEach(function(r){h+='<div class="kv'+(r[2]?' big':'')+'"><dt>'+r[0]+'</dt><dd>'+r[1]+'</dd></div>'});
  o.innerHTML=h+'</dl>'+(note?'<p class="note">'+note+'</p>':'');
}
function clearChart(){var c=$('chart');if(c){c.getContext('2d').clearRect(0,0,c.width,c.height)}var l=$('legend');if(l)l.innerHTML=''}
function chart(xs,series,xlabel){
  var c=$('chart');if(!c)return;var dpr=window.devicePixelRatio||1,w=c.clientWidth,h=c.clientHeight;c.width=w*dpr;c.height=h*dpr;
  var g=c.getContext('2d');g.scale(dpr,dpr);g.clearRect(0,0,w,h);
  var L=62,R=10,T=10,B=28,max=0;series.forEach(function(s){s.data.forEach(function(v){if(v>max)max=v})});if(max<=0)max=1;
  var line=css('--line'),mut=css('--muted');g.font='12px system-ui,sans-serif';g.fillStyle=mut;g.strokeStyle=line;g.lineWidth=1;
  for(var i=0;i<=4;i++){var y=T+(h-T-B)*i/4;g.beginPath();g.moveTo(L,y);g.lineTo(w-R,y);g.stroke();var val=max*(1-i/4);
    g.textAlign='right';g.fillText(val>=1e6?'$'+(val/1e6).toFixed(1)+'M':'$'+Math.round(val/1000)+'k',L-6,y+4)}
  var n=xs.length,X=function(i){return L+(w-L-R)*(n>1?i/(n-1):0)},Y=function(v){return T+(h-T-B)*(1-v/max)};
  g.textAlign='center';var step=Math.max(1,Math.ceil(n/6));for(var j=0;j<n;j+=step)g.fillText(xs[j],X(j),h-8);
  series.forEach(function(s){g.strokeStyle=css(s.color);g.lineWidth=2.5;g.beginPath();s.data.forEach(function(v,i){i?g.lineTo(X(i),Y(v)):g.moveTo(X(i),Y(v))});g.stroke()});
  $('legend').innerHTML=series.map(function(s){return '<span><i style="background:'+css(s.color)+'"></i>'+s.name+'</span>'}).join('');
  c.setAttribute('aria-label','Line chart of '+series.map(function(s){return s.name}).join(' and ')+' by '+xlabel+'. Values are in the results list.');
}
var calc={
retire:function(){
  var age=num('age'),ra=num('retAge');if(ra<=age)return show(0,0,'Retirement age must be greater than your current age.');
  var b=num('bal'),c=num('contrib'),r=num('ret')/1200,inc=num('inc')/100,inf=num('inf')/100,yrs=Math.round(ra-age),start=b,paid=0,xs=[],nom=[],real=[];
  for(var y=0;y<=yrs;y++){xs.push(age+y);nom.push(b);real.push(b/Math.pow(1+inf,y));if(y<yrs){for(var m=0;m<12;m++){b=b*(1+r)+c;paid+=c}c*=1+inc}}
  show([['Balance at retirement (future dollars)',money(b),1],['Same balance in today\'s dollars',money(b/Math.pow(1+inf,yrs))],['Starting savings',money(start)],['Total you add',money(paid)],['Growth from returns',money(b-start-paid)]],'Illustration only. Before taxes and fees; assumes the same return every year.');
  chart(xs,[{name:'Future dollars',data:nom,color:'--accent'},{name:'Today\'s dollars',data:real,color:'--c2'}],'age');
},
withdraw:function(){
  var b=num('bal'),sp=num('spend'),ret=num('ret')/100,inf=num('inf')/100,a0=num('startAge');
  if(b<=0)return show(0,0,'Enter your savings.');if(sp<=0)return show(0,0,'Enter your yearly spending.');
  var xs=[a0],bal=[b],lasted=null,y;
  for(y=1;y<=60;y++){var w=sp*Math.pow(1+inf,y-1);if(b<w){lasted=y-1+b/w;b=0;xs.push(a0+y);bal.push(0);break}b=(b-w)*(1+ret);xs.push(a0+y);bal.push(b)}
  var res=lasted===null?'Still funded after 60 years':lasted.toFixed(1)+' years (to about age '+Math.round(a0+lasted)+')';
  show([['How long the money lasts',res,1],['First-year withdrawal rate',(sp/num('bal')*100).toFixed(1)+'%'],['First-year withdrawal',money(sp)],['Spending in year 10 (after inflation)',money(sp*Math.pow(1+inf,9))]],'Same return every year; real markets vary, and early losses hurt most. Excludes taxes and other income.');
  chart(xs,[{name:'Remaining balance',data:bal,color:'--accent'}],'age');
},
compound:function(){
  var init=num('init'),mo=num('monthly'),rate=num('rate')/100,yrs=Math.round(num('years')),f=parseFloat($('freq').value)||12;
  if(yrs<=0)return show(0,0,'Enter at least 1 year.');
  var rm=Math.pow(1+rate/f,f/12)-1,b=init,paid=init,xs=[0],tot=[b],cont=[paid];
  for(var y=1;y<=yrs;y++){for(var m=0;m<12;m++){b=b*(1+rm)+mo;paid+=mo}xs.push(y);tot.push(b);cont.push(paid)}
  show([['Final balance',money(b),1],['Total you put in',money(paid)],['Interest earned',money(b-paid)]],'Constant rate; before taxes, fees and inflation.');
  chart(xs,[{name:'Balance',data:tot,color:'--accent'},{name:'What you put in',data:cont,color:'--c2'}],'year');
},
match:function(){
  var sal=num('salary'),pct=num('empPct')/100,mr=num('matchRate')/100,cap=num('matchCap')/100,lim=num('limit'),sg=num('sg')/100,ret=num('ret')/100,yrs=Math.round(num('years'));
  if(sal<=0)return show(0,0,'Enter your salary.');
  var emp=sal*pct;if(lim>0&&emp>lim)emp=lim;var base=Math.min(emp,sal*cap),match=base*mr,maxMatch=sal*cap*mr,gap=Math.max(0,maxMatch-match),needed=sal*cap;
  var b=0,s=sal,xs=[0],bal=[0],paid=0;
  for(var y=1;y<=yrs;y++){var e=s*pct;if(lim>0&&e>lim)e=lim;var m=Math.min(e,s*cap)*mr;b=b*(1+ret)+e+m;paid+=e+m;s*=1+sg;xs.push(y);bal.push(b)}
  show([['Employer match this year',money(match),1],['Your contribution this year',money(emp)],['Match you are not capturing',money(gap)],['Contribution that earns the full match',money(needed)+' ('+(cap*100).toFixed(1)+'% of salary)'],['Projected balance after '+yrs+' years',money(b)],['Of that, contributions (you + employer)',money(paid)]],'Assumes contributions at year end and a constant return. Check your plan\'s vesting rules.');
  chart(xs,[{name:'Projected balance',data:bal,color:'--accent'}],'year');
},
goal:function(){
  var g=num('goal'),cur=num('cur'),r=num('rate')/1200,yrs=num('years'),mo=num('monthly'),n=Math.round(yrs*12);
  if(g<=0)return show(0,0,'Enter a savings goal.');if(g<=cur)return show([['You are already there',money(cur),1]],'Your current savings meet the goal.');
  var need=null;if(n>0){var fv=cur*Math.pow(1+r,n),gap=g-fv;need=gap<=0?0:(r===0?gap/n:gap*r/(Math.pow(1+r,n)-1))}
  var b=cur,k=0,xs=[0],bal=[b];while(b<g&&k<1200&&(mo>0||r>0)){b=b*(1+r)+mo;k++;if(k%12===0||b>=g){xs.push(+(k/12).toFixed(1));bal.push(Math.min(b,g*1.0001))}}
  var reached=b>=g,t=reached?(k/12).toFixed(1)+' years ('+k+' months)':'More than 100 years at this pace';
  var rows=[];if(need!==null)rows.push(['Monthly amount needed by your deadline',money(need),1]);rows.push(['Time to reach the goal at '+money(mo)+'/month',t,need===null?1:0]);
  show(rows,'Constant rate; before taxes. Emergency fund helper below can set the goal.');
  if(reached)chart(xs,[{name:'Savings at your monthly pace',data:bal,color:'--accent'}],'year');else clearChart();
}};
var form=$('calc');if(!form)return;var key=form.getAttribute('data-calc');
function run(){calc[key]()}form.addEventListener('input',run);form.addEventListener('submit',function(e){e.preventDefault();run()});
window.addEventListener('resize',run);
var ef=$('useEf');if(ef)ef.addEventListener('click',function(){$('goal').value=Math.round(num('exp')*num('mo'));run()});
run();
})();
