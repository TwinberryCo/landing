import * as T from 'three';
import colors from './colors.json';

// Analytic softboxes in view space give the nylon broad highlights and
// the silver a sharper reflection, without downloading a studio HDR file.
const vertexShader = `
varying vec3 normalV, pointV, local;
void main(){
  normalV = normalMatrix * normal;
  local = position;
  vec4 v = modelViewMatrix * vec4(position,1.);
  pointV = v.xyz;
  gl_Position = projectionMatrix * v;
}`;

const fragmentShader = `
varying vec3 normalV, pointV, local;
#ifdef SLS
  uniform mat3 normalMatrix;
  uniform highp sampler3D powder;
  uniform vec3 pigment;
#endif
float randomGrain(vec3 p) {
  vec3 q = fract(p * vec3(.1031,.11369,.13787));
  q += dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z)-.5;
}
float panel(vec3 r, vec3 axis, float size) {
  float d = max(0.,1.-dot(r,normalize(axis)));
  return exp(-d/size);
}
void main() {
  vec3 v = normalize(-pointV);
  vec3 n = normalize(normalV);
  if(dot(n,v)<0.) n=-n;
  #ifdef SLS
    // Sample a porous surface in part space. Rotate each gradient back
    // into the same basis as the mesh before perturbing the normal.
    mat3 axes = mat3(.36,.48,-.80, -.80,.60,0., .48,.64,.60);
    vec3 p = axes * local;
    vec4 fine = texture(powder, p / 3.4) - .5;
    vec4 grains = texture(powder, local / 8.2 + .37) - .5;
    vec4 clusters = texture(powder, p / 20.5 + .71, -.4) - .5;
    float footprint = max(length(dFdx(local)),length(dFdy(local)));
    float coarse = smoothstep(.045,.34,footprint);
    vec4 relief = fine + (.26+.92*coarse)*clusters;
    float height = relief.a + .93*grains.a;
    vec3 slope = normalMatrix * (relief.rgb * axes + .93*grains.rgb);
    vec3 micro = normalize(n - 1.85*(slope - n*dot(slope,n)));
  #endif
  vec3 r = reflect(-v,n);
  float edge = pow(1.-clamp(dot(n,v),0.,1.),4.);
  float key = panel(r,vec3(-.26,.94,.18),.22);
  float strip = panel(r,vec3(.9,.48,-.55),.09);
  float soft = panel(r,vec3(-1.,.1,.52),.14);
  float bounce = panel(r,vec3(0.,-.8,.6),.21);
  #ifdef LENS
    float light = smoothstep(.26,.31,r.x*.4+r.y);
    float alpha = .09+.105*light+.24*edge+.08*key;
    gl_FragColor = vec4(vec3(.90,.92,.94)+light*.10,alpha);
  #elif defined(INLAY)
    float grain = randomGrain(floor(local*35.))+.6*randomGrain(vec3(gl_FragCoord.xy,0.));
    float l = .72+.16*n.y+.09*soft+.24*key+.15*strip+.19*bounce+.065*grain;
    gl_FragColor = vec4(l,l,l*.987,1.);
  #else
    // A broad overhead light reveals the shoulders of the grains. Recessed
    // areas lose more light than the exposed powder peaks.
    vec3 light = normalize(vec3(-.23,.95,.25));
    float exposure = max(0.,dot(n,light));
    float reliefLight = dot(micro,light) - dot(n,light);
    float cavity = smoothstep(.03,.44,-height);
    float l = .128 + .377*exposure + .035*n.y;
    l += .05*strip + .038*soft + .032*bounce + .068*edge;
    l += .21*reliefLight + (.20+.07*exposure)*height - (.08+.08*exposure)*cavity;
    l += .055*exposure*smoothstep(.22,.52,fine.a);
    // Dye only the nylon, keeping the softbox reflections neutral.
    float lightLevel = .62 + .34*exposure + .22*height - .14*cavity;
    gl_FragColor = vec4(vec3(.012 + .74*l) + pigment*lightLevel,1.);
  #endif
}`;

function finish(defines={},transparent=false) {
  return new T.ShaderMaterial({vertexShader,fragmentShader,defines,
    transparent,depthWrite:!transparent,side:transparent?T.DoubleSide:T.FrontSide});
}

// A small repeatable volume avoids UV seams around the rims and hinges.
function slsNylon() {
  const size=64;
  const heights=new Uint8Array(size**3);
  const data=new Uint8Array(heights.length*4);
  let seed=12345;
  for (let i=0;i<heights.length;i++) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    heights[i]=seed>>>24;
  }
  // Store the central differences of the same height field in RGB and
  // the height in alpha. Wrap neighbours at all six faces of the volume.
  const mask=size-1;
  const at=(x,y,z)=>heights[(x&mask)+size*((y&mask)+size*(z&mask))];
  for(let z=0;z<size;z++) for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const i=4*(x+size*(y+size*z));
    data[i]=(255+at(x+1,y,z)-at(x-1,y,z))/2;
    data[i+1]=(255+at(x,y+1,z)-at(x,y-1,z))/2;
    data[i+2]=(255+at(x,y,z+1)-at(x,y,z-1))/2;
    data[i+3]=at(x,y,z);
  }
  const powder=new T.Data3DTexture(data,size,size,size);
  powder.wrapS=powder.wrapT=powder.wrapR=T.RepeatWrapping;
  powder.magFilter=T.LinearFilter;
  powder.minFilter=T.LinearMipmapLinearFilter;
  powder.generateMipmaps=true;
  powder.needsUpdate=true;
  const material=finish({SLS:1});
  material.uniforms.powder={value:powder};
  material.uniforms.pigment={value:new T.Color(0,0,0)};
  return material;
}

