// Offline gallery renders. Use the same geometry and lighting as the viewer.
import {Vector3} from 'three';
import {studio} from './studio.js';
import {build} from './eyewear.js';

const canvas=document.createElement('canvas');
document.body.appendChild(canvas);
const {scene,materials,render,setColor}=studio(canvas);
let frame;
window.preview=(model,view,size=1800,step=.24,color='black')=>{
  setColor(color);
  if(frame?.name!==model) {
    if(frame) {
      scene.remove(frame);
      frame.traverse(part=>part.geometry?.dispose());
    }
    frame=build(model,materials,step);
    frame.name=model;
    scene.add(frame);
  }
  const hingeY=frame.hinges[0].position.y;
  const [yaw,pitch,x,y,z,span,fold]=[
    [0,4,0,0,0,172,0],
    [37,18,0,-1,-64,214,0],
    [76,6,0,0,-68,205,0],
    [56,23,64,hingeY+1,-6,44,0],
    [146,37,0,0,-12,188,1],
    [32,28,0,0,-40,228,.6],
    [-52,23,-66.5,hingeY+3,-2,59,0]
  ][view];
  frame.fold(fold);
  const farTemple=view===3 ? frame.hinges[0] : view===6 ? frame.hinges[1] : null;
  render(frame,size,yaw*Math.PI/180,pitch*Math.PI/180,1,new Vector3(x,y,z),span,farTemple);
};
