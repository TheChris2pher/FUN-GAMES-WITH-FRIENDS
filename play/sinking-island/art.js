'use strict';
const $=id=>document.getElementById(id),pi=Math.PI,tau=pi*2,sin=Math.sin,cos=Math.cos,ctx=c=>c.getContext("2d"),ns='#072f55';
let c,W,H,dpr,seed=392;
const rand=()=>((seed=seed*16807%2147483647)/2147483647),pick=a=>a[Math.floor(rand()*a.length)];
function fill(f,s,w){if(f){c.fillStyle=f;c.fill()}if(s){c.strokeStyle=s;c.lineWidth=w;c.stroke()}}
function el(x,y,a,b,f,s,w=1,r=0){c.beginPath();c.ellipse(x,y,a,b,r,0,tau);fill(f,s,w)}
function box(x,y,a,b,r,f,s,w=1){c.beginPath();c.roundRect(x,y,a,b,r);fill(f,s,w)}
function path(p,f,s,w=1){c.beginPath();for(let i=0;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);if(f)c.closePath();fill(f,s,w)}
function svg(p,f,s,w=1){let a=new Path2D(p);if(f){c.fillStyle=f;c.fill(a)}if(s){c.lineWidth=w;c.strokeStyle=s;c.stroke(a)}}
function at(x,y,k=1,a=0,h=k){c.save();c.translate(x,y);c.rotate(a);c.scale(k,h);c.lineJoin=c.lineCap='round'}
function pop(){c.restore()}
function grad(y,h,...colors){let g=c.createLinearGradient(0,y,0,h);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
function radial(x,y,r,...colors){let g=c.createRadialGradient(x,y,0,x,y,r);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g}
function star(x,y,r,col='#ffffed'){at(x,y,r);svg('M0 -1 Q.08 -.08 .8 0 Q.08 .08 0 1 Q-.08 .08 -.8 0 Q-.08 -.08 0 -1',col);pop()}
function make(w,h,draw,k=1){let a=document.createElement('canvas'),prev=c;a.width=w*k;a.height=h*k;c=ctx(a);at(0,0,k);draw();pop();c=prev;return a}
function hex(r,f,s,w=1){c.beginPath();for(let i=0;i<6;i++){let a=pi*i/3-pi/2;c.lineTo(cos(a)*r,sin(a)*r)}c.closePath();fill(f,s,w)}
function palm(x,y,k,a){
 at(x,y,k,a);svg('M-10 0 Q14 -43 -2 -95 L9 -95 Q28 -52 10 0Z','#7f4327','#67301e',3)
 for(let i=0;i<7;i++){at(3+sin(i*.48)*9,-6-i*12,1,i*.055);box(-10,-8,19-i,12,3,grad(-8,4,'#ffce73','#c87632','#a65321'));pop()}
 at(4,-95);for(let i=0;i<7;i++){at(0,0,1.04+sin(i)*.2,i*tau/7+.12,1)
 svg('M0 0 Q21 -39 57 -28 L51 -22 L63 -26 Q81 -18 83 6 Q61 -4 49 -2 L40 -13 L42 -1 Q20 -5 0 0Z',grad(-32,5,'#c0eb3c','#54ce25','#008d47'),'#056a40',2)
 svg('M0 0 Q47 -34 83 6 Q63 -6 49 -2 L40 -13 L42 -1 Q20 -5 0 0','#006f4777');svg('M7 -5 Q31 -24 61 -12',null,'#dbff6166',2);pop()}
 for(let i of [-1,1])el(i*8,7,9,10,radial(i*8-4,2,14,'#ec9745','#914125','#5d2a25'));pop();pop()
}
function drawLogo(){
 c=ctx($('logo'));c.clearRect(0,0,630,350);c.lineJoin=c.lineCap='round'
 at(315,8);palm(220,194,1.04,.24)
 function words(stroke,col,dy=0){
 for(let [word,y,w,h] of [['SINKING',125,531,129],['ISLAND',276,551,152]]){
 c.font='1000 '+h+'px "Arial Black",Arial,sans-serif';c.textAlign='center';let mul=w/c.measureText(word).width
 at(0,y+dy,mul,0,1.18);let f=col||(y==125?grad(-95,0,'white','#ffffff','#d2f6ff'):grad(-110,0,'#fff571','#ffda20','#ffae09'))
 let x=-c.measureText(word).width/2
 for(let l of word){let b=c.measureText(l).width;at(x+b/2,Math.pow((x+b/2)*mul/265,2)*15,1,(x+b/2)*mul/2400);c.strokeStyle=f;c.lineWidth=stroke;c.strokeText(l,0,0);c.fillStyle=f;c.fillText(l,0,0);pop();x+=b}pop()
 }}
 words(36,'#042650',16);words(32,'#052a53',6);words(25,'#082c54');words(7,'#1980b2',7);words(6,null)
 star(-287,116,17);star(285,262,20);pop()
}
const palettes=[
 ['#ffb04b','#fa6032','#cf3023','#81222a'],['#53eaff','#219bfd','#1752ce','#152b75'],['#fff36c','#ffce20','#f58914','#ad4f1a'],['#e9b9ff','#b47bff','#8543e2','#482484'],
 ['#aaff83','#51dc76','#0c9e74','#016151'],['#ffb3d6','#ff64a8','#e5307c','#912352'],['#bdf8ff','#59dcdc','#0788a6','#0b4c76'],['#ffd0a2','#ce8459','#994930','#562d32']];
function animal(id,t=0,blink=false){
 let [top,mid,bot,dark]=palettes[id],fox=id==0,cat=id==3||id==6,rabbit=id==5,bird=id==1||id==2;
 let fur=radial(-12,-19,58,top,mid,bot),cream=grad(0,26,'#fffdf4','#ffeed2')
 for(let s of [-1,1]){
 at(0,0,s,0,1)
 el(16,31,11,6,bird?'#ff9e15':bot,dark,1.9,-.12)
 el(30,13,9,13,bot,dark,1.8,-.42+t*.2)
 if(fox||cat){svg('M10 -23 Q29 -46 33 -38 Q39 -29 31 -5Z',mid,dark,2.8);svg('M16 -23 Q28 -36 30 -33 Q32 -26 29 -14Z',fox?'#742638':'#fa83b6')}
 if(rabbit)el(18,-28,10,21,mid,dark,2,.23)
 if(id===7||id===4){el(22,-24,12,12,mid,dark,2);el(22,-24,7,7,id===4?'#fbffe6':'#fbb088')}
 pop()}
 if(bird)svg('M-8 -26 Q-20 -43 -6 -36 L0 -33 Q9 -46 9 -35 L5 -25Z',mid,dark,2)
 box(-27,-6,54,40,18,fur,dark,2);el(0,19,17,13,cream)
 box(-34,-29,68,53,24,fur,dark,2.3)
 if(id===1)svg('M0 -8 C-16 -34 -37 -3 -28 11 C-20 27 19 27 28 11 C37 -3 16 -34 0 -8',cream)
 if(fox)svg('M0 6 Q-10 -3 -31 -2 L-37 1 L-30 7 L-35 8 Q-28 22 0 23 Q28 22 35 8 L30 7 L37 1 L31 -2 Q10 -3 0 6',cream)
 if(cat||id===7||rabbit)el(0,11,14,9,cream)
 for(let s of [-1,1]){
 at(0,0,s,0,1);if(cat)for(let i=0;i<2;i++)path([25,6+i*5,36,4+i*9],null,dark,1.9)
 el(22,7,5.5,3.3,bird?'#ff9872':'#fe8c88')
 if(blink)svg('M9 0 Q14 4 19 0',null,'#291d31',3)
 else{el(14,-1,4.5,6.2,'#241c32');el(12.9,-3.5,1.55,1.85,'#fff')}
 pop()}
 if(bird){el(0,7,8,5,'#ff9612','#d96317',1.4);path([-6,7,0,8,6,7],null,'#d35117',1.4)}
 else if(id===4)svg('M-8 7 Q0 18 8 7',null,dark,2)
 else{svg('M-8 10 Q-5 15 0 10 Q5 15 8 10 M0 7 V10',null,'#3d2031',1.8);svg('M-4 6 Q-5 3 0 3 Q5 3 4 6 Q0 12 -4 6','#301a29')}
 el(-10,-23,8,2.6,'#ffffff4d',null,1,-.2)
}
const avatars=palettes.map((_,i)=>[0,1].map(j=>make(100,100,()=>{at(50,53);animal(i,0,j);pop()},2)))
function face(a,id){a.style.setProperty('--c',palettes[id][0]);let b=ctx(a);b.clearRect(0,0,a.width,a.height);b.drawImage(avatars[id][0],-a.width*.14,-a.height*.04,a.width*1.28,a.height*1.28)}
function cliff(){
 at(0,13);hex(48,'#935025','#753b24',3);pop()
 for(let i=0;i<3;i++){let p=i*pi/3,a=p+pi/6,b=a+pi/3
 path([48*cos(a),48*sin(a),48*cos(a),48*sin(a)+13,48*cos(b),48*sin(b)+13,48*cos(b),48*sin(b)],['#b66732','#eba251','#935327'][i])}
 for(let i=0;i<16;i++){let x=rand()*78-39,y=49-Math.abs(x)*.57+rand()*10;box(x-1,y-2,rand()*5+1,rand()*4+1,1,pick(['#f9bf64','#ae5c2e','#d88739']))}
 at(0,6);hex(48,'#348934','#367c25',2);pop()
}
function grass(n){
 cliff()
 let cols=[['#c7f361','#8dda3c'],['#bceb54','#77cf3f'],['#c9ef62','#97df43'],['#b9eb4e','#79d637']][n%4]
 hex(46.5,grad(-42,46,...cols),'#dfff86',3)
 for(let j=0;j<17;j++){let x=rand()*70-35,y=(rand()-.5)*(75-Math.abs(x)*.97);el(x,y,rand()*3.8+.9,rand()*2+.8,pick(['#edff955c','#65b8415c','#529f281c']))}
 for(let i=0;i<2;i++){
 let x=(i?1:-1)*(rand()*18+11),y=(rand()-.5)*41
 at(x,y,.45+rand()*.5)
 path([-7,1,-10,-6,-3,-2,0,-10,3,-2,9,-6,6,1],'#57ad32');path([-6,0,0,-5,4,0],'#78ce29');pop()}
 if(n%4==2)for(let [x,y] of [[-19,15],[-9,21]]){for(let i=0;i<5;i++)el(x+cos(i*1.257)*3,y+sin(i*1.257)*3,2.5,2.5,'#ffffe6');el(x,y,2,2,'#ffa518')}
 if(n%6===3){for(let i=0;i<3;i++)el(19+i*5,-5+sin(i*4)*6,4.5,3.3,grad(-10,0,'#fff7a6','#a2b36b'))}
}
const tiles=Array.from({length:20},(_,i)=>make(112,128,()=>{at(56,54);grass(i);pop()},2))
function treasure(){
 el(0,2,28,9,'#24482755')
 at(0,-17,1,-.07);box(-23,-16,46,34,6,'#b94218','#733417',3)
 box(-23,-18,46,18,6,grad(-18,0,'#ffb523','#ff6920','#dd3915'),'#803216',2)
 box(-23,-1,46,5,1,'#ffbd18','#723412',1.5)
 for(let x of [-18,13])box(x,-17,6,33,1,grad(-17,16,'#fff580','#ffa400','#ffeb56'),'#a7460c',1)
 box(-6,-4,12,12,3,'#ffeb4f','#8c420f',2);el(0,1,2,2.7,'#592423')
 path([-10,-14,7,-14],null,'#ffe57b',2);pop()
}
const chest=make(80,64,()=>{at(40,48);treasure();pop()},3)
function rock(x,y,s){
 at(x,y,s)
 el(0,4,48,25,'#0078a672','#affef9',3);path([-38,8,-29,-16,-4,-33,19,-26,35,-4,33,9,8,19,-18,18],'#426284','#244966',2)
 path([-38,8,-29,-16,-4,-33,19,-26,2,0,-27,13],'#88abc0')
 path([-29,-16,-4,-33,19,-26,-5,-10],'#c1d9cf')
 path([19,-26,2,0,8,19,33,9,35,-4],'#35456e');pop()
}
function islet(x,y,k){
 at(x,y,k);el(0,16,134,61,'#4cffe458','#b6fced99',2);el(0,11,113,51,'#70ffff','#fff',4)
 el(0,5,105,46,'#de883c');el(-2,0,103,46,grad(-28,41,'#ffd66b','#ffefad','#ffc24d'))
 for(let i=0;i<36;i++)el(rand()*156-78,rand()*42-13,rand()*4+1,rand()*2+.5,'#d5843555')
 rock(-65,-8,.76);rock(68,6,.65);palm(-20,2,.98,-.21);palm(14,-1,.67,.42)
 for(let i=0;i<8;i++){let x=rand()*75-38;el(x,9+rand()*7,14,10,radial(x-5,6,18,'#b9ee32','#33bd32','#047944'))}
 rock(-40,24,.4);rock(42,19,.29);pop()
}
function ocean(){
 c=ctx($('sea'));seed=138;let s=Math.min(W/1250,H/814),m=Math.min(W,H)
 let g=c.createRadialGradient(W*.48,H*.46,m*.16,W*.49,H*.49,Math.max(W*.63,H*.73))
 ;['#2ce4d6','#13cfd9','#079ed8','#037aca','#005bab'].forEach((v,i)=>g.addColorStop(i*.25,v));c.fillStyle=g;c.fillRect(0,0,W,H)
 for(let i=0;i<500;i++){let x=rand()*W,y=rand()*H;el(x,y,rand()*130,rand()*22,pick(['#94fff90f','#0875dc0e','#0369ad0a']),null,0,-.09)}
 let sz=Math.max(35,86*s);const point=(i,j)=>[(i+.38*sin(j*78+i*35))*sz,(j+.35*cos(i*6.72-j*57))*sz*.49]
 for(let j=-2;j<H/sz*2.1+2;j++)for(let i=-1;i<W/sz+1;i++){
 let a=point(i,j),b=point(i+1,j),d=point(i,j+1)
 for(let p of [b,d]){c.beginPath();c.moveTo(...a);c.quadraticCurveTo((a[0]+p[0])*.5+sin(i+j)*12,(a[1]+p[1])*.5+cos(i*j)*8,...p);fill(null,pick(['#96fff516','#baffff0c','#b3fff21a','#a4ffef06']),rand()*4+.4)}
 }
 for(let i=0;i<W*H/3300;i++){let x=rand()*W,y=rand()*H,r=rand()*13+4;at(x,y,rand()*.65+.5);svg('M-14 0 Q-7 6 0 0 Q7 6 14 0',null,pick(['#9cfafa60','#74f1ff55','#dcffff55']),2.1);pop()}
 let portrait=W/H<.88
 if(!portrait){islet(W*.905,H*.315,s*.8);islet(W*.047,H*.83,s*.53);rock(W*.785,H*.849,s*.76);rock(W*.814,H*.866,s*.35);rock(W*.214,H*.204,s*.62);rock(W*.193,H*.228,s*.32)}
 else{islet(W*.88,H*.28,W/780);rock(W*.09,H*.75,.49)}
 for(let i=0;i<7;i++){let x=rand()*W,y=rand()*H;for(let j=0;j<4;j++){at(x+rand()*80,y+rand()*48,.45+rand()*.48,-.3);el(0,0,11,4,'#03578855');path([-9,0,-17,-5,-17,5],'#03578855');pop()}}
 for(let i=0;i<65;i++){let x=rand()*W,y=rand()*H;el(x,y,rand()*3+.8,rand()*2+.5,'#a3f7ff77')}
}
function foliage(x,y,k,d){
 at(x,y,k*d,0,k)
 for(let i=0;i<6;i++){
 at(0,0,.71+.36*cos(i*29),-1.23+i*.29,.9)
 svg('M-30 3 Q38 -76 109 -53 L97 -40 L119 -48 Q140 -41 151 -24 L130 -20 L160 -17 Q178 -3 191 26 Q155 13 130 20 L108 4 L117 25 Q62 47 -30 3',grad(-56,30,'#a6ed3a','#19b548','#00604c'),'#02644b',3)
 svg('M-30 3 Q100 -45 191 26 Q155 13 130 20 L108 4 L117 25 Q62 47 -30 3','#005d5777');svg('M0 1 Q90 -33 163 11',null,'#c9ff5388',3);pop()
 }pop()
}
function sky(t){
 c=ctx($('sky'));c.clearRect(0,0,W,H);let k=Math.min(W/1280,H/800)
 for(let i=0;i<48;i++){let x=W*(sin(432*i)*.5+.5),y=H*(cos(843*i)*.5+.5);star(x,y,Math.pow(Math.max(0,sin(i*33+t*.002)),5)*(i%6+3),'#eaffffdc')}
 let x=W*(.865+.054*sin(t*.00039)),y=H*.626+cos(t*.00058)*16
 at(x,y,k*(cos(t*.00039)>0?-1:1),0,k)
 el(0,7,61,10,'#046d9e5c');svg('M-33 1 Q-19 -29 -37 -45 Q-3 -42 22 0Z',grad(-42,0,'#457398','#173962'));svg('M-33 1 Q-19 -29 -37 -45 Q-11 -31 -20 1Z','#699abe')
 for(let i=0;i<4;i++)el(9-i*19,sin(t*.005+i)*2,10+i*4,2.7,'#cefefe');pop()
 foliage(-9,H+16,k*1.28,1);foliage(W+12,H+24,k*1.48,-1)
}
