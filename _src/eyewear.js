// Display proportions in mm, not manufacturing dimensions. The same parts
// are used for stills and live interaction. Front in XY, temples along -Z.
import * as T from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { shell } from './shell.js';

const heights = {O: 3, T: 3, P: 18.5, F: 16.5, M: 12.2};
const {abs, min, max, sqrt, cos, sin, PI} = Math;
const axis = 15.5;
const width = 4.8;
const height = 6.2;

function rect(x,y,w,h,r) {
  const path = new T.Shape();
  const a = x-w/2, b = y-h/2, c = a+w, d = b+h;
  path.moveTo(a+r,b);
  path.lineTo(c-r,b); path.quadraticCurveTo(c,b,c,b+r);
  path.lineTo(c,d-r); path.quadraticCurveTo(c,d,c-r,d);
  path.lineTo(a+r,d); path.quadraticCurveTo(a,d,a,d-r);
  path.lineTo(a,b+r); path.quadraticCurveTo(a,b,a+r,b);
  return path;
}

function circle(x,y,r) {
  const path = new T.Shape();
  path.absarc(x,y,r,0,2*PI,false);
  return path;
}

function lensShape(type,side) {
  if (type==='O') return circle(33.5,0,22.7);
  if (type==='T') return side<0 ? circle(35,0,22) : rect(35,0,44,44,10);
  const lens = new T.Shape();
  if (type==='M') {
    lens.moveTo(9,8);
    lens.bezierCurveTo(8.7,13,13,14.4,21,15.2);
    lens.bezierCurveTo(33,16.6,49,15.5,56,14.1);
    lens.bezierCurveTo(61.6,13,63.4,11.3,63,4);
    lens.bezierCurveTo(62.5,-8.5,61.3,-13.6,55,-14.9);
    lens.bezierCurveTo(45,-16.9,27,-16.7,19,-14.2);
    lens.bezierCurveTo(15,-13,13.2,-7,11.5,-1.2);
    lens.bezierCurveTo(10.3,3,9,5.6,9,8);
  } else if (type==='P') {
    lens.moveTo(11,7);
    lens.bezierCurveTo(10,18,24,22,39,22);
    lens.bezierCurveTo(58,22,62,15,61,3);
    lens.bezierCurveTo(60,-14,54,-22,37,-22);
    lens.bezierCurveTo(21,-22,13,-12,11,7);
  } else {
    lens.moveTo(10,6);
    lens.bezierCurveTo(8,19,45,24,57,16);
    lens.bezierCurveTo(66,10,57,-22,36,-22);
    lens.bezierCurveTo(20,-22,12,-14,10,6);
  }
  return lens;
}

// Signed distance to a curved profile, sampled only once per XY grid point.
function outline(path) {
  const pts=path.getPoints(32);
  const edges=[];
  for (let i=1;i<pts.length;i++) {
    const {x,y}=pts[i-1], dx=pts[i].x-x,dy=pts[i].y-y;
    if (dx*dx+dy*dy>1e-10) edges.push({x,y,dx,dy,inv:1/(dx*dx+dy*dy)});
  }
  return (x,y)=>{
    let d=1e6,inside=false;
    for (const e of edges) {
      const px=x-e.x,py=y-e.y;
      if ((py>0)!==(py>e.dy) && px<py*e.dx/e.dy) inside=!inside;
      const t=max(0,min(1,(px*e.dx+py*e.dy)*e.inv));
      const u=px-t*e.dx,v=py-t*e.dy;
      d=min(d,u*u+v*v);
    }
    return (inside?-1:1)*sqrt(d);
  };
}

function rounded(a,b,r) {
  const x=max(a+r,0),y=max(b+r,0);
  return min(0,max(a,b)+r)+sqrt(x*x+y*y)-r;
}
function blend(a,b,r) {
  const h=max(r-abs(a-b),0);
  return min(a,b)-.25*h*h/r;
}

