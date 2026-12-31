(function(){
var S = window.SHAPES || (window.SHAPES = {});

function bowl(cx,cy,r,steps){
  var pts=[], i, a;
  for(i=0;i<=steps;i++){
    a = (i/steps)*Math.PI;
    pts.push([cx+Math.cos(a)*r, cy+Math.sin(a)*r]);
  }
  return pts;
}

function append(dst, pts, skipFirst){
  var i;
  for(i=skipFirst?1:0; i<pts.length; i++) dst.push(pts[i]);
}

function arcThrough(p0, p1, sagitta, per){
  var PI2 = Math.PI * 2;
  var dx = p1[0] - p0[0];
  var dy = p1[1] - p0[1];
  var d = Math.sqrt(dx*dx + dy*dy);
  var nx = -dy / d;
  var ny = dx / d;
  var mx = (p0[0] + p1[0]) / 2;
  var my = (p0[1] + p1[1]) / 2;
  var r = (d*d + 4*sagitta*sagitta) / (8*sagitta);
  var cx = mx - nx * (r - sagitta);
  var cy = my - ny * (r - sagitta);

  function norm(x){
    x = x % PI2;
    if(x < 0) x += PI2;
    return x;
  }

  var a0 = Math.atan2(p0[1] - cy, p0[0] - cx);
  var a1 = Math.atan2(p1[1] - cy, p1[0] - cx);
  var aT = Math.atan2(ny, nx);
  var eInc = norm(a1 - a0);
  var eDec = norm(a0 - a1);
  var a1u;
  if(norm(aT - a0) <= eInc) a1u = a0 + eInc;
  else a1u = a0 - eDec;

  var pts = [];
  var i, a;
  for(i=0;i<=per;i++){
    a = a0 + (a1u - a0) * (i / per);
    pts.push([cx + Math.cos(a)*r, cy + Math.sin(a)*r]);
  }
  pts[0] = [p0[0], p0[1]];
  pts[pts.length-1] = [p1[0], p1[1]];
  return pts;
}

var cloudLine = [];
var L = [0.16, 0.74];
var R = [0.84, 0.74];
var A = [0.66, 0.34];
var B = [0.34, 0.34];
var i;

for(i=0;i<=14;i++){
  cloudLine.push([L[0] + (R[0] - L[0]) * (i / 14), L[1]]);
}
append(cloudLine, arcThrough(R, A, 0.16, 12), true);
append(cloudLine, arcThrough(A, B, 0.30, 20), true);
append(cloudLine, arcThrough(B, L, 0.16, 12), true);

S.own1 = {
  lines: [cloudLine],
  heart: [0.50, 0.04],
  glow: [[0.22, 0.44], [0.50, 0.12], [0.80, 0.46]]
};

var bar1 = [[0.16,0.82],[0.32,0.82],[0.32,0.62],[0.16,0.62],[0.16,0.82]];
var bar2 = [[0.42,0.82],[0.58,0.82],[0.58,0.42],[0.42,0.42],[0.42,0.82]];
var bar3 = [[0.68,0.82],[0.84,0.82],[0.84,0.22],[0.68,0.22],[0.68,0.82]];
var base = [[0.10,0.86],[0.90,0.86]];

var post = [[0.34,0.92],[0.66,0.92],[0.50,0.92],[0.50,0.24]];
var beam = [[0.14,0.34],[0.86,0.30]];
var panL = bowl(0.20,0.34,0.12,12);
var panR = bowl(0.80,0.30,0.12,12);

S.own2 = {
  lines: [base, bar1, bar2, bar3],
  heart: [0.76,0.26],
  glow: [[0.24,0.62],[0.50,0.42],[0.76,0.22]]
};

S.own3 = {
  lines: [post, beam, panL, panR],
  heart: [0.50,0.30],
  glow: [[0.20,0.46],[0.80,0.42],[0.50,0.24]]
};
})();