export function studio(canvas) {
  const renderer = new T.WebGLRenderer({canvas,antialias:true,alpha:true});
  renderer.setClearColor(0x000000,0);
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(18,1,1,1800);
  const materials = {
    black:slsNylon(),silver:finish({INLAY:1}),glass:finish({LENS:1},true),
    joint:new T.MeshStandardMaterial({color:0x101010,roughness:.48})
  };
  scene.add(new T.HemisphereLight(0xffffff,0xaaaabb,2.4));

  // Contact shadows follow the projected frame and ear tips. Their spread
  // increases with distance from the table. Fade out below the horizon.
  const floor = document.createElement('canvas');
  floor.width=floor.height=768;
  const ctx=floor.getContext('2d');
  const shadow = new T.CanvasTexture(floor);
  shadow.colorSpace=T.SRGBColorSpace;
  shadow.generateMipmaps=false;
  shadow.minFilter=T.LinearFilter;
  const background = new T.Scene();
  const screen = new T.OrthographicCamera(-1,1,1,-1,0,2);
  const plane = new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map:shadow}));
  plane.position.z=-1;
  background.add(plane);
  renderer.autoClear=false;

  function shade(frame,angle,span,ground) {
    ctx.clearRect(0,0,768,768);
    const gradient=ctx.createRadialGradient(330,310,15,384,384,550);
    gradient.addColorStop(0,'#e9e9e9');
    gradient.addColorStop(1,'#dadada');
    ctx.fillStyle=gradient;
    ctx.fillRect(0,0,768,768);
    const fade=T.MathUtils.smoothstep(angle,-.02,.055);
    if(fade>0) {
      function spot(point,w,h,opacity) {
        point.y=ground;
        point=point.clone().project(camera);
        ctx.save();
        ctx.translate(384*(1+point.x),384*(1-point.y));
        ctx.scale(768*w/span,768*h/span);
        const g=ctx.createRadialGradient(0,0,0,0,0,1);
        g.addColorStop(0,'rgba(0,0,0,'+fade*opacity+')');
        g.addColorStop(.4,'rgba(0,0,0,'+fade*opacity*.45+')');
        g.addColorStop(1,'rgba(0,0,0,0)');
        ctx.fillStyle=g;
        ctx.fillRect(-1,-1,2,2);
        ctx.restore();
      }
      const elevation=Math.sin(angle);
      for (const side of [-1,1]) {
        const rim=new T.Vector3(side*35,ground,0);
        spot(rim,47,5+29*elevation,.16);
        spot(rim,24,2.8+9*elevation,.22);
        spot(rim,12,.84+4*elevation,.48);
      }
      for(const hinge of frame.hinges) {
        const tip=hinge.localToWorld(new T.Vector3(-7,-frame.drop,-124));
        const gap=Math.max(0,tip.y-ground-2.8);
        spot(tip,20+gap,4+gap*.6,.16);
        spot(tip,7+gap,.9+elevation*5+gap,.44/(1+gap));
        spot(hinge.localToWorld(new T.Vector3(1,0,-66)),63,14+23*elevation,.066);
      }
    }
    shadow.needsUpdate=true;
  }

  function render(frame,size,yaw,pitch,zoom,center,span,farTemple) {
    if(canvas.width!==size) renderer.setSize(size,size,false);
    const radius=span/(2*Math.tan(Math.PI/20));
    camera.fov=18;
    camera.zoom=zoom;
    camera.position.setFromSphericalCoords(radius,Math.PI/2-pitch,yaw).add(center);
    camera.lookAt(center);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    frame.updateMatrixWorld(true);
    shade(frame,pitch,span/zoom,frame.ground);
    // In macro photos the opposite temple lies well outside the focal
    // plane. Project it onto the backdrop before rendering the near parts.
    if (farTemple) {
      farTemple.traverse(part=>part.layers.set(1));
      camera.layers.set(1);
      renderer.clear();
      renderer.render(scene,camera);
      ctx.save();
      ctx.filter='blur(48px)';
      ctx.drawImage(canvas,0,0,floor.width,floor.height);
      ctx.restore();
      camera.layers.set(0);
    }
    renderer.clear();
    renderer.render(background,screen);
    renderer.clearDepth();
    renderer.render(scene,camera);
    if (farTemple) farTemple.traverse(part=>part.layers.set(0));
  }
  function setColor(id='black') {
    // The shader writes display values directly, as do the swatches.
    materials.black.uniforms.pigment.value
      .setStyle(colors[id].hex,T.LinearSRGBColorSpace).addScalar(-34/255);
  }
  return {scene,materials,render,setColor};
}
