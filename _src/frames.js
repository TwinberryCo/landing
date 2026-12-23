// Bundle from the repository root with three@0.180.0 and esbuild@0.25.10:
// esbuild _src/frames.js --bundle --minify --global-name=Twinberry3D --outfile=js/frames.min.js
// Trim trailing whitespace in Three.js shader strings for git diff --check:
// sed -i 's/[[:blank:]]*$//' js/frames.min.js
import * as T from 'three';
import {build} from './eyewear.js';
import {studio} from './studio.js';

// Sample the actual silhouettes, not the corners of a box enclosing the
// extended temples. This also keeps the frame centred as each arm folds.
function silhouette(frame) {
  const samples=[];
  frame.traverse(part=>{
    if (!part.isMesh) return;
    const points=part.geometry.attributes.position;
    const stride=Math.max(1,Math.floor(points.count/450));
    const local=[];
    for (let i=0;i<points.count;i+=stride) local.push(new T.Vector3().fromBufferAttribute(points,i));
    samples.push({part,local});
  });
  const point=new T.Vector3(), bounds=new T.Box3(), basis=new T.Matrix4(), matrix=new T.Matrix4();
  return (yaw,pitch)=>{
    frame.updateMatrixWorld(true);
    basis.makeRotationFromEuler(new T.Euler(pitch,-yaw,0,'XYZ'));
    bounds.makeEmpty();
    for(const {part,local} of samples) {
      matrix.multiplyMatrices(basis,part.matrixWorld);
      for(const v of local) bounds.expandByPoint(point.copy(v).applyMatrix4(matrix));
    }
    const size=bounds.getSize(new T.Vector3());
    const center=bounds.getCenter(new T.Vector3()).applyMatrix4(basis.transpose());
    return {center,span:Math.max(size.x*1.22,size.y*1.75,119)};
  };
}

export function create(canvas) {
  const {scene,materials,render,setColor}=studio(canvas);
  const models=new Map();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let current, yaw, pitch, zoom, request, progress=0, target=0, previous=0;

  function reset() { yaw=.71; pitch=.36; zoom=1; draw(); }
  function draw() {
    if (!request) request=requestAnimationFrame(paint);
  }
  function paint(now) {
    request=0;
    if (!current || !canvas.clientWidth) return;
    const delta=target-progress;
    if (delta) {
      const dt=previous?Math.min(now-previous,80):16;
      previous=now;
      progress+=Math.sign(delta)*Math.min(Math.abs(delta),dt/1450);
      if (reduced.matches || Math.abs(target-progress)<.0001) progress=target;
    }
    const {frame,fit}=current;
    frame.fold(progress);
    // Raise the viewpoint during folding so both pivots remain visible.
    const tilt=T.MathUtils.clamp(pitch+.48*T.MathUtils.smoothstep(progress,0,1),-1.54,1.54);
    const {center,span}=fit(yaw,tilt);
    const size=Math.min(1600,Math.round(canvas.clientWidth*devicePixelRatio));
    render(frame,size,yaw,tilt,zoom,center,span);
    if (progress!==target) draw();
    else previous=0;
  }
  function changeZoom(factor) {
    zoom=T.MathUtils.clamp(zoom*factor,.75,2.5);
    draw();
  }
  function rotate(x,y) {
    yaw+=x;
    const offset=.48*T.MathUtils.smoothstep(progress,0,1);
    pitch=T.MathUtils.clamp(pitch+offset-y,-1.54,1.54)-offset;
    draw();
  }
  let drag;
  canvas.addEventListener('pointerdown', e=>{
    if (!e.isPrimary) return;
    canvas.setPointerCapture(e.pointerId);
    drag=e;
  });
  canvas.addEventListener('lostpointercapture', ()=>{ drag=null; });
  canvas.addEventListener('pointermove', e=>{
    if (drag?.pointerId!==e.pointerId) return;
    const scale=5/canvas.clientWidth;
    rotate((drag.clientX-e.clientX)*scale,(drag.clientY-e.clientY)*scale);
    drag=e;
  });
  canvas.addEventListener('keydown', e=>{
    const actions={
      ArrowLeft: ()=>rotate(.14,0), ArrowRight: ()=>rotate(-.14,0),
      ArrowUp: ()=>rotate(0,.14), ArrowDown: ()=>rotate(0,-.14),
      '+': ()=>changeZoom(1.2), '-': ()=>changeZoom(1/1.2), Home: reset
    };
    if (Object.hasOwn(actions,e.key)) { e.preventDefault(); actions[e.key](); }
  });
  new ResizeObserver(draw).observe(canvas);
  reset();
  return {
    show(type,color) {
      setColor(color);
      if (current) scene.remove(current.frame);
      if (!models.has(type)) {
        const frame=build(type,materials);
        models.set(type,{frame,fit:silhouette(frame)});
      }
      current=models.get(type);
      scene.add(current.frame);
      draw();
    },
    setClosed(closed) {
      target=closed?1:0;
      previous=0;
      draw();
    },
    reset,changeZoom
  };
}
