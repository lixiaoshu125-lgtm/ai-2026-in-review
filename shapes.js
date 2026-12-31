(function(){
var S = window.SHAPES || (window.SHAPES = {});

function arcPoints(cx,cy,r,a0,a1,per){
  var pts=[], i, a;
  for(i=0;i<=per;i++){
    a=a0+(a1-a0)*(i/per);
    pts.push([cx+Math.cos(a)*r, cy+Math.sin(a)*r]);
  }
  return pts;
}

function roundedRect(x0,y0,x1,y1,r,per){
  var pts=[];
  append(pts, arcPoints(x1-r,y0+r,r,-Math.PI/2,0,per), false);
  append(pts, arcPoints(x1-r,y1-r,r,0,Math.PI/2,per), true);
  append(pts, arcPoints(x0+r,y1-r,r,Math.PI/2,Math.PI,per), true);
  append(pts, arcPoints(x0+r,y0+r,r,Math.PI,Math.PI*1.5,per), true);
  pts.push(pts[0]);
  return pts;
}

function append(dst, pts, skipFirst){
  var i;
  for(i=skipFirst?1:0; i<pts.length; i++) dst.push(pts[i]);
}

var arrow=[];
arrow.push([0.08,0.40]);
arrow.push([0.60,0.40]);
arrow.push([0.60,0.20]);
arrow.push([0.94,0.50]);
arrow.push([0.60,0.80]);
arrow.push([0.60,0.60]);
arrow.push([0.08,0.60]);
arrow.push([0.08,0.40]);

var bolt=[];
bolt.push([0.64,0.06]);
bolt.push([0.26,0.54]);
bolt.push([0.48,0.54]);
bolt.push([0.30,0.94]);
bolt.push([0.76,0.44]);
bolt.push([0.54,0.44]);
bolt.push([0.82,0.06]);
bolt.pop();
bolt.push([0.64,0.06]);

var lockBody=roundedRect(0.24,0.46,0.76,0.92,0.06,8);
var lockShackle=[];
lockShackle.push([0.34,0.42]);
lockShackle.push([0.34,0.26]);
append(lockShackle, arcPoints(0.52,0.26,0.18,Math.PI,Math.PI*2,16), true);
lockShackle.push([0.70,0.38]);

var robotHead=roundedRect(0.24,0.20,0.76,0.92,0.10,10);
var robotAnt=[[0.30,0.05],[0.40,0.18],[0.60,0.18],[0.70,0.05]];
var eyeL=arcPoints(0.40,0.46,0.055,0,Math.PI*2,14);
eyeL.push(eyeL[0]);
var eyeR=arcPoints(0.60,0.46,0.055,0,Math.PI*2,14);
eyeR.push(eyeR[0]);

var phone=roundedRect(0.34,0.06,0.66,0.94,0.07,8);
var phoneSpeaker=[[0.44,0.14],[0.56,0.14]];

S.open={
  lines:[lockBody, lockShackle],
  heart:[0.24,0.46],
  glow:[[0.70,0.38],[0.76,0.92],[0.24,0.92]]
};

S.agents={
  lines:[arrow],
  heart:[0.94,0.50],
  glow:[[0.08,0.40],[0.08,0.60],[0.60,0.20]]
};

S.embodied={
  lines:[robotHead, robotAnt, eyeL, eyeR],
  heart:[0.50,0.56],
  glow:[[0.30,0.05],[0.70,0.05],[0.24,0.92]]
};

S.device={
  lines:[phone, phoneSpeaker],
  heart:[0.34,0.06],
  glow:[[0.66,0.94],[0.34,0.94],[0.66,0.06]]
};

S.other={
  lines:[bolt],
  heart:[0.48,0.54],
  glow:[[0.64,0.06],[0.30,0.94],[0.82,0.06]]
};
})();