function outerProfile(type) {
  if (type==='O'||type==='T') return null;
  const p=new T.Shape();
  if (type==='M') {
    // Draw the bridge and brow as one contour. Extend past the mirror
    // plane so the closing edge stays outside the sampled half.
    p.moveTo(-4,14.1);
    p.lineTo(0,14.1);
    p.bezierCurveTo(8,14.1,13,16,24,17.4);
    p.bezierCurveTo(40,19.5,55,17.4,66,15.4);
    p.bezierCurveTo(69.7,14.8,70,14.5,70,13);
    p.lineTo(70,11.2);
    p.bezierCurveTo(70,9,67.5,10,66.8,6.8);
    p.bezierCurveTo(65,-2,66,-13.8,59,-16.2);
    p.bezierCurveTo(50,-19.3,28,-19,18,-16.2);
    p.bezierCurveTo(13,-14.8,10.5,-7,8.2,0);
    p.bezierCurveTo(7,4,5.8,6,5.8,9);
    p.bezierCurveTo(5.8,10.8,3.8,11,0,11);
    p.lineTo(-4,11);
    p.closePath();
  } else if (type==='P') {
    // Keep a continuous rounded surround on all four sides of each inlay.
    // The endpiece is part of this outline, including the lower return.
    p.moveTo(7,8);
    p.bezierCurveTo(8,21,25,27.7,64,22.9);
    p.bezierCurveTo(68,22.4,70,22.8,70,20);
    p.lineTo(70,17);
    p.bezierCurveTo(70,13.4,66.4,15.2,65,12);
    p.bezierCurveTo(61.5,4,67,-25.5,37,-25.5);
    p.bezierCurveTo(16,-25.5,10,-10,7,8);
  } else {
    p.moveTo(6,7);
    p.bezierCurveTo(12,18,31,31,64,21.3);
    // Continue the brow tangent into the rounded endpiece.
    p.bezierCurveTo(68,20.12,70,19.8,70,17.9);
    p.lineTo(70,15.1);
    p.bezierCurveTo(70,12.9,66.9,13.42,65.3,11.4);
    p.bezierCurveTo(61.5,6.6,63,-25.5,36,-25.5);
    p.bezierCurveTo(17,-25.5,10,-14,6,7);
  }
  return outline(p);
}

function front(type,step) {
  const outer=outerProfile(type);
  const aperture=outer ? outline(lensShape(type,1)) : null;
  const hingeY=heights[type];
  const bridgeY=type==='O'?7:8;
  function profile(sx,y) {
    const x=abs(sx), h=abs(y-hingeY)-height/2;
    let rim,hole;
    if (type==='O') {
      const radius=Math.hypot(x-33.5,y);
      rim=radius-26.1;
      hole=radius-22.7;
    } else if (type==='T') {
      if (sx<0) {
        const radius=Math.hypot(x-35,y);
        rim=radius-27;
        hole=radius-22;
      } else {
        const u=abs(x-35),v=abs(y);
        rim=rounded(u-27,v-27,13);
        hole=rounded(u-22,v-22,9);
      }
    } else {
      rim=outer(x,y);
      hole=aperture(x,y);
    }
    if (type!=='M') {
      const bridge=rounded(x-12,abs(y-bridgeY+.017*x*x)-2.15,1);
      rim=blend(rim,bridge,3);
    }
    // P, F and M already include the endpieces in their outer profiles.
    if (type==='O'||type==='T') {
      const lug=rounded(abs(x-64)-6,h,1.25);
      rim=blend(rim,lug,min(3.2,max(.001,69-x)));
    }
    return {x,h,edge:max(rim,-hole),hole};
  }
  function field({x,h,edge,hole},z) {
    if (x<62 || h>3) return rounded(edge,abs(z)-2.4,.74);
    // Return the same continuous surface around the corner, without a
    // second seam. The bar ends only at the pivot behind the silver inlay.
    const back=blend(-z-2.4,max(70-width-x,h-1),2.4);
    const depth=max(z-2.4,back,-z-axis+.28);
    const t=T.MathUtils.smoothstep(-z,1,5)*T.MathUtils.smoothstep(x,62,65.2)
      *(1-T.MathUtils.smoothstep(h,0,3));
    const wall=edge*(1-t)+rounded(x-70,h,1.12)*t;
    return rounded(max(wall,-hole),depth,.74);
  }
  return shell(step,profile,field);
}

function relief(parent,path,material,depth,bevel,z) {
  const g=new T.ExtrudeGeometry(path,{depth,bevelThickness:bevel,bevelSize:bevel,bevelSegments:3,curveSegments:48});
  g.deleteAttribute('normal');
  g.deleteAttribute('uv');
  const geo=mergeVertices(g);
  geo.computeVertexNormals();
  const mesh=new T.Mesh(geo,material);
  mesh.position.z=z;
  parent.add(mesh);
  return mesh;
}

function inlay(half,side,y,silver) {
  const logo=new T.Group();
  logo.rotation.y=PI/2;
  logo.position.set(70,y,-7.2);
  logo.scale.x=side;
  half.add(logo);
  const ring=circle(-1.91,0,1.62);
  ring.holes.push(circle(-1.91,0,1.14));
  const box=rect(1.91,0,3.2,3.2,.86);
  box.holes.push(rect(1.91,0,2.27,2.27,.45));
  for (const path of [ring,box]) relief(logo,path,silver,.07,.02,-.015);
  for (const dir of [-1,1]) {
    const tip=relief(logo,rect(0,0,1,.43,.09),silver,.07,.018,-.015);
    tip.rotation.z=dir*PI/4;
    tip.position.set(dir*3.34,1.46,-.015);
  }
}

