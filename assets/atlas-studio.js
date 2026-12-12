import * as T from './vendor/three.module.min.js';
import {loadEncounter} from './semtoura-encounters.js';
import {specimenStudio,isSharedSpecimenTexture} from './semtoura-specimen-studio.js';

function dispose(group){
  const items=new Set();
  group.traverse(n=>{
    if(n.isInstancedMesh)items.add(n);
    if(n.geometry)items.add(n.geometry);
    if(n.material)for(const mat of [n.material].flat()){
      items.add(mat);
      for(const v of Object.values(mat))if(v?.isTexture&&!isSharedSpecimenTexture(v))items.add(v);
    }
  });
  for(const item of items)item.dispose();
  group.clear();
}
export function createStudio(canvas,gl){
  const renderer=new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  renderer.setClearColor(0,0);
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.02;
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,1,.02,130);
  scene.environment=specimenStudio();scene.environmentIntensity=.82;
  const rig=new T.Group();
  const key=new T.DirectionalLight(0xeafaff,3.1),rim=new T.DirectionalLight(0xffc692,2.1);
  key.position.set(-4,7,5);rim.position.set(4,2,-3);
  scene.add(key,rim,new T.HemisphereLight(0xcdefff,0x679bc4,1.1),rig);
  let width,height;
  function mount(build){
    dispose(rig);
    const item=build(),bounds=new T.Box3();
    for(const t of [0,.25,.5,.75,1]){
      item.update(t);item.object.updateMatrixWorld(true);bounds.expandByObject(item.object);
    }
    if(bounds.isEmpty())throw Error('No geometry');
    const holder=new T.Group();
    holder.position.copy(bounds.getCenter(new T.Vector3())).multiplyScalar(-1);
    holder.add(item.object);rig.add(holder);
    rig.scale.setScalar(2.25/bounds.getBoundingSphere(new T.Sphere()).radius);
    let previous=-1;
    return ({rot,tilt,scale,phase})=>{
      const w=canvas.parentElement.clientWidth,h=canvas.parentElement.clientHeight;
      if(!w||!h)return;
      if(w!==width||h!==height){
        width=w;height=h;
        renderer.setPixelRatio(Math.min(2.35,Math.max(1.6,devicePixelRatio),Math.sqrt(3500000/(w*h))));
        renderer.setSize(w,h,false);
      }
      if(previous!==phase){item.update(phase);previous=phase;}
      camera.aspect=w/h;
      const dist=8.25*Math.max(1,1.19/camera.aspect);
      camera.position.set(0,0,dist);
      camera.zoom=scale;camera.updateProjectionMatrix();
      rig.rotation.set(.42+tilt,-.52+rot+.22*phase,0,'XYZ');
      renderer.render(scene,camera);
    };
  }
  return {prepare:loadEncounter,mount};
}
