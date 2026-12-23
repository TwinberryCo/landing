// Surface nets for the continuous, filleted front. The field is sampled on
// parallel slices. One vertex per crossing cell keeps the mesh indexed.
import {BufferGeometry, Float32BufferAttribute} from 'three';

export function shell(step, profile, field) {
  const nx = Math.ceil(146/step)+1, ny = Math.ceil(76/step)+1;
  const slice = nx*ny;
  const distances = new Float32Array(slice*2);
  const cells = new Uint32Array(slice*2);
  const vertices = [], normals = [], triangles = [];
  const corners = new Float32Array(8);
  const indices = [1,nx,slice];
  const sections = [];
  for (let j=0; j<ny; j++) for (let i=0; i<nx; i++) {
    sections.push(profile(i*step-73,j*step-38));
  }
  for (let layer=0; layer*step<21; layer++) {
    const z = layer*step-17;
    const base = (layer%2)*slice;
    const dz = base ? slice : -slice;
    indices[2] = dz;
    for (let i=0; i<slice; i++) distances[base+i]=field(sections[i],z);
    if (!layer) continue;
    for (let j=1; j<ny; j++) for (let i=1; i<nx; i++) {
      const k = base+j*nx+i;
      const a = distances[k];
      if (Math.abs(a)>2.1*step) continue;
      let mask=0;
      for (let c=0; c<8; c++) {
        const d=distances[k-(c&1)-(c&2 ? nx:0)-(c&4 ? dz:0)];
        corners[c]=d;
        if (d<0) mask |= 1<<c;
      }
      if (!mask || mask===255) continue;
      let x=0,y=0,h=0,count=0;
      for (let c=0;c<8;c++) for (let axis=1;axis<=4;axis*=2) {
        if (c&axis) continue;
        const u=corners[c],v=corners[c+axis];
        if ((u<0)===(v<0)) continue;
        const t=u/(u-v);
        x+=axis===1?t:c&1;
        y+=axis===2?t:(c>>1)&1;
        h+=axis===4?t:c>>2;
        count++;
      }
      const id=cells[k]=vertices.length/3;
      vertices.push((i-x/count)*step-73,(j-y/count)*step-38,z-h*step/count);
      const [A,B,C,D,E,F,G,H]=corners;
      const dx=A-B+C-D+E-F+G-H,dy=A+B-C-D+E+F-G-H,dh=A+B+C+D-E-F-G-H;
      const len=Math.hypot(dx,dy,dh)||1;
      normals.push(dx/len,dy/len,dh/len);
      // The four cells touching each crossing edge form a quad.
      for (let axis=0;axis<3;axis++) {
        if ((corners[7]<0)===(corners[7^(1<<axis)]<0)) continue;
        const p=indices[(axis+1)%3],q=indices[(axis+2)%3];
        const b=cells[k-p],c=cells[k-p-q],d=cells[k-q];
        if (corners[7]<0) triangles.push(id,b,c,id,c,d);
        else triangles.push(id,d,c,id,c,b);
      }
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(vertices,3));
  geo.setAttribute('normal',new Float32BufferAttribute(normals,3));
  geo.setIndex(triangles);
  return geo;
}
