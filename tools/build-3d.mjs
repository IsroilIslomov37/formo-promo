// Запуск: node build-3d.mjs uz/h uz/m ... в папке, где есть raw/<команда>_<h|m>0,2,4,6.webp (1800x2400, с formo.uz/kits) и пустая k3/; результат из k3/*.js положить в kits/3d/. Нужен ffmpeg.
// Объёмная сетка формы: контур спереди + профиль глубины сбоку, рисунок с 4 согласованных ракурсов (0, 90, 180, 270)
import { execFileSync, spawnSync } from 'node:child_process'; import { writeFileSync, readFileSync, unlinkSync } from 'node:fs'; import { gzipSync } from 'node:zlib';
const W=450,H=600,CX=225, clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), sm=(a,b,v)=>{v=clamp((v-a)/(b-a),0,1);return v*v*(3-2*v);};
const ff=(args,input)=>{const r=spawnSync('ffmpeg',['-v','error',...args],{maxBuffer:4e8,input});if(r.status)throw Error(r.stderr+'');return r.stdout;};
function blur(a,w,h,s){ const r=Math.ceil(s*2.5),k=[];let t=0;for(let i=-r;i<=r;i++){k.push(Math.exp(-i*i/2/s/s));t+=k.at(-1);} const b=new Float32Array(w*h),c=new Float32Array(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=0;for(let i=-r;i<=r;i++)v+=k[i+r]*a[y*w+clamp(x+i,0,w-1)];b[y*w+x]=v/t;} for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=0;for(let i=-r;i<=r;i++)v+=k[i+r]*b[clamp(y+i,0,h-1)*w+x];c[y*w+x]=v/t;} return c; }
const smooth1=(a,s)=>{const r=Math.ceil(s*2.5);return a.map((_,i)=>{let v=0,t=0;for(let j=-r;j<=r;j++){const q=a[clamp(i+j,0,a.length-1)];if(q===null||Number.isNaN(q))continue;const k=Math.exp(-j*j/2/s/s);v+=q*k;t+=k;}return t?v/t:0;});};
const bil=(a,w,h,x,y)=>{x=clamp(x,0,w-1.001);y=clamp(y,0,h-1.001);const i=x|0,j=y|0,f=x-i,g=y-j,p=j*w+i;return (a[p]*(1-f)+a[p+1]*f)*(1-g)+(a[p+w]*(1-f)+a[p+w+1]*f)*g;};
function run(id,s){
  const long=s==='m', big=[0,2,4,6].map(k=>ff(['-i',`raw/${id}_${s}${k}.webp`,'-vf','format=rgba','-f','rawvideo','-'])), BW=1800,BH=2400;
  const al=big.map(b=>{const m=new Float32Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++){let v=0;for(let j=0;j<4;j++)for(let i=0;i<4;i++)v+=b[((y*4+j)*BW+x*4+i)*4+3];m[y*W+x]=v/16/255;}
    // оставляем только крупнейшее пятно: мусор вокруг формы не нужен
    const lab=new Int32Array(W*H);let n=0,bestN=0,best=0;for(let p=0;p<W*H;p++)if(m[p]>.5&&!lab[p]){n++;let c=0;const st=[p];lab[p]=n;while(st.length){const q=st.pop();c++;for(const d of [1,-1,W,-W]){const r=q+d;if(r>=0&&r<W*H&&m[r]>.5&&!lab[r]){lab[r]=n;st.push(r);}}}if(c>bestN){bestN=c;best=n;}}
    for(let p=0;p<W*H;p++)if(m[p]>.5&&lab[p]!==best)m[p]=0; return m;});
  const ybb=al.map(m=>{let a=H,b=0;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(m[y*W+x]>.5){a=Math.min(a,y);b=Math.max(b,y);}return [a,b];}), [Y0,Y1]=ybb[0];
  const hemOf=k=>{const [a,b]=ybb[k],hh=b-a,px=(x,y)=>{const q=((y*4|0)*BW+(x*4|0))*4;return big[k][q+3]>250?[big[k][q],big[k][q+1],big[k][q+2]]:null;};let best=0,at=0;const row=y=>{let xs=[];if(k%2){let l=null,r=null;for(let x=0;x<W;x++)if(al[k][(y|0)*W+x]>.5){l??=x;r=x;}for(let d=4;d<15;d++)xs.push(k===1?l+d:r-d);}else for(let x=-25;x<=25;x+=2)xs.push(CX+x);const c=[[],[],[]];for(const x of xs){const p=px(x,y);if(p)p.forEach((v,i)=>c[i].push(v));}return c.map(v=>v.sort((x,y)=>x-y)[v.length>>1]??0);};
    for(let y=a+hh*(long?.27:.42);y<a+hh*(long?.45:.68);y+=.5){const p=row(y-3),q=row(y+3),d=Math.hypot(p[0]-q[0],p[1]-q[1],p[2]-q[2]);if(d>best){best=d;at=y;}}return [at,best,(at-a)/hh];};
  const hems=[0,1,2,3].map(hemOf), hem=hems[0][0], good=k=>hems[k][1]>70&&hems[0][1]>70&&Math.abs(hems[k][2]-hems[0][2])<.09;
  const ym=ybb.map(([a,b],k)=>k&&good(k)?y=>y<hem?a+(y-Y0)*(hems[k][0]-a)/(hem-Y0):hems[k][0]+(y-hem)*(b-hems[k][0])/(Y1-hem):y=>a+(y-Y0)*(b-a)/(Y1-Y0)); // подол на одной высоте во всех ракурсах
  const F=blur(al[0],W,H,.8);
  // глубина по строкам: из двух боковых силуэтов, z>0 это перед
  const zf=[],zb=[];for(let y=0;y<H;y++){let a=null,b=null;if(y>=Y0&&y<=Y1){const e=[[1,-1],[3,1]].map(([k,sg])=>{const yy=ym[k](y);let l=null,r=null;for(let x=0;x<W;x++)if(bil(al[k],W,H,x,yy)>.5){l??=x;r=x;}return l===null?null:sg<0?[CX-l,CX-r]:[r-CX,l-CX];}).filter(Boolean);if(e.length){a=e.reduce((s,q)=>s+q[0],0)/e.length;b=e.reduce((s,q)=>s+q[1],0)/e.length;}}zf.push(a);zb.push(b);}
  const ZF=smooth1(zf,2.5),ZB=smooth1(zb,2.5);
  // «надувание» контура: ∇²u=-1, u=0 на боковых краях, низ (подолы) и ворот открыты
  const B=blur(F,W,H,2.2), ins=p=>F[p]>.5; let top=[];for(let x=0;x<W;x++)if(ins((Y0+5)*W+x))top.push(x);const nl=top[0]-2,nr=top.at(-1)+2;
  const open=(x,y)=>{const gx=bil(B,W,H,x+1,y)-bil(B,W,H,x-1,y),gy=bil(B,W,H,x,y+1)-bil(B,W,H,x,y-1),g=Math.hypot(gx,gy)||1; const down=sm(.72,.9,-gy/g), up=x>nl&&x<nr&&y<Y0+(Y1-Y0)*.09?sm(.3,.6,gy/g):0; return Math.max(down,up);};
  const u=new Float32Array(W*H),list=[],nb=[];for(let y=Y0;y<=Y1;y++)for(let x=1;x<W-1;x++){const p=y*W+x;if(!ins(p))continue;list.push(p);nb.push([1,-1,W,-W].map(d=>ins(p+d)?p+d:-1));}
  const op=new Float32Array(W*H);list.forEach((p,i)=>{if(nb[i].some(q=>q<0))op[p]=open(p%W,p/W|0);});
  // граница проходит между пикселями: призрачный сосед за краем даёт u=0 ровно на контуре, иначе край идёт лесенкой
  const D4=[1,-1,W,-W], gh=(p,q)=>{const t=clamp((F[p]-.5)/(F[p]-F[q]||1),.08,1),o=op[p];return o-(1-o)*(1-t)/t;}, diag=list.map((p,i)=>4-nb[i].reduce((s,q,k)=>s+(q<0?gh(p,p+D4[k]):0),0));
  for(let it=0;it<1400;it++)for(let i=it&1;i<list.length;i++){const p=list[i],n=nb[i];let v=1;for(const q of n)if(q>=0)v+=u[q];u[p]+=1.85*(v/diag[i]-u[p]);if(u[p]<0)u[p]=0;}
  const rmax=[];for(let y=0;y<H;y++){let m=NaN;if(y>=Y0&&y<=Y1){m=0;for(let x=0;x<W;x++)m=Math.max(m,Math.sqrt(u[y*W+x]));}rmax.push(m);} const RM=smooth1(rmax,3), E=long?.8:.78;
  const dep=(U,y)=>Math.pow(clamp(Math.sqrt(U)/(bil(RM,1,H,0,y)||1),0,1),E);
  // сетка: marching squares по контуру
  const st=long?2:1.6, gx0=Math.floor(CX-110),nx=Math.ceil(220/st),gy0=Y0-3,ny=Math.ceil((Y1-Y0+7)/st), P=[],ids=new Map(),front=[],back=[],idx=[],f1=(a,y)=>{y=clamp(y,Y0,Y1);const i=y|0;return a[i]+(a[Math.min(i+1,H-1)]-a[i])*(y-i);};
  const val=(i,j)=>bil(F,W,H,gx0+i*st,gy0+j*st)-.5;
  const U1=new Float32Array(u),cn=new Uint8Array(W*H);list.forEach((p,i)=>nb[i].forEach((q,k)=>{if(q<0){const r=p+D4[k];U1[r]=(U1[r]*cn[r]+u[p]*gh(p,r))/(cn[r]+1);cn[r]++;}}));for(let k=0;k<3;k++){const c=new Float32Array(U1);for(let y=Y0-4;y<=Y1+4;y++)for(let x=1;x<W-1;x++){const p=y*W+x;if(U1[p]||ins(p))continue;let v=0,n=0;for(const d of [1,-1,W,-W])if(U1[p+d]){v+=U1[p+d];n++;}if(n)c[p]=v/n;}U1.set(c);}
  const put=(key,x,y,edge)=>{ if(ids.has(key))return ids.get(key); let hh; if(edge){const o=open(x,y);hh=o>.02?dep(Math.max(0,bil(U1,W,H,x,y)),y):0;}else hh=dep(Math.max(0,bil(U1,W,H,x,y)),y); const a=f1(ZF,y),b=f1(ZB,y),c=(a+b)/2; const i=front.length; front.push([x-CX,y,c+(a-c)*hh]); back.push([x-CX,y,c+(b-c)*hh]); const r=[i,hh]; ids.set(key,r); return r; };
  const tri=[],walls=[];
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){ const c=[[i,j],[i+1,j],[i+1,j+1],[i,j+1]],v=c.map(q=>val(...q)); if(v.every(q=>q<=0))continue; const poly=[];
    for(let k=0;k<4;k++){const a=c[k],b=c[(k+1)%4],va=v[k],vb=v[(k+1)%4]; if(va>0)poly.push([put('g'+a,gx0+a[0]*st,gy0+a[1]*st,false),0]); if((va>0)!==(vb>0)){let l=0,r=1;for(let q=0;q<9;q++){const m=(l+r)/2;(val(a[0]+(b[0]-a[0])*m,a[1]+(b[1]-a[1])*m)>0)===(va>0)?l=m:r=m;}const t=(l+r)/2,key=a[0]<b[0]||a[1]<b[1]?'e'+a+'|'+b:'e'+b+'|'+a;poly.push([put(key,gx0+(a[0]+(b[0]-a[0])*t)*st,gy0+(a[1]+(b[1]-a[1])*t)*st,true),va>0?1:2]);}}
    for(let k=1;k<poly.length-1;k++)tri.push([poly[0][0][0],poly[k][0][0],poly[k+1][0][0]]); for(let k=0;k<poly.length;k++){const a=poly[k],b=poly[(k+1)%poly.length];if(a[1]===1&&b[1]===2)walls.push([a[0],b[0]]);} }
  const N=front.length, bi=[]; const V=front.slice(); front.forEach((p,i)=>{ if(Math.abs(p[2]-back[i][2])<.05)bi[i]=i; else{bi[i]=V.length;V.push(back[i]);} });
  // смотрим спереди (+z к камере, y вниз): порядок вершин нам не важен, рисуем с обеих сторон; нормали правим по знаку
  for(const [a,b,c] of tri){idx.push(a,b,c);const q=[bi[a],bi[c],bi[b]];if(new Set(q).size===3)idx.push(...q);} for(const [[a],[b]] of walls){if(bi[a]!==a||bi[b]!==b){if(bi[a]!==a)idx.push(a,bi[a],bi[b]);if(bi[b]!==b)idx.push(a,bi[b],b);}}
  const nor=V.map(()=>[0,0,0]);for(let i=0;i<idx.length;i+=3){const [a,b,c]=[V[idx[i]],V[idx[i+1]],V[idx[i+2]]],e=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],f=[c[0]-a[0],c[1]-a[1],c[2]-a[2]],n=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]];for(let k=0;k<3;k++)for(let q=0;q<3;q++)nor[idx[i+k]][q]+=n[q];}
  nor.forEach(n=>{const l=Math.hypot(...n)||1;n[0]/=l;n[1]/=l;n[2]/=l;});
  // видимость сбоку: для каждой (y,z) самая внешняя точка
  const zr=60,buf=[new Float32Array(H*2*zr*2).fill(-1e9),new Float32Array(H*2*zr*2).fill(-1e9)],cell=(y,z)=>(Math.round(y))*zr*2+clamp(Math.round(z)+zr,0,zr*2-1);
  for(let i=0;i<idx.length;i+=3){const t=[V[idx[i]],V[idx[i+1]],V[idx[i+2]]],m=Math.ceil(Math.max(Math.abs(t[0][2]-t[1][2]),Math.abs(t[0][2]-t[2][2]),Math.abs(t[1][2]-t[2][2]),2)*1.5);for(let a=0;a<=m;a++)for(let b=0;b<=m-a;b++){const p=[0,1,2].map(q=>(t[0][q]*a+t[1][q]*b+t[2][q]*(m-a-b))/m),c=cell(p[1],p[2]);buf[0][c]=Math.max(buf[0][c],p[0]);buf[1][c]=Math.max(buf[1][c],-p[0]);}}
  for(const b of buf){const c=new Float32Array(b),R=14;for(let y=0;y<H;y++)for(let z=0;z<zr*2;z++){let m=-1e9;for(let d=-R;d<=R;d++){const q=z+d;if(q>=0&&q<zr*2)m=Math.max(m,b[y*zr*2+q]);}c[y*zr*2+z]=m;}for(let y=0;y<H;y++)for(let z=0;z<zr*2;z++){let m=-1e9;for(let d=-5;d<=5;d++){const q=clamp(y+d,0,H-1);m=Math.max(m,c[q*zr*2+z]);}b[y*zr*2+z]=m;}}
  let wt=V.map((p,i)=>{const n=nor[i],sd=n[0]>=0?0:1,ax=Math.abs(p[0]),c=cell(p[1],p[2]),vis=1-sm(9,15,Math.max(buf[sd][c])-(sd?-p[0]:p[0])); const ws=sm(.66,.92,Math.abs(n[0]))*vis, f=sm(-.25,.25,n[2]);return [f*(1-ws),sd?0:ws,(1-f)*(1-ws),sd?ws:0];});
  const adj=V.map(()=>new Set());for(let i=0;i<idx.length;i+=3)for(let k=0;k<3;k++){adj[idx[i+k]].add(idx[i+(k+1)%3]).add(idx[i+(k+2)%3]);}
  for(let k=0;k<4;k++)wt=wt.map((w,i)=>{const o=[...w];let n=1;for(const j of adj[i]){for(let q=0;q<4;q++)o[q]+=wt[j][q];n++;}return o.map(v=>v/n);});
  // --- текстуры ---
  const S=long?3:4, WF=long?105:84, WS=long?60:44, TH=Math.round((Y1-Y0+10)*S), TW=[WF,WS,WF,WS].map(v=>v*2*S), AW=TW.reduce((a,b)=>a+b), y00=Y0-5;
  // спина: мягко подгоняем силуэт к переднему (demons по маске)
  const Bm=new Float32Array(W*H);for(let y=0;y<H;y++)for(let x=0;x<W;x++)Bm[y*W+x]=bil(al[2],W,H,2*CX-x,ym[2](y)); let dx=new Float32Array(W*H),dy=new Float32Array(W*H);
  for(const [s0,it] of [[7,60],[3.5,60],[1.8,50]]){const f=blur(F,W,H,s0),m=blur(Bm,W,H,s0);for(let k=0;k<it;k++){const ux=new Float32Array(dx),uy=new Float32Array(dy);for(let y=Y0-15;y<Math.min(H-2,Y1+15);y++)for(let x=CX-115;x<CX+115;x++){const p=y*W+x,X=x+dx[p],Y=y+dy[p],d=bil(m,W,H,X,Y)-f[p];if(Math.abs(d)<.004)continue;const gx=(bil(m,W,H,X+1,Y)-bil(m,W,H,X-1,Y))/2,gy=(bil(m,W,H,X,Y+1)-bil(m,W,H,X,Y-1))/2,q=gx*gx+gy*gy+d*d*.12+1e-5;ux[p]-=clamp(d*gx/q,-1.5,1.5);uy[p]-=clamp(d*gy/q,-1.5,1.5);}
    if(k%2){dx=blur(ux,W,H,4);dy=blur(uy,W,H,4);}else{dx=ux;dy=uy;}}}
  const iou=(()=>{let a=0,b=0;for(let y=Y0;y<=Y1;y++)for(let x=CX-115;x<CX+115;x++){const p=y*W+x,q=bil(Bm,W,H,x+dx[p],y+dy[p])>.5,r=F[p]>.5;a+=q&&r;b+=q||r;}return a/b;})();
  const tiles=[0,1,2,3].map(k=>{const w=TW[k],o=new Float32Array(w*TH*3),ok=new Uint8Array(w*TH),b=big[k],hw=k%2?WS:WF;
    for(let j=0;j<TH;j++)for(let i=0;i<w;i++){let x=i/S-hw+CX,y=y00+j/S; if(k===2){ /* хранится зеркально, как видно сзади */ const xx=2*CX-x,X=xx+bil(dx,W,H,xx,y),Y=y+bil(dy,W,H,xx,y);x=2*CX-X;y=ym[2](Y);}else y=ym[k](y);
      const X=clamp(x*4,0,BW-2),Y=clamp(y*4,0,BH-2),a=X|0,c=Y|0,f=X-a,g=Y-c,q=(c*BW+a)*4; let A=0,v=[0,0,0];for(const [d,t] of [[0,(1-f)*(1-g)],[4,f*(1-g)],[BW*4,(1-f)*g],[BW*4+4,f*g]]){A+=b[q+d+3]*t;for(let e=0;e<3;e++)v[e]+=b[q+d+e]*b[q+d+3]*t;}
      if(A>250){ok[j*w+i]=1;for(let e=0;e<3;e++)o[(j*w+i)*3+e]=v[e]/A;}}
    // срезаем кромку 3 px и заливаем фон ближайшим цветом ткани
    let e=ok;for(let n=0;n<(long?2:3);n++){const c=new Uint8Array(e);for(let p=w;p<w*TH-w;p++)if(e[p]&&!(e[p-1]&&e[p+1]&&e[p-w]&&e[p+w]))c[p]=0;e=c;}
    const D=new Float32Array(w*TH).fill(1e9),N0=new Int32Array(w*TH).fill(-1);for(let p=0;p<w*TH;p++)if(e[p]){D[p]=0;N0[p]=p;}
    const pass=(p,q,c)=>{if(D[q]+c<D[p]){D[p]=D[q]+c;N0[p]=N0[q];}};for(let y=1;y<TH;y++)for(let x=1;x<w-1;x++){const p=y*w+x;pass(p,p-1,1);pass(p,p-w,1);pass(p,p-w-1,1.41);pass(p,p-w+1,1.41);}for(let y=TH-2;y>=0;y--)for(let x=w-2;x>0;x--){const p=y*w+x;pass(p,p+1,1);pass(p,p+w,1);pass(p,p+w+1,1.41);pass(p,p+w-1,1.41);}
    for(let p=0;p<w*TH;p++)if(!e[p]&&N0[p]>=0)for(let c=0;c<3;c++)o[p*3+c]=o[N0[p]*3+c]; const mk=blur(Float32Array.from(e),w,TH,3);for(let c=0;c<3;c++){const ch=new Float32Array(w*TH);for(let p=0;p<w*TH;p++)ch[p]=o[p*3+c];const bl=blur(ch,w,TH,4);for(let p=0;p<w*TH;p++){const m=1-sm(.5,.97,mk[p]);o[p*3+c]=ch[p]*(1-m)+bl[p]*m;}} return {w,o,e};});
  // цвет: бока подгоняем к переду и спине по шву, отдельно верх и низ комплекта
  const at=(k,p)=>{const px=k===0?p[0]:k===1?-p[2]:k===2?-p[0]:p[2],hw=k%2?WS:WF,i=clamp(Math.round((px+hw)*S),0,TW[k]-1),j=clamp(Math.round((p[1]-y00)*S),0,TH-1),q=j*TW[k]+i;return tiles[k].e[q]?[tiles[k].o[q*3],tiles[k].o[q*3+1],tiles[k].o[q*3+2]]:null;};
  const LG=V.map(()=>[0,0,0]),fix=new Uint8Array(V.length);let nfix=0;
  V.forEach((p,i)=>{const k=wt[i][1]>wt[i][3]?1:3,s0=wt[i][k];if(s0<.06||s0>.9)return;const a=at(k,p),b=at(nor[i][2]>0?0:2,p);if(!a||!b)return;const cs=(a[0]*b[0]+a[1]*b[1]+a[2]*b[2])/((Math.hypot(...a)*Math.hypot(...b))||1);const sat=c=>1-Math.min(...c)/(Math.max(...c)||1);if(cs<(Math.min(sat(a),sat(b))>.35?.93:.988))return;fix[i]=1;nfix++;for(let c=0;c<3;c++)LG[i][c]=clamp(Math.log((b[c]+14)/(a[c]+14)),-.6,.6);});
  {let g=LG.map(v=>[...v]);const nb=adj.map(s=>[...s]);for(let it=0;it<260;it++){const q=g.map((v,i)=>{const o=[0,0,0];for(const j of nb[i])for(let c=0;c<3;c++)o[c]+=g[j][c];for(let c=0;c<3;c++){o[c]/=nb[i].length||1;if(fix[i])o[c]=o[c]*.9+LG[i][c]*.1;else o[c]*=.9995;}return o;});g=q;}g.forEach((v,i)=>LG[i]=v);}
  const rgb=Buffer.alloc(AW*TH*3);let ox=0;for(const t of tiles){for(let j=0;j<TH;j++)for(let i=0;i<t.w;i++)for(let c=0;c<3;c++)rgb[(j*AW+ox+i)*3+c]=clamp(Math.round(t.o[(j*t.w+i)*3+c]),0,255);ox+=t.w;}
  const tmp=`k3/${id}_${s}.webp`;ff(['-y','-f','rawvideo','-pix_fmt','rgb24','-s',`${AW}x${TH}`,'-i','-','-c:v','libwebp','-quality','82',tmp],rgb);
  // --- упаковка: координаты и индексы разностями, веса байтами, gzip ---
  const n=V.length,t=idx.length,ab=Buffer.alloc(n*6+n*7+t*2);let o=0;for(let q=0;q<3;q++){let pr=0;for(const p of V){const v=Math.round((q===1?p[1]-y00:p[q])*64);ab.writeInt16LE(v-pr,o);pr=v;o+=2;}} for(let q=0;q<4;q++)for(const w of wt)ab[o++]=Math.round(w[q]*255); for(let q=0;q<3;q++)for(const g of LG)ab[o++]=clamp(Math.round(128+g[q]*180),0,255); let pr=0;for(const v of idx){ab.writeInt16LE(((v-pr+32768)&65535)-32768,o);pr=v;o+=2;}
  if(n>65535)throw Error('много вершин'); const gz=gzipSync(ab,{level:9}), img=readFileSync(tmp);
  writeFileSync(`k3/${id}_${s}.js`,`K3D("${id}/${s}",${JSON.stringify({n,t,S,WF,WS,TH,AW,h:+(Y1-Y0).toFixed(1)})},"${gz.toString('base64')}","${img.toString('base64')}")`);
  console.log(id+'/'+s,'вершин',n,'сетка',(gz.length/1024|0)+'К','рисунок',(img.length/1024|0)+'К','спина IoU',iou.toFixed(3),'низ',hems.map((q,k)=>q[0].toFixed(0)+(k&&!good(k)?'x':'')).join(' '),'швы',nfix);
}
for(const a of process.argv.slice(2))run(...a.split('/'));
