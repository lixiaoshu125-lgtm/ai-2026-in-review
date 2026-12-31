(function(){
var AX=1080, AY=160, AW=680, AH=680;
var BASE_W=1920, BASE_H=1080;
var N=6000;
var PCOUNT=6000;
var DUST_COUNT=48;
var RAY_COUNT=22;

var canvas=null, ctx=null, ready=false;
var items=[];
var shapeCache={};

var sprites={};
var mistHalf=[0];

var pP,pOff,pTan,pSpr,pAl,pDr,pWob,pWobF,pPh,pTwF,pTwPh;
var delayArr,bulgeArr;
var morphX,morphY,morphNX,morphNY,morphBreak;
var dustX,dustY,dustA,dustP,dustF;
var rayA,rayL,rayW,rayAl,rayF,rayPh,rayCore;

function clamp(v,a,b){ return v<a?a:(v>b?b:v); }
function smooth(v){ v=clamp(v,0,1); return v*v*(3-2*v); }

function makeRng(seed){
  var s=seed>>>0;
  return function(){
    s=(s*1664525+1013904223)>>>0;
    return s/4294967296;
  };
}

function makeRadial(size, stops){
  var c=document.createElement("canvas");
  c.width=size;
  c.height=size;
  var g=c.getContext("2d");
  var gr=g.createRadialGradient(size/2,size/2,0,size/2,size/2,size/2);
  for(var i=0;i<stops.length;i++) gr.addColorStop(stops[i][0],stops[i][1]);
  g.fillStyle=gr;
  g.fillRect(0,0,size,size);
  return c;
}

function toCanvas(x,y){
  return [AX + x*AW, AY + y*AH];
}

function fallbackCircleRaw(){
  var pts=[], i, a;
  for(i=0;i<48;i++){
    a=(i/48)*Math.PI*2;
    pts.push([0.50 + Math.cos(a)*0.42, 0.50 + Math.sin(a)*0.42]);
  }
  pts.push(pts[0]);
  return {
    lines:[pts],
    heart:[0.50,0.50],
    glow:[[0.18,0.18],[0.82,0.82],[0.50,0.12]]
  };
}

function polyLength(pts,closed){
  var L=pts.length, len=0, i,j,dx,dy;
  if(L<2) return 0;
  if(closed){
    for(i=0;i<L;i++){
      j=i+1;
      if(j>=L) j=0;
      dx=pts[j][0]-pts[i][0];
      dy=pts[j][1]-pts[i][1];
      len+=Math.sqrt(dx*dx+dy*dy);
    }
  } else {
    for(i=0;i<L-1;i++){
      dx=pts[i+1][0]-pts[i][0];
      dy=pts[i+1][1]-pts[i][1];
      len+=Math.sqrt(dx*dx+dy*dy);
    }
  }
  return len;
}

function pointAt(pts,len,closed,target){
  var L=pts.length, i, j, sx,sy, seg, acc=0, f;
  if(len<=0) return {x:pts[0][0], y:pts[0][1]};
  for(i=0;i<L;i++){
    j=i+1;
    if(j>=L){
      if(closed) j=0;
      else break;
    }
    sx=pts[i][0];
    sy=pts[i][1];
    seg=Math.sqrt((pts[j][0]-sx)*(pts[j][0]-sx)+(pts[j][1]-sy)*(pts[j][1]-sy));
    if(target <= acc + seg || i === L-1){
      f=seg>1e-6 ? clamp((target-acc)/seg,0,1) : 0;
      return {x:sx+(pts[j][0]-sx)*f, y:sy+(pts[j][1]-sy)*f};
    }
    acc += seg;
  }
  return {x:pts[L-1][0], y:pts[L-1][1]};
}

function computeLocalNormals(x,y,m,closed){
  var nx=new Float32Array(m), ny=new Float32Array(m);
  var i,p0,p1,dx,dy,len;
  for(i=0;i<m;i++){
    p0=i-1;
    p1=i+1;
    if(closed){
      if(p0<0) p0=m-1;
      if(p1>=m) p1=0;
    } else {
      if(p0<0) p0=0;
      if(p1>=m) p1=m-1;
    }
    dx=x[p1]-x[p0];
    dy=y[p1]-y[p0];
    len=Math.sqrt(dx*dx+dy*dy);
    if(len<1e-6){
      if(m>1){
        if(i<m-1){ dx=x[i+1]-x[i]; dy=y[i+1]-y[i]; }
        else if(i>0){ dx=x[i]-x[i-1]; dy=y[i]-y[i-1]; }
        else { dx=1; dy=0; }
        len=Math.sqrt(dx*dx+dy*dy);
      } else { dx=1; dy=0; len=1; }
    }
    if(len<1e-6){ nx[i]=0; ny[i]=-1; }
    else { nx[i]=-dy/len; ny[i]=dx/len; }
  }
  return {nx:nx, ny:ny};
}

function buildLinePaths(shape){
  var paths=[];
  var groups=shape.lineGroups, g, m, step, off, idx, jj, pts, last;
  for(var gi=0; gi<groups.length; gi++){
    g=groups[gi];
    m=g.count;
    if(m<2) continue;
    step=Math.max(1, Math.round(m/200));
    for(off=-6; off<=6; off+=12){
      pts=[];
      for(jj=0; jj<m; jj+=step){
        idx=g.start+jj;
        pts.push(shape.x[idx]+shape.nx[idx]*off, shape.y[idx]+shape.ny[idx]*off);
      }
      last=g.start+m-1;
      if(((m-1)%step)!==0){
        pts.push(shape.x[last]+shape.nx[last]*off, shape.y[last]+shape.ny[last]*off);
      }
      if(pts.length >= 4){
        paths.push({arr:new Float32Array(pts), closed:g.closed});
      }
    }
  }
  return paths;
}

function normalizeShape(raw){
  var srcLines=[];
  var li,jj,c,first,last,isClosed,pts;
  if(raw && raw.lines){
    for(li=0; li<raw.lines.length; li++){
      var src=raw.lines[li];
      if(!src || src.length < 2) continue;
      first=toCanvas(src[0][0], src[0][1]);
      last=toCanvas(src[src.length-1][0], src[src.length-1][1]);
      isClosed = src.length>3 && Math.abs(last[0]-first[0])<2 && Math.abs(last[1]-first[1])<2;
      pts=[];
      for(jj=0; jj<src.length; jj++){
        if(isClosed && jj === src.length-1) continue;
        c=toCanvas(src[jj][0], src[jj][1]);
        if(!pts.length){
          pts.push(c);
        } else {
          var p=pts[pts.length-1];
          if(Math.sqrt((c[0]-p[0])*(c[0]-p[0])+(c[1]-p[1])*(c[1]-p[1])) > 0.35) pts.push(c);
        }
      }
      if(pts.length < 2) continue;
      if(isClosed && pts.length < 3) isClosed=false;
      srcLines.push({pts:pts, closed:isClosed});
    }
  }

  if(!srcLines.length){
    raw=fallbackCircleRaw();
    srcLines=[];
    first=0;
    for(var q=0; q<raw.lines[0].length; q++){
      c=toCanvas(raw.lines[0][q][0], raw.lines[0][q][1]);
      if(!first || Math.abs(c[0]-first[0])>0.3 || Math.abs(c[1]-first[1])>0.3){
        srcLines.push({pts:[c], closed:false, len:0});
        first=c;
      } else {
        srcLines[0].pts.push(c);
      }
    }
    if(srcLines.length) srcLines[0].closed=true;
  }

  var total=0, i;
  for(i=0;i<srcLines.length;i++){
    srcLines[i].len=polyLength(srcLines[i].pts, srcLines[i].closed);
    if(srcLines[i].len<1) srcLines[i].len=1;
    total += srcLines[i].len;
  }

  var alloc=[], acc=0;
  for(i=0;i<srcLines.length;i++){
    alloc[i]=Math.max(4, Math.round(N*srcLines[i].len/total));
    acc += alloc[i];
  }
  if(acc>N){
    var scale=N/acc;
    acc=0;
    for(i=0;i<alloc.length;i++){
      alloc[i]=Math.max(4, Math.floor(alloc[i]*scale));
      acc += alloc[i];
    }
  }
  alloc[0] += N-acc;

  var shape={
    x:new Float32Array(N),
    y:new Float32Array(N),
    nx:new Float32Array(N),
    ny:new Float32Array(N),
    breakAfter:new Uint8Array(N),
    lineGroups:[]
  };

  var n=0;
  for(i=0;i<srcLines.length;i++){
    var line=srcLines[i];
    var m=alloc[i];
    if(m<2) m=2;
    if(n+m>N) m=N-n;
    if(m<2) continue;
    shape.lineGroups.push({start:n, count:m, closed:line.closed});
    var lx=new Float32Array(m), ly=new Float32Array(m);
    for(var j=0;j<m;j++){
      var target = line.closed ? line.len*(j/m) : (m===1 ? 0 : line.len*(j/(m-1)));
      var pnt=pointAt(line.pts,line.len,line.closed,target);
      lx[j]=pnt.x;
      ly[j]=pnt.y;
    }
    var nm=computeLocalNormals(lx,ly,m,line.closed);
    for(j=0;j<m;j++){
      shape.x[n+j]=lx[j];
      shape.y[n+j]=ly[j];
      shape.nx[n+j]=nm.nx[j];
      shape.ny[n+j]=nm.ny[j];
    }
    n += m;
  }

  while(n<N){
    var lastG=shape.lineGroups[shape.lineGroups.length-1];
    var lastIdx=lastG.start+lastG.count-1;
    shape.x[n]=shape.x[lastIdx];
    shape.y[n]=shape.y[lastIdx];
    shape.nx[n]=shape.nx[lastIdx];
    shape.ny[n]=shape.ny[lastIdx];
    n++;
  }

  for(i=0;i<N;i++) shape.breakAfter[i]=0;
  if(shape.lineGroups.length===1){
    if(!shape.lineGroups[0].closed) shape.breakAfter[N-1]=1;
  } else {
    for(i=0;i<shape.lineGroups.length;i++){
      shape.breakAfter[shape.lineGroups[i].start+shape.lineGroups[i].count-1]=1;
    }
    shape.breakAfter[N-1]=1;
  }

  var minx=1e9,maxx=-1e9,miny=1e9,maxy=-1e9;
  for(i=0;i<N;i++){
    if(shape.x[i]<minx) minx=shape.x[i];
    if(shape.x[i]>maxx) maxx=shape.x[i];
    if(shape.y[i]<miny) miny=shape.y[i];
    if(shape.y[i]>maxy) maxy=shape.y[i];
  }
  if(minx>maxx){ minx=AX+AW/2; maxx=minx; }
  if(miny>maxy){ miny=AY+AH/2; maxy=miny; }

  function mapPoint(p, dx, dy){
    if(p && p.length>=2) return toCanvas(Number(p[0]),Number(p[1]));
    return [dx,dy];
  }

  shape.heart=mapPoint(raw && raw.heart, AX+AW/2, AY+AH/2);
  shape.glow=[];
  for(i=0;i<3;i++){
    var gp = raw && raw.glow && raw.glow[i];
    if(gp) shape.glow.push(mapPoint(gp,0,0));
    else if(i===0) shape.glow.push([minx,miny]);
    else if(i===1) shape.glow.push([maxx,maxy]);
    else shape.glow.push([(minx+maxx)/2, miny]);
  }
  for(i=0;i<3;i++){
    if(!shape.glow[i] || !isFinite(shape.glow[i][0])) shape.glow[i]=[AX+AW/2,AY+AH/2];
  }

  // If the given heart is not on a line, move it to the nearest line point.
  var hx=shape.heart[0], hy=shape.heart[1];
  var best=1e12, bi=0;
  for(i=0;i<N;i++){
    var ddx=shape.x[i]-hx, ddy=shape.y[i]-hy;
    var dd=ddx*ddx+ddy*ddy;
    if(dd<best){ best=dd; bi=i; }
  }
  if(Math.sqrt(best) > 16){
    shape.heart=[shape.x[bi], shape.y[bi]];
  }

  shape.linePaths=buildLinePaths(shape);
  return shape;
}

function getShape(name){
  name=String(name||"circle");
  if(shapeCache[name]) return shapeCache[name];
  var raw = window.SHAPES && window.SHAPES[name];
  if(!raw) raw = fallbackCircleRaw();
  var sh=normalizeShape(raw);
  shapeCache[name]=sh;
  return sh;
}

function prepareItems(data){
  if(data && data.review && data.review.items && data.review.items.length) items=data.review.items;
  else if(data && data.items && data.items.length) items=data.items;
  else if(window.CONTENT && window.CONTENT.review && window.CONTENT.review.items && window.CONTENT.review.items.length) items=window.CONTENT.review.items;
  else if(window.CONTENT && window.CONTENT.items && window.CONTENT.items.length) items=window.CONTENT.items;
  else items=[];
}

function maxItemIndex(){
  if(items && items.length) return items.length-1;
  return 7;
}

function shapeNameFor(i){
  if(items && items[i] && items[i].shape) return String(items[i].shape);
  var names=["open","agents","embodied","device","own1","own2","own3","other"];
  if(typeof i === "number" && i>=0 && i<names.length) return names[i];
  return "circle";
}

function normalizeItem(v){
  var max=maxItemIndex();
  if(typeof v === "number"){
    var n=clamp(Math.floor(v),0,max);
    return {from:n,to:n,k:1};
  }
  if(v && typeof v === "object"){
    var from=v.from, to=v.to, k=v.k;
    if(typeof from !== "number") from=(typeof to === "number" ? to : 0);
    if(typeof to !== "number") to=from;
    from=clamp(Math.floor(from),0,max);
    to=clamp(Math.floor(to),0,max);
    if(typeof k !== "number" || !isFinite(k)) k=(from===to ? 1 : 0);
    k=clamp(k,0,1);
    return {from:from,to:to,k:k};
  }
  return {from:0,to:0,k:1};
}

function prepareSprites(){
  sprites.mist=[
    makeRadial(3,[
      [0,"rgba(150,255,205,0.98)"],
      [0.40,"rgba(120,230,175,0.45)"],
      [1,"rgba(90,200,150,0)"]
    ]),
    makeRadial(4,[
      [0,"rgba(150,250,200,0.92)"],
      [0.40,"rgba(118,228,172,0.38)"],
      [1,"rgba(90,200,150,0)"]
    ]),
    makeRadial(6,[
      [0,"rgba(145,245,195,0.80)"],
      [0.35,"rgba(115,225,168,0.28)"],
      [1,"rgba(90,200,150,0)"]
    ]),
    makeRadial(9,[
      [0,"rgba(140,240,190,0.60)"],
      [0.30,"rgba(110,220,162,0.20)"],
      [1,"rgba(90,200,150,0)"]
    ])
  ];
  sprites.mistSizes=[3,4,6,9];
  mistHalf=[1.5,2,3,4.5];

  sprites.dust=makeRadial(5,[
    [0,"rgba(150,235,195,0.75)"],
    [0.55,"rgba(110,200,160,0.18)"],
    [1,"rgba(90,190,150,0)"]
  ]);

  sprites.corner=makeRadial(128,[
    [0,"rgba(150,240,195,0.40)"],
    [0.30,"rgba(120,220,170,0.16)"],
    [0.65,"rgba(100,200,155,0.05)"],
    [1,"rgba(90,190,150,0)"]
  ]);

  sprites.heart=makeRadial(256,[
    [0,"rgba(224,254,246,0.55)"],
    [0.18,"rgba(190,255,225,0.30)"],
    [0.40,"rgba(130,235,175,0.13)"],
    [0.65,"rgba(100,210,158,0.04)"],
    [1,"rgba(90,200,150,0)"]
  ]);

  sprites.heartCore=makeRadial(32,[
    [0,"rgba(255,255,255,1)"],
    [0.30,"rgba(240,255,248,0.85)"],
    [0.60,"rgba(200,255,228,0.30)"],
    [1,"rgba(160,240,195,0)"]
  ]);

  sprites.stream=makeRadial(64,[
    [0,"rgba(140,240,185,0.55)"],
    [0.35,"rgba(115,225,168,0.20)"],
    [0.70,"rgba(100,210,155,0.05)"],
    [1,"rgba(90,200,150,0)"]
  ]);
}

function prepareRandom(){
  var rng=makeRng(145);
  var i, r, bell, sgn;

  delayArr=new Float32Array(N);
  bulgeArr=new Float32Array(N);
  for(i=0;i<N;i++){
    delayArr[i]=rng()*0.34;
    bulgeArr[i]=(rng()*2-1)*(20 + rng()*34);
  }

  morphX=new Float32Array(N);
  morphY=new Float32Array(N);
  morphNX=new Float32Array(N);
  morphNY=new Float32Array(N);
  morphBreak=new Uint8Array(N);

  pP=new Float32Array(PCOUNT);
  pOff=new Float32Array(PCOUNT);
  pTan=new Float32Array(PCOUNT);
  pSpr=new Uint8Array(PCOUNT);
  pAl=new Float32Array(PCOUNT);
  pDr=new Float32Array(PCOUNT);
  pWob=new Float32Array(PCOUNT);
  pWobF=new Float32Array(PCOUNT);
  pPh=new Float32Array(PCOUNT);
  pTwF=new Float32Array(PCOUNT);
  pTwPh=new Float32Array(PCOUNT);

  for(i=0;i<PCOUNT;i++){
    pP[i]=rng()*N;
    if(rng()<0.5){
      pOff[i]=(rng()*2-1)*6;
    } else {
      bell=(rng()+rng()+rng())/3;
      sgn=rng()<0.5 ? -1 : 1;
      pOff[i]=sgn*(6 + bell*34);
    }
    pTan[i]=(rng()*2-1)*10;
    r=rng();
    if(r<0.62) pSpr[i]=0;
    else if(r<0.86) pSpr[i]=1;
    else if(r<0.96) pSpr[i]=2;
    else pSpr[i]=3;
    pAl[i]=0.40 + 0.55*rng();
    pDr[i]=(0.45 + rng()*1.5)*(rng()<0.5 ? -1 : 1);
    pWob[i]=0.5 + rng()*2.4;
    pWobF[i]=0.25 + rng()*0.55;
    pPh[i]=rng()*6.28318;
    pTwF[i]=0.35 + rng()*1.05;
    pTwPh[i]=rng()*6.28318;
  }

  rng=makeRng(99);
  dustX=new Float32Array(DUST_COUNT);
  dustY=new Float32Array(DUST_COUNT);
  dustA=new Float32Array(DUST_COUNT);
  dustP=new Float32Array(DUST_COUNT);
  dustF=new Float32Array(DUST_COUNT);
  for(i=0;i<DUST_COUNT;i++){
    dustX[i]=1020 + rng()*850;
    dustY[i]=130 + rng()*820;
    dustA[i]=0.035 + rng()*0.11;
    dustP[i]=rng()*6.28318;
    dustF[i]=0.08 + rng()*0.42;
  }

  rng=makeRng(7);
  rayA=new Float32Array(RAY_COUNT);
  rayL=new Float32Array(RAY_COUNT);
  rayW=new Float32Array(RAY_COUNT);
  rayAl=new Float32Array(RAY_COUNT);
  rayF=new Float32Array(RAY_COUNT);
  rayPh=new Float32Array(RAY_COUNT);
  rayCore=new Uint8Array(RAY_COUNT);
  for(i=0;i<RAY_COUNT;i++){
    rayA[i]=rng()*6.28318;
    rayL[i]=10 + Math.pow(rng(),1.4)*22;
    rayW[i]=1.1 + rng()*1.8;
    rayAl[i]=0.14 + rng()*0.20;
    rayF[i]=0.25 + rng()*0.75;
    rayPh[i]=rng()*6.28318;
    rayCore[i]=rng()<0.45 ? 1 : 0;
  }
}

function strokePath(path, alpha, width, style){
  if(!path || !path.arr || alpha <= 0.005 || width <= 0) return;
  var arr=path.arr;
  var L=arr.length/2;
  if(L < 2) return;
  if(alpha > 1) alpha = 1;
  ctx.globalAlpha=alpha;
  ctx.lineWidth=width;
  ctx.strokeStyle=style;
  ctx.beginPath();
  ctx.moveTo(arr[0], arr[1]);
  for(var i=1;i<L;i++) ctx.lineTo(arr[i*2], arr[i*2+1]);
  if(path.closed) ctx.closePath();
  ctx.stroke();
}

var GLOW_LAYERS=[
  [60,0.030,"rgba(90,225,160,1)"],
  [46,0.045,"rgba(95,228,164,1)"],
  [34,0.070,"rgba(105,232,170,1)"],
  [24,0.100,"rgba(115,236,176,1)"],
  [16,0.150,"rgba(128,240,184,1)"],
  [10,0.220,"rgba(145,246,196,1)"],
  [6, 0.340,"rgba(170,252,212,1)"],
  [2.3,0.950,"rgba(205,255,232,1)"]
];

function drawShapeLines(shape, alpha){
  if(!shape || !shape.linePaths || alpha <= 0.01) return;
  var paths=shape.linePaths;
  var i,l;
  for(l=0;l<GLOW_LAYERS.length;l++){
    var layer=GLOW_LAYERS[l];
    // wide glow layers ramp in first, the thin core follows, so no hard frame appears
    var ramp = l < GLOW_LAYERS.length-2 ? smooth(alpha*1.35) : smooth(alpha*1.05);
    var a=alpha*ramp;
    if(a<=0.004) continue;
    for(i=0;i<paths.length;i++){
      strokePath(paths[i], a*layer[1], layer[0], layer[2]);
    }
  }
}

function lineAlpha(k, same){
  if(same || k <= 0 || k >= 1) return 1;
  if(k < 0.25) return 1 - smooth(k/0.25);
  if(k < 0.80) return 0;
  return smooth((k-0.80)/0.20);
}

function computeMorph(a,b,k){
  var ax=a.x, ay=a.y, bx=b.x, by=b.y;
  var anx=a.nx, any=a.ny, bnx=b.nx, bny=b.ny;
  var brkA=a.breakAfter, brkB=b.breakAfter;
  var i, sx,sy,tx,ty,dx,dy,len,px,py,u,del,su,bend,nx,ny,nl;
  for(i=0;i<N;i++){
    sx=ax[i]; sy=ay[i]; tx=bx[i]; ty=by[i];
    dx=tx-sx; dy=ty-sy;
    len=Math.sqrt(dx*dx+dy*dy);
    if(len>1e-5){ px=-dy/len; py=dx/len; }
    else { px=0; py=0; }
    del=delayArr[i];
    u=k-del;
    if(u<0) u=0;
    else u=u/(1-del);
    if(u>1) u=1;
    su=smooth(u);
    bend=Math.sin(Math.PI*su)*bulgeArr[i];
    morphX[i]=sx+dx*su+px*bend;
    morphY[i]=sy+dy*su+py*bend;
    nx=anx[i]*(1-su)+bnx[i]*su;
    ny=any[i]*(1-su)+bny[i]*su;
    nl=Math.sqrt(nx*nx+ny*ny);
    if(nl>1e-5){ nx/=nl; ny/=nl; }
    else { nx=anx[i]; ny=any[i]; }
    morphNX[i]=nx;
    morphNY[i]=ny;
    morphBreak[i]=(brkA[i]||brkB[i]) ? 1 : 0;
  }
}

function softX(x){
  if(x < 1005) return 1005 + (x-1005)*0.25;
  if(x > 1875) return 1875 - (x-1875)*0.25;
  return x;
}
function softY(y){
  if(y < 55) return 55 + (y-55)*0.25;
  if(y > 1025) return 1025 - (y-1025)*0.25;
  return y;
}

function drawDust(t){
  var s=sprites.dust;
  for(var i=0;i<DUST_COUNT;i++){
    var tw=0.55+0.45*Math.sin(t*dustF[i]+dustP[i]);
    var a=dustA[i]*tw;
    if(a<=0.005) continue;
    ctx.globalAlpha=a;
    var sz=2+2*tw;
    ctx.drawImage(s, dustX[i]-sz/2, dustY[i]-sz/2, sz, sz);
  }
}

function drawParticles(t, curShape, fromShape, toShape, k, morphed, lineA){
  var cx = morphed ? morphX : curShape.x;
  var cy = morphed ? morphY : curShape.y;
  var cnx = morphed ? morphNX : curShape.nx;
  var cny = morphed ? morphNY : curShape.ny;
  var brk = morphed ? morphBreak : curShape.breakAfter;
  var spread = morphed ? 1 + 0.12*Math.sin(Math.PI*k) : 1;
  var sizes=sprites.mistSizes, halves=mistHalf, imgs=sprites.mist;
  var streamImg=sprites.stream;
  var mBoost = morphed ? Math.sin(Math.PI*k) : 0;
  var sizeMul = 1 + mBoost*1.5;
  var i,p,idx,f,ni,x,y,nx,ny,l,tx,ty,ox,oy,tw,a,spr,s;

  for(i=0;i<PCOUNT;i++){
    p=(pP[i] + pDr[i]*t) % N;
    if(p<0) p += N;
    idx=p|0;
    f=p-idx;
    if(f>0 && !brk[idx]){
      ni=idx+1;
      if(ni>=N) ni=0;
      x=cx[idx]*(1-f)+cx[ni]*f;
      y=cy[idx]*(1-f)+cy[ni]*f;
      nx=cnx[idx]*(1-f)+cnx[ni]*f;
      ny=cny[idx]*(1-f)+cny[ni]*f;
    } else {
      x=cx[idx];
      y=cy[idx];
      nx=cnx[idx];
      ny=cny[idx];
    }
    l=Math.sqrt(nx*nx+ny*ny);
    if(l>1e-5){ nx/=l; ny/=l; }
    else { nx=0; ny=-1; }

    tx=ny;
    ty=-nx;
    ox=nx*(pOff[i]*spread)+tx*pTan[i];
    oy=ny*(pOff[i]*spread)+ty*pTan[i];
    var wob=pWob[i]*Math.sin(t*pWobF[i]+pPh[i]);
    ox += nx*wob;
    oy += ny*wob;

    x=softX(x+ox);
    y=softY(y+oy);

    tw=0.78+0.22*Math.sin(t*pTwF[i]+pTwPh[i]);

    if(morphed){
      // the cloud stays as bright as the figure at rest: grains grow and never dim
      a=clamp(0.70 + pAl[i]*0.30*tw + mBoost*0.15, 0.70, 1);
      spr=imgs[pSpr[i]];
      s=sizes[pSpr[i]]*sizeMul;
      ctx.globalAlpha=a;
      ctx.drawImage(spr, x-s/2, y-s/2, s, s);
      if((i%10)===0){
        var gs=30 + mBoost*30 + (pSpr[i]*6);
        ctx.globalAlpha=0.10 + mBoost*0.04;
        ctx.drawImage(streamImg, x-gs/2, y-gs/2, gs, gs);
      }
    } else {
      a=pAl[i]*tw;
      if(a<0.02) continue;
      if(a>1) a=1;
      spr=imgs[pSpr[i]];
      s=sizes[pSpr[i]];
      ctx.globalAlpha=a;
      ctx.drawImage(spr, x-halves[pSpr[i]], y-halves[pSpr[i]], s, s);
    }
  }
}

function movePoint(a,b,k,del,amount){
  var u=k-del;
  if(u<0) u=0;
  else u=u/(1-del);
  if(u>1) u=1;
  var su=smooth(u);
  var ax=a[0], ay=a[1], bx=b[0], by=b[1];
  var dx=bx-ax, dy=by-ay;
  var len=Math.sqrt(dx*dx+dy*dy);
  var px=0, py=0;
  if(len>1e-5){ px=-dy/len; py=dx/len; }
  var bend=Math.sin(Math.PI*su)*amount;
  return [ax+dx*su+px*bend, ay+dy*su+py*bend];
}

function drawCornerGlows(t, fromShape, toShape, k, morphed, lineA){
  var gain=0.95+0.55*(1-lineA);
  var i,pos,pulse,size,a;
  for(i=0;i<3;i++){
    if(morphed){
      pos=movePoint(fromShape.glow[i], toShape.glow[i], k, 0.05+0.05*i, 9);
    } else {
      pos=(k<0.5 ? fromShape.glow[i] : toShape.glow[i]);
    }
    pulse=1+0.03*Math.sin(t*0.55+i*1.3);
    size=(100 + 22*(i===0 ? 0.55 : 1))*pulse;
    a=(0.24+0.06*Math.sin(t*0.45+i*1.7))*gain;
    if(a<0.01) continue;
    ctx.globalAlpha=a;
    ctx.drawImage(sprites.corner, pos[0]-size/2, pos[1]-size/2, size, size);
  }
}

function drawHeart(t, fromShape, toShape, k, morphed, lineA){
  var pos;
  if(morphed){
    pos=movePoint(fromShape.heart, toShape.heart, k, 0.05, 12);
  } else {
    pos=(k<0.5 ? fromShape.heart : toShape.heart);
  }

  var pulse=1+0.05*Math.sin(t*0.75)+0.02*Math.sin(t*1.9+0.4);
  var hx=pos[0], hy=pos[1];
  var alpha=0.80+0.12*Math.sin(t*0.52)+0.06*Math.sin(t*1.34+0.9);
  alpha += (1-lineA)*0.08;
  if(alpha<0) alpha=0;
  if(alpha>1) alpha=1;

  // soft round mint-white glow, about 120 px
  var size=120*pulse;
  ctx.globalAlpha=alpha;
  ctx.drawImage(sprites.heart, hx-size/2, hy-size/2, size, size);

  // white core, about 14 px
  var coreSize=14*pulse;
  ctx.globalAlpha=Math.min(1, alpha+0.15);
  ctx.drawImage(sprites.heartCore, hx-coreSize/2, hy-coreSize/2, coreSize, coreSize);

  // short uneven rays
  ctx.lineCap="round";
  for(var i=0;i<RAY_COUNT;i++){
    var ang=rayA[i] + 0.06*Math.sin(t*0.22+i);
    var inner=4*pulse;
    var outer=(rayL[i]*(0.65+0.45*Math.sin(t*rayF[i]+rayPh[i])))*pulse;
    var ca=Math.cos(ang), sa=Math.sin(ang);
    var a=rayAl[i]*(0.55+0.45*Math.sin(t*rayF[i]*0.8+rayPh[i]));
    if(a<0.01) continue;
    ctx.globalAlpha=a;
    ctx.lineWidth=rayW[i];
    ctx.strokeStyle=rayCore[i] ? "rgba(235,255,248,1)" : "rgba(150,235,190,1)";
    ctx.beginPath();
    ctx.moveTo(hx+ca*inner, hy+sa*inner);
    ctx.lineTo(hx+ca*outer, hy+sa*outer);
    ctx.stroke();
  }
}

function build(c, data){
  canvas=c;
  if(!canvas || !canvas.getContext) return;
  ctx=canvas.getContext("2d");
  if(!ctx) return;
  canvas.width=BASE_W;
  canvas.height=BASE_H;
  prepareItems(data);
  prepareSprites();
  prepareRandom();
  getShape("circle");
  ready=true;
  draw({t:0, item:{from:0,to:0,k:1}});
}

function draw(state){
  if(!ready || !ctx) return;
  state = state || {};
  var t=Number(state.t);
  if(!isFinite(t)) t=0;

  var it=normalizeItem(state.item);
  var fromShape=getShape(shapeNameFor(it.from));
  var toShape=(it.to===it.from) ? fromShape : getShape(shapeNameFor(it.to));
  var same=(fromShape===toShape);
  var k=it.k;

  var la=lineAlpha(k, same);
  var morphed=(!same && k>0.012 && k<0.988);
  if(morphed) computeMorph(fromShape,toShape,k);

  var curShape = same ? fromShape : (k<0.5 ? fromShape : toShape);

  ctx.clearRect(0,0,canvas.width,canvas.height);
  ctx.globalCompositeOperation="lighter";
  ctx.lineJoin="round";
  ctx.lineCap="round";

  drawDust(t);

  if(la>0.01){
    var lineShape = same ? fromShape : (k <= 0.5 ? fromShape : toShape);
    drawShapeLines(lineShape, la);
  }

  drawParticles(t, curShape, fromShape, toShape, k, morphed, la);
  drawCornerGlows(t, fromShape, toShape, k, morphed, la);
  drawHeart(t, fromShape, toShape, k, morphed, la);

  ctx.globalCompositeOperation="source-over";
  ctx.globalAlpha=1;
}

window.Light={
  build:build,
  draw:draw
};
})();
