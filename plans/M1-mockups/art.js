// Example tile art for the mockups, drawn by code (own work, 0BSD).
const C={o:'#3a2418',w:'#8a5630',W:'#5f3a20',e:'#8b8f96',E:'#5d626b',r:'#d6432b',a:'#f08a24',y:'#ffd84d',l:'#fff3b0',g:'#6fae52',G:'#4c8a3c',d:'#3b6f33',s:'#d8b67a',S:'#c19c60',b:'#3f86c6',B:'#2f6ba6',c:'#9fd0ee',R:'#a23b2c',p:'#e79ab0'};
const base=['................','................','................','................','................','................','................','................','................','................','................','..ww........ww..','..WwwwwwwwwwwW..','.eeWwwWWWWwwWee.','.eEEeeEEEEeeEEe.','..EE..EEEE..EE..'];
const fl=[['.......r........','......rr..r.....','......rar.r.....','.....raar.......','....rraaarr.....','....raayaar.....','...rraayyaarr...','...raayyyyaar...','...raaylyyaar...','....raylllar....','....rraylyarr...'],
['................','........r.......','....r..rr.......','.......raar.....','.....rraaar.....','....rraayarr....','....raayyaar....','...rraayyyaar...','...raayylyaar...','...rraylllar....','....rraylyar....'],
['.....r..........','.....r..r.......','.......rr.......','......raar......','....r.raaarr....','....rraayaar....','...rraayyyar....','...raayyyaarr...','...raaylyyaar...','....raylllarr...','.....raylyar....'],
['................','......r.........','......rr..r.....','.....raar.......','.....raaarr.....','....raayaar.....','...rraayyaar....','...raayyyyarr...','....raaylyaar...','....rrylllaar...','....rraylyar....']];
const rnd=s=>()=>(s=s*16807%2147483647)/2147483647;
function mk(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'));return c}
const dots=(x,bg,cs,n,s)=>{const r=rnd(s);x.fillStyle=bg;x.fillRect(0,0,16,16);for(let i=0;i<n;i++){x.fillStyle=cs[r()*cs.length|0];x.fillRect(r()*16|0,r()*16|0,1,r()>.5?2:1)}};
const str=(x,rows)=>rows.forEach((l,j)=>[...l].forEach((k,i)=>{if(C[k]){x.fillStyle=C[k];x.fillRect(i,j,1,1)}}));
const fire=fl.map(f=>mk(16,16,x=>str(x,base.map((b,j)=>[...b].map((k,i)=>f[j]&&f[j][i]!='.'?f[j][i]:k).join('')))));
const grass=s=>mk(16,16,x=>dots(x,C.g,[C.G,'#83bf63'],16,s));
const path=mk(16,16,x=>dots(x,C.s,[C.S,'#e5c78f'],14,5));
const edge=d=>mk(16,16,x=>{x.drawImage(path,0,0);const g=grass(9);for(let i=0;i<16;i++){const n=4+(i*7%3);d=='n'?x.drawImage(g,i,0,1,n,i,0,1,n):d=='s'?x.drawImage(g,i,0,1,n,i,16-n,1,n):d=='w'?x.drawImage(g,0,i,n,1,0,i,n,1):x.drawImage(g,0,i,n,1,16-n,i,n,1)}});
const water=k=>mk(16,16,x=>{x.fillStyle=C.b;x.fillRect(0,0,16,16);[[1,2,5],[9,5,4],[3,9,4],[11,12,4],[6,14,3]].forEach(([a,b,n],i)=>{x.fillStyle=i%2?C.B:C.c;for(let q=0;q<n;q++)x.fillRect((a+q+k*(i%2?-1:1)+16)%16,b,1,1)})});
const stone=mk(16,16,x=>{x.fillStyle=C.E;x.fillRect(0,0,16,16);[[0,0,7,4],[8,0,8,4],[0,5,4,4],[5,5,7,4],[13,5,3,4],[0,10,8,5],[9,10,7,5]].forEach(q=>{x.fillStyle=C.e;x.fillRect(...q);x.fillStyle='#a4a8ae';x.fillRect(q[0],q[1],q[2],1)})});
const planks=mk(16,16,x=>{x.fillStyle=C.w;x.fillRect(0,0,16,16);x.fillStyle=C.W;[3,7,11,15].forEach(j=>x.fillRect(0,j,16,1));[[4,0],[11,4],[6,8],[13,12]].forEach(q=>x.fillRect(q[0],q[1],1,3))});
const roof=mk(16,16,x=>{x.fillStyle=C.R;x.fillRect(0,0,16,16);x.fillStyle='#7c2a1f';for(let j=0;j<4;j++){x.fillRect(0,j*4+3,16,1);for(let i=0;i<4;i++)x.fillRect((i*4+j%2*2)%16,j*4,1,3)}});
const flow=mk(16,16,x=>{x.drawImage(grass(4),0,0);[[3,4,C.p],[10,3,C.y],[6,10,'#fff'],[12,11,C.p]].forEach(([a,b,c])=>{x.fillStyle=c;x.fillRect(a-1,b,3,1);x.fillRect(a,b-1,1,3);x.fillStyle=C.a;x.fillRect(a,b,1,1)})});
const tree=mk(48,64,x=>{const r=rnd(11);for(let j=36;j<62;j++)for(let i=0;i<48;i++){const w=j>56?6+(j-56):5;if(Math.abs(i-23.5)<w){x.fillStyle=i<21?C.w:i>26||i%4==0?C.W:'#744526';x.fillRect(i,j,1,1)}}
const cs=[[24,15,14],[12,24,11],[36,24,11],[24,30,14],[15,34,9],[33,34,9]];for(let j=0;j<46;j++)for(let i=0;i<48;i++){let b=9;cs.forEach(([a,c,q])=>{const d=Math.hypot(i-a,j-c)/q;if(d<=1)b=Math.min(b,(i-a)*.035+(j-c)*.05+d*.35)});if(b<9){const v=b+(r()-.5)*.45;x.fillStyle=v<-.12?'#83bf63':v<.35?C.g:v<.75?C.G:C.d;x.fillRect(i,j,1,1)}}});
const cut=(i,j)=>mk(16,16,x=>x.drawImage(tree,-i*16,-j*16));
const T=[grass(1),grass(2),grass(3),flow,path,edge('n'),edge('s'),edge('w'),edge('e'),water(0),water(2),water(4),water(6),stone,planks,roof,...fire];
const big=(c,k)=>{const o=mk(c.width*k,c.height*k,x=>{x.imageSmoothingEnabled=false;x.drawImage(c,0,0,c.width*k,c.height*k)});return o};

const HP={o:'#2b2233',s:'#f0c090',h:'#6b3f22',r:'#c8412f',b:'#3465a4',e:'#d9dbe6',l:'#fff',p:'#7a4fa0',P:'#5e3a80'};
const HERO=['....hhhhhh......','...hhhhhhhh.....','...hssssssh.....','...hsosshos.....','...sssssss......','....sssss.......','...rrrrrrr......','..rrrrrrrrr.....','..srrrrrrrs.....','..s.rrrrr.s.....','....bbbbb.......','....bb.bb.......','....bb.bb.......','....oo.oo.......'];
const ELDER=['....eeeeee......','...eeeeeeee.....','...essssse......','...sosssos......','...sssssss......','....lllll.......','...pplllpp......','..ppppppppp.....','..sppppppps.....','..s.ppppp.s.....','...ppppppp......','...pPpppPp......','...ppppppp......','....oo.oo.......'];
const fig=rows=>mk(13,14,x=>rows.forEach((l,j)=>[...l].forEach((k,i)=>{if(HP[k]){x.fillStyle=HP[k];x.fillRect(i,j,1,1)}})));
const hero=fig(HERO),elder=fig(ELDER);
const pine=(h,c)=>mk(17,h,x=>{x.fillStyle=c;for(let j=0;j<h-3;j++){const w=Math.min(8,((j%9)*.55+j*.16)|0);x.fillRect(8-w,j,w*2+1,1)}x.fillRect(7,h-3,3,3)});
/** Landscape in one of three moods; w and h in picture dots. */
function land(w,h,mood,seed,sun=.8){
  const M={tag:{sky:['#5fb4e8','#7cc6ee','#9cd7f2','#bfe6f4','#e2f3ee'],orb:'#fff6c8',far:'#8fb9d6',mid:'#6f9fb8',hill:'#5d9a6a',wood:'#3f7a55',ground:['#6fae52','#4c8a3c','#83bf63']},
  nacht:{sky:['#171a3c','#20244f','#2c2f66','#40397a','#5e4788'],orb:'#fdf3cf',far:'#3a3a72',mid:'#2d2f61',hill:'#243a55',wood:'#182a42',ground:['#2b5a4c','#20463f','#37705a']},
  abend:{sky:['#4a3a7c','#7c4a8c','#b95c86','#ea7f6e','#ffbf73'],orb:'#fff0b8',far:'#8d5788',mid:'#6a4278',hill:'#4b3767',wood:'#352a55',ground:['#4d6b4a','#38533f','#64834f']}}[mood];
  return mk(w,h,x=>{const r=rnd(seed),gy=(h*.72)|0,band=gy*.95/5;
  for(let j=0;j<gy;j++)for(let i=0;i<w;i++){const p=j/band,k=Math.min(4,p|0),f=p-k,d=[[.1,.6],[.85,.35]][j%2][i%2];x.fillStyle=M.sky[f>.6&&(f-.6)*2.5>d?Math.min(4,k+1):k];x.fillRect(i,j,1,1)}
  if(mood!='tag')for(let i=0;i<w*h/900;i++){x.fillStyle=r()>.7?'#fff':'#c9c6f2';x.fillRect(r()*w|0,r()*gy*.55|0,1,1)}
  const ox=w*sun|0,oy=h*.17|0,q=Math.max(7,h*.05)|0;x.fillStyle=M.orb;for(let j=-q;j<=q;j++)for(let i=-q;i<=q;i++)if(i*i+j*j<=q*q&&!(mood=='nacht'&&(i-q*.5)**2+(j+q*.3)**2<q*q*.75))x.fillRect(ox+i,oy+j,1,1);
  const cl=(a,b,s)=>{x.fillStyle=mood=='tag'?'#ffffff':mood=='abend'?'#f7a58a':'#4a4a8c';[[0,0,30],[5,-3,18],[9,-6,9],[-6,3,44]].forEach(([u,v,l])=>x.fillRect(a+u*s|0,b+v*s|0,l*s|0,3*s|0))};
  cl(w*.04,h*.24,h/260);cl(w*.62,h*.1,h/300);cl(w*.66,h*.3,h/260);
  const ridge=(y,a,s,c)=>{const o=r()*9;x.fillStyle=c;for(let i=0;i<w;i++){const v=y-Math.abs(Math.sin(i/s+o))*a-Math.sin(i/s*2.7+o)*a*.25;x.fillRect(i,v|0,1,h)}};
  ridge(gy*.86,h*.24,w*.13,M.far);ridge(gy*.93,h*.13,w*.09,M.mid);ridge(gy*.98,h*.06,w*.17,M.hill);
  for(let i=-6;i<w;i+=7+r()*6){const t=pine((h*.07+r()*h*.07)|0,M.wood);x.drawImage(t,i|0,gy-t.height+3)}
  x.fillStyle=M.ground[0];x.fillRect(0,gy,w,h);for(let i=0;i<w*h/60;i++){x.fillStyle=M.ground[1+(r()*2|0)];x.fillRect(r()*w|0,gy+r()*(h-gy)|0,1,r()>.5?2:1)}
  x.fillStyle=M.ground[2];for(let i=0;i<w;i++)if(r()>.35)x.fillRect(i,gy-1,1,1)})}
const tint=(c,col,a)=>mk(c.width,c.height,x=>{x.drawImage(c,0,0);x.globalCompositeOperation='source-atop';x.globalAlpha=a;x.fillStyle=col;x.fillRect(0,0,c.width,c.height)});
const glow=(x,a,b,q)=>{for(let k=3;k>0;k--){x.fillStyle=`rgba(255,190,90,${.13})`;const s=q*k/3;for(let j=-s;j<=s;j++){const u=Math.sqrt(s*s-j*j)|0;x.fillRect(a-u,b+j|0,u*2,1)}}};
// Icons on a 12 by 12 grid
const IC={
stift:['.........##.','........#++#','.......#+++#','......#o+##.','.....#ooo#..','....#ooo#...','...#ooo#....','..#ooo#.....','.#xoo#......','.#xx#.......','.###........','............'],
radierer:['............','......###...','.....#++##..','....#++++##.','...#++++++#.','..#ooo+++#..','.#ooooo+#...','.#oooooo#...','..#oooo#....','...####.....','.##########.','............'],
fuellen:['.....#......','....###.....','...#x#x#....','..#xx#xx#...','.#ooooooo#..','#oooooooo##.','.#ooooooo##.','..#ooooo#.+.','...#ooo#.++.','....###..++.','.........++.','............'],
linie:['..........##','.........##.','........##..','.......##...','......##....','.....##.....','....##......','...##.......','..##........','.##.........','##..........','............'],
rechteck:['............','###########.','#+++++++++#.','#+++++++++#.','#+++++++++#.','#+++++++++#.','#+++++++++#.','#+++++++++#.','#+++++++++#.','###########.','............','............'],
pipette:['........###.','.......#oo##','......##ooo#','.....#####o#','......####..','.....#x###..','....#xx#.#..','...#xx#.....','..#++#......','.#++#.......','.###........','............'],
auswahl:['##.##.##.##.','#.........#.','............','#.........#.','#.........#.','............','#.........#.','#.........#.','............','#.........#.','##.##.##.##.','............'],
spiegeln:['.....#......','..#..#..#...','.##..#..##..','##+..#..+##.','#++..#..++#.','##+..#..+##.','.##..#..##..','..#..#..#...','.....#......','.....#......','............','............'],
drehen:['....####.#..','..##....##..','.#.....###..','.#..........','#...........','#.........#.','#.........#.','.#.......#..','.#.......#..','..##...##...','....###.....','............'],
zurueck:['...#........','..##........','.########...','#########.#.','.########..#','..##.......#','...#.......#','..........#.','....######..','............','............','............'],
plus:['............','.....##.....','.....##.....','.....##.....','.....##.....','.##########.','.##########.','.....##.....','.....##.....','.....##.....','.....##.....','............']};
IC.vor=IC.zurueck.map(l=>[...l].reverse().join(''));
const icon=(n,ink,k=2)=>big(mk(12,12,x=>IC[n].forEach((l,j)=>[...l].forEach((c,i)=>{const f={'#':ink,'+':'#ffc64a',o:'#ef7a5a',x:'#e9edf7'}[c];if(f){x.fillStyle=f;x.fillRect(i,j,1,1)}}))),k);