// A slightly convex clear lens. Radial tessellation keeps highlights smooth.
function lensGeometry(path) {
  const points=path.getSpacedPoints(128).slice(0,-1);
  const xyz=[],idx=[];
  const n=points.length;
  for (let i=0;i<=12;i++) {
    const t=i/12;
    for (let j=0;j<n;j++) {
      const x=35+(points[j].x-35)*t,y=points[j].y*t;
      xyz.push(x,y,1.4-((x-35)**2+y*y)/410);
      if (i===0) continue;
      const a=i*n+j,b=i*n+(j+1)%n;
      idx.push(a-n,a,b,b,b-n,a-n);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setIndex(idx);
  const normals=[];
  for(let i=0;i<xyz.length;i+=3) normals.push((xyz[i]-35)/205,xyz[i+1]/205,1);
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  return geo;
}

// Sweep soft rectangular sections around the ear and close each end with
// a rounded cap. Local origin is the inner edge of the hinge.
function temple(type) {
  const drop=type==='M'?27.7:heights[type]+(type==='T'?24:22.6);
  const curve=new T.CatmullRomCurve3([
    [2,0,-.35],[2,0,-37],[1.5,0,-72],[-.5,-1,-89],
    [-2.5,-drop*.22,-99],[-5,-drop*.68,-112],[-7,-drop,-124]
  ].map(p=>new T.Vector3(...p)));
  const xyz=[],indices=[];
  const section=rect(0,0,width,height,1.12).getSpacedPoints(48);
  section.pop();
  const n=section.length;
  const tangent=new T.Vector3(),right=new T.Vector3(),up=new T.Vector3();
  const vertical=new T.Vector3(0,1,0);
  function slice(t,shift,scale) {
    const center=curve.getPoint(t);
    curve.getTangent(t,tangent);
    center.addScaledVector(tangent,shift);
    right.crossVectors(tangent,vertical).normalize();
    up.crossVectors(right,tangent).normalize();
    const base=xyz.length/3;
    const slim=T.MathUtils.smoothstep(t,.14,.56);
    const end=T.MathUtils.smoothstep(t,.62,.94);
    const thick=1-(type==='O' ? .12 : .29)*slim+.18*end;
    section.forEach((v,j)=>{
      // Progressively oval section at the ear, rather than a cut-off bar.
      const round=T.MathUtils.lerp(1,1/Math.hypot(v.x/(width/2),v.y/(height/2)),end);
      const p=center.clone().addScaledVector(right,v.x*round*scale*(1-.2*slim))
        .addScaledVector(up,v.y*round*scale*thick);
      xyz.push(p.x,p.y,p.z);
      if (!base) return;
      const a=base+j,b=base+(j+1)%n;
      indices.push(a-n,a,b,b,b-n,a-n);
    });
  }
  for (let i=0;i<5;i++) {
    const a=PI*.5*(1-i/5);
    slice(0,.55*(1-sin(a)),1-.2*(1-cos(a)));
  }
  for(let i=0;i<=80;i++) slice(i/80,.55*(1-i/80),1);
  for(let i=1;i<=10;i++) slice(1,3.25*sin(i*PI/20),cos(i*PI/20));
  for(let i=1;i<n-1;i++) indices.push(0,i,i+1);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function build(type,materials,step=.42) {
  const {black,silver,glass,joint}=materials;
  const frame=new T.Group();
  const y=heights[type];
  frame.add(new T.Mesh(front(type,step),black));
  const bar=temple(type);
  const hinges=[];
  for (const side of [-1,1]) {
    const half=new T.Group();
    half.scale.x=side;
    frame.add(half);
    half.add(new T.Mesh(lensGeometry(lensShape(type,side)),glass));
    if(type==='P') relief(half,rect(66.2,y,2.7,3.8,.53),silver,.13,.06,2.34);
    inlay(half,side,y,silver);
    const hinge=new T.Group();
    hinge.position.set(65.6,y,-axis);
    const pin=new T.Mesh(new T.CylinderGeometry(.96,.96,5.25,24),joint);
    pin.position.copy(hinge.position);
    half.add(pin,hinge);
    const spacer=new T.Mesh(new T.BoxGeometry(3.9,5.25,1.8),joint);
    spacer.position.set(2,0,0);
    hinge.add(spacer,new T.Mesh(bar,black));
    hinges.push(hinge);
  }
  // Fold one temple before the other, leaving room for the second
  // temple to rest over the first. Opening reverses the sequence.
  frame.hinges=hinges;
  frame.ground=type==='M'?-18.3:type==="T"?-27:type==="O"?-26.1:-25.5;
  frame.drop=type==='M'?27.7:type==="T"||type==="O"?25:32;
  frame.fold = t=>{
    hinges[0].rotation.y=PI*.5*T.MathUtils.smoothstep(t,0,.54);
    hinges[1].rotation.y=PI*.448*T.MathUtils.smoothstep(t,.46,1);
  };
  return frame;
}
