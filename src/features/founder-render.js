import * as T from './vendor/three.module.min.js';

// The same orthographic camera, vertex colours and studio lights drive both
// paths. All colours are authored in display space.
export const ink=new T.ShaderMaterial({
  vertexShader:`
    attribute vec4 paint;
    varying vec3 direction;
    varying vec4 tint;
    void main(){
      tint=paint;
      direction=normalMatrix*normal;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
  fragmentShader:`
    varying vec3 direction;
    varying vec4 tint;
    void main(){
      vec3 n=normalize(direction);
      float key=clamp(.52+.48*dot(n,vec3(-.53,.65,.54)),0.,1.);
      float rim=pow(max(0.,dot(n,vec3(.83,.42,-.36))),2.);
      float glint=pow(max(0.,dot(n,vec3(-.30,.37,.878))),22.);
      float k=.42+.75*key;
      vec3 c=tint.rgb*(vec3(k)+vec3(.05,.014,-.04)*key+vec3(-.10,.016,.155)*(1.-key));
      c+=vec3(.20,.61,.8)*rim+vec3(.045,.078,.098)*pow(1.-abs(n.z),3.);
      c+=vec3(.94,.96,1.)*glint*tint.w;
      gl_FragColor=vec4(tint.w>1.?tint.rgb:c,1.);
    }`
});
export function display(canvas,scene){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
  const camera=new T.OrthographicCamera(-1,1,1,-1,1,1100);
  camera.position.z=560;
  const renderer=gl?new T.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true}):software(canvas);
  return {hardware:!!gl,draw(width,height,length,focus,offset){
    const scale=Math.min(Math.max(devicePixelRatio||1,Math.min(2,1180/height)),gl?3:2,Math.sqrt((gl?3400000:1450000)/(width*height)));
    const w=Math.round(width*scale),h=Math.round(height*scale);
    if(canvas.width!==w||canvas.height!==h)renderer.setSize(w,h,false);
    const half=length*w/h*.5;
    camera.left=-half+offset;camera.right=half+offset;
    camera.top=focus+length*.5;camera.bottom=focus-length*.5;
    camera.updateProjectionMatrix();
    renderer.render(scene,camera);
  }};
}

// Small z-buffer for machines without WebGL. Render the articulated meshes
// directly, including the eyes and fingers, with Gouraud shading.
function software(canvas){
  const ctx=canvas.getContext('2d');
  let w,h,image,depth,rgba,verts=new Float32Array(6000);
  const basis=new T.Matrix3();
  function triangle(a,b,c){
    const x=verts[a],y=verts[a+1],z=verts[a+2];
    const ax=verts[b]-x,ay=verts[b+1]-y,bx=verts[c]-x,by=verts[c+1]-y;
    const den=ax*by-bx*ay;
    if(den>=-.000001)return;
    const l=Math.max(0,Math.ceil(x+Math.min(0,ax,bx))),r=Math.min(w-1,Math.floor(x+Math.max(0,ax,bx)));
    const t=Math.max(0,Math.ceil(y+Math.min(0,ay,by))),d=Math.min(h-1,Math.floor(y+Math.max(0,ay,by)));
    const az=verts[b+2]-z,bz=verts[c+2]-z;
    const du=by/den,dv=-ay/den;
    for(let j=t;j<=d;j++){
      let u=((l-x)*by-(j-y)*bx)/den,v=((j-y)*ax-(l-x)*ay)/den;
      for(let i=l,k=j*w+l;i<=r;i++,k++,u+=du,v+=dv){
        if(u<-.00001||v<-.00001||u+v>1.00001)continue;
        const p=z+u*az+v*bz;
        if(p<=depth[k])continue;
        depth[k]=p;
        const rest=1-u-v,o=k*4;
        rgba[o]=rest*verts[a+3]+u*verts[b+3]+v*verts[c+3];
        rgba[o+1]=rest*verts[a+4]+u*verts[b+4]+v*verts[c+4];
        rgba[o+2]=rest*verts[a+5]+u*verts[b+5]+v*verts[c+5];
        rgba[o+3]=255;
      }
    }
  }
  return {
    setSize(width,height){
      w=canvas.width=width;h=canvas.height=height;
      image=ctx.createImageData(w,h);rgba=image.data;depth=new Float32Array(w*h);
    },
    render(scene,camera){
      const scale=h/(camera.top-camera.bottom);
      rgba.fill(0);depth.fill(-1e5);
      scene.updateMatrixWorld(true);
      scene.traverseVisible(obj=>{
        if(!obj.isMesh)return;
        const m=obj.matrixWorld.elements,g=obj.geometry;
        const a=g.attributes.position.array,b=g.attributes.normal.array,col=g.attributes.paint.array;
        const nm=basis.getNormalMatrix(obj.matrixWorld).elements;
        if(verts.length<a.length*2)verts=new Float32Array(a.length*2);
        for(let j=0,k=0,i=0;j<a.length;j+=3,k+=6,i+=4){
          const x=a[j],y=a[j+1],z=a[j+2];
          verts[k]=(x*m[0]+y*m[4]+z*m[8]+m[12]-camera.left)*scale;
          verts[k+1]=(camera.top-x*m[1]-y*m[5]-z*m[9]-m[13])*scale;
          verts[k+2]=x*m[2]+y*m[6]+z*m[10]+m[14];
          let X=b[j]*nm[0]+b[j+1]*nm[3]+b[j+2]*nm[6];
          let Y=b[j]*nm[1]+b[j+1]*nm[4]+b[j+2]*nm[7];
          let Z=b[j]*nm[2]+b[j+1]*nm[5]+b[j+2]*nm[8];
          const length=1/Math.sqrt(X*X+Y*Y+Z*Z||1);
          X*=length;Y*=length;Z*=length;
          const key=.52+.48*(-.53*X+.65*Y+.54*Z),lit=.42+.75*key;
          const rim=Math.max(0,.83*X+.42*Y-.36*Z)**2,edge=(1-Math.abs(Z))**3;
          const gloss=col[i+3],glint=Math.max(0,-.30*X+.37*Y+.878*Z)**22*gloss;
          verts[k+3]=255*(gloss>1?col[i]:col[i]*(lit+.15*key-.10)+.20*rim+.045*edge+.94*glint);
          verts[k+4]=255*(gloss>1?col[i+1]:col[i+1]*(lit+.016-.002*key)+.61*rim+.078*edge+.96*glint);
          verts[k+5]=255*(gloss>1?col[i+2]:col[i+2]*(lit+.155-.195*key)+.8*rim+.098*edge+glint);
        }
        const idx=g.index.array;
        for(let i=0;i<idx.length;i+=3)triangle(idx[i]*6,idx[i+1]*6,idx[i+2]*6);
      });
      ctx.putImageData(image,0,0);
    }
  };
}
