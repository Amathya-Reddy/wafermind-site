// Original, deterministic Semtoura field station. All terrain, sky and outcrops are generated locally.
export function createFieldEnvironment(T, scene, renderer) {
  const root = new T.Group(); root.name='Semtoura / sunlit mineral field'; root.visible=false; scene.add(root);
  const geometries=new Set(), materials=new Set();
  const mesh=(g,m)=>{geometries.add(g);materials.add(m);let o=new T.Mesh(g,m);root.add(o);return o};
  const daylight={value:0}, mineral={value:new T.Color()}, inward={value:0};
  const pigments=[0xd8bf9c,0xc5bbaa,0xc5b6ad,0xd4c8b6,0xb6c0bc,0xbab4be,0xc9b29d,0xa6bab6,0xc2bab0,0xb3bfbb,0xcdb59b];
  const hash=(x,y)=>{let v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v)};
  const n=(x,y)=>{let i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);return (1-v)*((1-u)*hash(i,j)+u*hash(i+1,j))+v*((1-u)*hash(i,j+1)+u*hash(i+1,j+1))};
  const smooth=(a,b,x)=>{let t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)};
  function h(x,z) {
    let r=Math.hypot(x*.93,z*1.1), k=smooth(1.0,5.3,r);
    let hill=(n(x*.12+5,z*.1)-.5)*1.65+(n(x*.44,z*.4)-.5)*.36;
    return -.89+.009*Math.sin(x*4+z*2)+k*(hill-.24)+(n(x*1.4,z*1.4)-.5)*.07*k;
  }
  const end='\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
  const noise=`
    float H(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
    float N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+1.),f.x),f.y);}
    float F(vec2 p){return N(p)*.53+N(p*2.13+4.2)*.27+N(p*4.31+7.5)*.14+N(p*8.4)*.06;}`;
  const vert=`varying vec3 wp;varying vec3 wn;
  void main(){vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;wn=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`;
  function shader(fragment,side=T.FrontSide){return new T.ShaderMaterial({uniforms:{alpha:daylight,tint:mineral,arrival:inward},vertexShader:vert,fragmentShader:'varying vec3 wp; varying vec3 wn; uniform float alpha; uniform vec3 tint;uniform float arrival;'+noise+fragment+end,transparent:true,side,depthWrite:true})}
  const sky=mesh(new T.SphereGeometry(52,48,24),shader(`
    void main(){vec3 d=normalize(wp-cameraPosition);
    vec3 horizon=vec3(.76,.73,.665),zenith=vec3(.276,.433,.548);
    float e=max(d.y,0.);vec3 c=mix(horizon,zenith,pow(e,.51));
    vec3 sun=normalize(vec3(-.58,.48,-.76));float s=max(dot(d,sun),0.);
    c+=vec3(.22,.16,.085)*pow(s,11.)+vec3(.15,.09,.05)*pow(s,75.);
    vec2 uv=d.xz/max(.08,d.y+.24);float vapor=F(uv*vec2(2.1,4.3));
    c=mix(c,vec3(.83,.81,.75),.18*smoothstep(.43,.75,vapor)*smoothstep(.0,.3,e));gl_FragColor=vec4(c,alpha);`,T.BackSide));
  sky.material.depthWrite=false;sky.renderOrder=-65;
  const chalk=shader(`
    void main(){
    vec2 p=wp.xz; float cam=length(wp-cameraPosition);
    vec2 warp=vec2(F(p*.36),F(p*.49+21.)); float beds=F(p*vec2(.85,2.8)+warp*2.2);
    float grains=N(p*210.);float fine=1.-smoothstep(.12,.7,length(fwidth(p))*180.);
    float silt=F(p*5.+warp);float q=sin(p.x*7.1+p.y*13.2+beds*13.+silt*1.45);
    float seam=(1.-smoothstep(.045,.16,abs(q)))*(.4+.6*silt);
    vec3 a=mix(vec3(.37,.36,.322),tint,.53);
    vec3 col=a*(.63+.48*beds+.21*silt+.13*F(p*.21))+.028*(grains-.5)*fine;
    col+=seam*vec3(.083,.077,.062)*(1.-smoothstep(5.,12.,cam));
    vec3 nn=normalize(wn + vec3((N(p*14.+.07)-N(p*14.))*.4,0.,(N(p.yx*14.+.07)-N(p.yx*14.))*.4));
    float sun=max(dot(nn,normalize(vec3(-.58,.85,-.55))),0.);
    float ao=exp(-dot(p*vec2(1.65,2.2),p*vec2(1.65,2.2)));
    vec2 path=p-vec2(.21,.06);float penumbra=exp(-dot(path*vec2(1.05,1.8),path*vec2(1.05,1.8)));
    col*= (.63+.49*sun)*(1.-.49*ao-.21*penumbra);
    col=mix(col,vec3(.68,.67,.605),1.-exp(-.033*cam));
    gl_FragColor=vec4(col,alpha);`);
  const floor=new T.PlaneGeometry(46,41,124,112);floor.rotateX(-Math.PI/2);floor.translate(0,0,-5);
  const pp=floor.attributes.position; for(let i=0;i<pp.count;i++)pp.setY(i,h(pp.getX(i),pp.getZ(i)));floor.computeVertexNormals();
  mesh(floor,chalk).renderOrder=-45;
  const cliff=shader(`
    void main(){vec3 norm=normalize(cross(dFdx(wp),dFdy(wp)));vec2 uv=vec2(wp.x*.43+wp.z*.3,wp.y*2.6);
    float und=F(vec2(uv.x*.8,wp.z*.24)),lamina=F(uv+vec2(0.,und*.75));float band=.5+.5*sin(wp.y*17.+und*4.2);
    float lit=max(dot(norm,normalize(vec3(-.58,.85,-.55))),0.);
    vec3 c=mix(vec3(.25,.245,.209),tint,.45)*(.64+.41*lamina+.065*band)*(.64+.54*lit);
    c+=vec3(.068,.058,.044)*smoothstep(.68,.94,band)*smoothstep(.25,.7,lamina);
    c=mix(c,vec3(.72,.70,.63),1.-exp(-.033*length(wp-cameraPosition)));gl_FragColor=vec4(c,alpha);`,T.DoubleSide);
  // Contiguous relief, not a stack of silhouettes: each escarpment has a weathered
  // talus slope, steep fractured headwall and gently receding level bedding plane.
  for(let k=0;k<3;k++) {
    const pts=[],idx=[],nx=114,rows=7, z0=-8-k*6, hh=[2.15,3.15,4.2][k];
    for(let i=0;i<=nx;i++){let x=-32+64*i/nx;
      let spine=n(x*.12+30,k*8+1)*2.5+n(x*.39,k+8)*.48;
      let shelf=.55+.53*n(x*.16+3,k*5+1)+.3*n(x*.44,k+14);
      let dip=1-.67*Math.exp(-((x+1-k*.85)**2)/17);
      let peak=hh*shelf*dip;let d=[2.2,1.55,.91,.65,.24,-.43,-2.6], y=[-1.25,-.44,.18,.63,.91,1,.80];
      for(let j=0;j<rows;j++){pts.push(x+(n(i*.44,j+k)-.5)*.12, -1+peak*y[j]+(n(i*.55,j+23+k)-.5)*.19, z0+spine+d[j]+(n(i*.21,j+2)-.5)*.36)}
      if(i<nx)for(let j=0;j<rows-1;j++){let v=i*rows+j;idx.push(v,v+rows,v+1,v+rows,v+rows+1,v+1)}
    }
    let g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setIndex(idx);g.computeVertexNormals();mesh(g,cliff).renderOrder=-55+k;
  }
  // One draw call for gravel, sparsely deposited outside the central landing surface.
  let g=new T.IcosahedronGeometry(1,0);geometries.add(g);const rock=new T.MeshStandardMaterial({roughness:.92,color:0xb3aa97,transparent:true});materials.add(rock);
  let gravel=new T.InstancedMesh(g,rock,170);root.add(gravel);gravel.renderOrder=-42;
  let tmp=new T.Object3D();for(let i=0;i<170;i++){let a=hash(i,1)*Math.PI*2,r=1.65+hash(i,2)*11,x=Math.cos(a)*r,z=Math.sin(a)*r-1;
    if(Math.hypot(x,z)<1.45)x+=2.4;let s=.018+.14*hash(i,3)**3;tmp.position.set(x,h(x,z)+s*.16,z);tmp.rotation.set(hash(i,4)*.4,a,hash(i,5)*.4);tmp.scale.set(s*(1+hash(i,6)),s*.52,s*.85);tmp.updateMatrix();gravel.setMatrixAt(i,tmp.matrix);}
  // Modest sky bounce and soft directional light influence the specimen as well.
  const hemi=new T.HemisphereLight(0xf1f5f6,0xd9b999,0), sunlight=new T.DirectionalLight(0xffebce,0);
  sunlight.position.set(-5,8,-3);root.add(hemi,sunlight);
  let last=-1;
  return {setFrame({opacity=0,progress=0,index=0}={}){
    const a=Math.max(0,Math.min(1,opacity));root.visible=a>.001;if(!root.visible)return;
    const chapter=Math.abs(Math.round(Number(index)||0))%pigments.length;
    if(chapter!==last){mineral.value.setHex(pigments[chapter]);last=chapter;}
    daylight.value=a;rock.opacity=a;inward.value=progress;hemi.intensity=.78*a;sunlight.intensity=.72*a;
  },dispose(){scene.remove(root);gravel.dispose();for(const g of geometries)g.dispose();for(const m of materials)m.dispose();}};
}
