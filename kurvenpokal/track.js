import {passTime,markers,finish,moveDuration,sceneTime,arrivalTime} from './race.mjs';
export const colors=['#ec3026','#25bca9','#ffd154','#4484dc','#282133','#fff4dc'];
import {attachEvent,eventText} from './show.js';
import {kit,ball,cone,createRoadster,createFox,createWildlife,createCottage,createMountains,createAmbience,treeShapes} from './models.js';
export {moveDuration};
const T=window.THREE;
const V=T.Vector3;
const path=new T.CatmullRomCurve3([
 [1115,452],[770,452],[440,465],[290,470],[205,450],[177,371],[190,288],[260,219],[400,204],[565,240],[740,297],[915,321],[986,310],[1040,269],[1053,208],[1022,166],[972,185],[964,241],[1010,296],[1110,323],[1187,277],[1202,159],[1160,66],[1084,43],[920,86],[750,144],[590,160],[458,136],[280,76],[158,62],[85,89],[59,158],[80,252],[101,373],[89,478],[107,539],[205,556],[570,556],[1115,556]
].map(([y,x])=>new V((640-y)/10,0,(x-311)/10)));
path.arcLengthDivisions=1200;
const point=n=>path.getPointAt(Math.min(1,Math.max(0,n/finish)));
const smooth=(x,a,b)=>T.MathUtils.smoothstep(x,a,b);
const routeSamples=path.getSpacedPoints(1040);
const stream=new T.CatmullRomCurve3([[62,-47],[60,-36],[59,-29],[55,-19],[46,-14],[40,-10],[36,-4],[37,3],[43,7],[49,8],[54,15],[61,21],[65,29],[66,44]].map(([x,z])=>new V(x,0,z)));
const streamWidth=t=>1.95+Math.sin(Math.PI*T.MathUtils.clamp((t-.18)/.59,0,1))**2*2.55+.21*Math.sin(t*37)+1.4*smooth(Math.abs(t-.5),.34,.49);
// Both the channel and surrounding water share one gently falling surface.
// The spline runs north to south, from negative Z to positive Z.
const seaLevel=-1.42;
const waterHeight=(x,z)=>seaLevel+.46-.92*smooth(z,-46,45);
// Signed distance to the water's edge on the same grid as the terrain.
const shore=new Float32Array(225*417).fill(20);
for(let i=0;i<=720;i++){
  const t=i/720,p=stream.getPointAt(t),r=streamWidth(t);
  const cx=(p.x-28)*4,cz=(p.z+52)*4;
  for(let j=Math.max(0,Math.floor(cz-32));j<=Math.min(416,cz+32);j++){
    for(let k=Math.max(0,Math.floor(cx-32));k<=Math.min(224,cx+32);k++){
      const index=j*225+k;
      shore[index]=Math.min(shore[index],Math.hypot(k-cx,j-cz)/4-r);
    }
  }
}
function shoreline(x,z){
  if(x<28||x>84||Math.abs(z)>52)return 20;
  return shore[Math.round((z+52)*4)*225+Math.round((x-28)*4)];
}
const crossing=point(59);
function hill(x,z,lower=true){
  const edge=smooth(64-Math.abs(x),0,11)*smooth(32-Math.abs(z),0,9);
  const relief=1.07+.56*Math.sin(x*.16+z*.13)+.3*Math.cos(z*.29-x*.11)
    +.39*Math.sin(x*.116-z*.079)+.21*Math.cos(x*.17+z*.19);
  const cut=.84*(1-smooth(Math.hypot(x-crossing.x,z-crossing.z),3,9));
  return 1.5*(relief*edge*(1-smooth(x,17,32))*(1-smooth(-x,22,38)*smooth(z,-2,8))-(lower?cut:0));
}
const banks=new Float32Array(513*257).fill(100);
for(let i=0;i<routeSamples.length;i++){
  const n=i*finish/1040;
  if(n>66&&n<73)continue;
  const {x,z}=routeSamples[i];
  const cx=(x+64)*4,cz=(z+32)*4;
  for(let j=Math.max(0,Math.floor(cz-28));j<=Math.min(256,cz+28);j++){
    for(let k=Math.max(0,Math.floor(cx-28));k<=Math.min(512,cx+28);k++){
      const index=j*513+k;
      banks[index]=Math.min(banks[index],((k-cx)**2+(j-cz)**2)/16);
    }
  }
}
function ground(x,z){
  const distance=Math.sqrt(banks[Math.round((z+32)*4)*513+Math.round((x+64)*4)]??100);
  const border=smooth(distance,3.05,5.7);
  const grade=hill(x,z);
  const land=grade+border*Math.max(.2,grade)*(.63+.32*Math.sin(x*.9+z*.54));
  const bank=smooth(shoreline(x,z),-.85,1.35);
  // Level the podium and pit lane, blending back into the hillside.
  const apron=smooth(-x,39,43)*smooth(z,2,6);
  return T.MathUtils.lerp(waterHeight(x,z)-.48,land,bank)*(1-apron);
}
const crossings=[[26,32,28,30.9],[32,39,34,37],[113,120,115,117.6],[122,131,124.4,128.6]];
function ramp(n){
  for(const [a,b,left,right] of crossings){
    if(n>=a&&n<=b)return 1.17*smooth(n,a,left)*(1-smooth(n,right,b));
  }
  return 3.72*smooth(n,63.7,68.1)*(1-smooth(n,70.6,76.1));
}
// Soften the crest and foot of each ramp over a continuous distance.
function bridge(n){
  if(n<24||n>133)return 0;
  return (ramp(n-.48)+4*ramp(n-.24)+6*ramp(n)+4*ramp(n+.24)+ramp(n+.48))/16;
}
function deck(n,x,z){
  const upper=smooth(n,63,67)*(1-smooth(n,72,76));
  return .086+T.MathUtils.lerp(hill(x,z),hill(x,z,false),upper)+bridge(n);
}
// An irregular alpine island. Overlapping headlands keep the approach to
// the podium, the hairpin and both ends of the river on dry, level ground.
const headlands=[
  [-54,23,17],[-53,9,16],[-52,-14,20],[-70,-10,9],[-37,-22,14],[-58,-25,12],
  [-21,-13,22],[-5,-19,21],[-8,-37,11],[14,-14,21],[32,-19,22],[38,-37,9],
  [52,-19,20],[56,-5,18],[70,2,9],[50,16,22],[57,26,12],[26,19,21],[25,34,11],
  [7,15,20],[-9,21,19],[-31,18,18],[-48,35,12],[0,0,32]
];
function inland(x,z){
  let d=-100;
  for(const [a,b,r] of headlands){
    const next=r-Math.sqrt((x-a)**2+(z-b)**2);
    d=Math.max(d,next)+Math.max(0,5-Math.abs(d-next))**2/20;
  }
  const ripple=1.6*Math.sin(x*.42+z*.31)+.75*Math.cos(z*.8-x*.63)+.32*Math.sin(x*1.86+z);
  const safe=Math.min(67-Math.abs(x),35-Math.abs(z))+.34*ripple;
  return Math.max(d+ripple,safe)+Math.max(0,4-Math.abs(d+ripple-safe))**2/16;
}

function coastHeight(x,z,d){
  const outside=Math.max(Math.abs(x)-64,Math.abs(z)-32);
  const relief=1.5*(.9+.58*Math.sin(.31*x-.2*z)+.41*Math.cos(.53*z+.18*x))*smooth(outside,0,4);
  const bank=smooth(shoreline(x,z),-.85,1.35);
  const land=ground(T.MathUtils.clamp(x,-64,64),T.MathUtils.clamp(z,-32,32))*
    (1-smooth(outside,0,1.4))+relief*smooth(d,2,6);
  const bed=waterHeight(x,z)-.48;
  const terrain=outside<=0?land:Math.min(land,T.MathUtils.lerp(bed,Math.max(0,land),bank));
  return terrain-3.3*(1-smooth(d,-2,2));
}
function landscape(){
  // Retain the quarter-unit road grid and use wider cells out on the beach.
  const geometry=new T.PlaneGeometry(168,104,592,336);
  const {position:p,uv}=geometry.attributes,colors=[];
  const extend=(v,limit)=>v+Math.sign(v)*Math.max(0,Math.abs(v)-limit);
  const sand=new T.Color(2.35,1.28,1.56),white=new T.Color(1,1,1);
  for(let i=0;i<p.count;i++){
    const x=extend((i%593-296)/4,64),z=extend((Math.floor(i/593)-168)/4,32);
    const d=inland(x,z);
    p.setXYZ(i,x,-z,coastHeight(x,z,d));
    uv.setXY(i,(x+84)/168,(52-z)/104);
    const tint=sand.clone().lerp(white,smooth(d,1,3.8));
    colors.push(tint.r,tint.g,tint.b);
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  return geometry;
}
function lakeside(scene,clock){
  const lake=new T.PlaneGeometry(320,220,400,275),p=lake.attributes.position,depth=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=-p.getY(i),d=inland(x,z);
    depth.push(Math.min(d,shoreline(x,z)-1.2));
    p.setZ(i,waterHeight(x,z)-seaLevel);
  }
  lake.setAttribute('inland',new T.Float32BufferAttribute(depth,1));
  const water=new T.Mesh(lake,new T.ShaderMaterial({
    uniforms:{time:clock},
    vertexShader:`attribute float inland;
      varying vec2 pointXZ;
      varying float depth;
      void main(){
        pointXZ=position.xy;
        depth=-inland;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`uniform float time;
      varying float depth;
      varying vec2 pointXZ;
      void main(){
        vec2 p=pointXZ;
        float wave=sin(p.y*6.+sin(p.x*1.6+time)+time*1.9)+cos(p.x*.9-p.y*4.+time);
        float edge=1.-smoothstep(.0,.45,depth+.13*wave+.15*sin(time*2.));
        vec3 water=mix(vec3(.08,.64,.59),vec3(.014,.22,.38),smoothstep(.1,9.,depth+.35*wave));
        float glint=smoothstep(1.86,2.,wave)*(.5+.5*sin(p.x*3.+time));
        gl_FragColor=vec4(water+vec3(.66,.79,.78)*(edge*.72+glint*.58),1.);
        #include <encodings_fragment>
      }`
  }));
  water.rotation.x=-Math.PI/2;water.position.y=seaLevel;water.receiveShadow=false;
  scene.add(water);
  // Overlap the distant mountain bases even in the overhead view.
  const deep=new T.Mesh(new T.CircleGeometry(480,64),new T.MeshBasicMaterial({color:new T.Color(.014,.22,.38)}));
  deep.rotation.x=-Math.PI/2;deep.position.y=seaLevel-.54;scene.add(deep);
  const rocks=new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshLambertMaterial(),520);
  const rock=new T.Object3D();
  let n=0;
  for(let i=1;i<6000&&n<520;i++){
    const x=84*Math.sin(i*317),z=52*Math.sin(i*97.6),d=inland(x,z);
    if(shoreline(x,z)<1.9||Math.abs(d)>.86||Math.sin(x*.23+z*.4)<-.1)continue;
    const r=.34+1.23*Math.sin(i*74)**4;
    rock.position.set(x,coastHeight(x,z,d)-.12,z);
    rock.rotation.set(.24*Math.cos(i),i,.32*Math.sin(i));
    rock.scale.set(r*1.4,r*.96,r);
    rock.updateMatrix();rocks.setMatrixAt(n,rock.matrix);
    rocks.setColorAt(n++,new T.Color(['#827d71','#b7ab90','#797d76','#c9bea6'][i%4]).convertSRGBToLinear());
  }
  rocks.count=n;rocks.receiveShadow=true;scene.add(rocks);
}
function pavement(){
  const canvas=document.createElement('canvas');
  canvas.width=2048;canvas.height=2560;
  const ctx=canvas.getContext('2d');
  for(let i=0;i<finish;i++){
    ctx.save();ctx.translate(i%16*128,Math.floor(i/16)*256);
    const marker=markers.indexOf(i+1);
    ctx.fillStyle=marker>0?'#ab3726':'#444b50';
    ctx.fillRect(0,0,128,256);
    ctx.fillStyle='#cec5a8';ctx.fillRect(0,0,2,256);
    for(const y of [2,237]){
      ctx.fillStyle=i%2?'#f2dfb6':'#cc3726';ctx.fillRect(0,y,128,17);
    }
    ctx.fillStyle='#fae5ac';ctx.fillRect(39,126,50,4);
    ctx.fillStyle='#fff5db';ctx.textAlign='center';ctx.font='bold 24px sans-serif';
    ctx.fillText((i+1)*50+' m',64,51,117);
    if(marker>0)ctx.fillText('№ '+marker,64,222);
    if(i===0){
      for(let j=0;j<12;j++)for(let k=0;k<2;k++){
        ctx.fillStyle=(j+k)%2?'#141c20':'#fff9e6';
        ctx.fillRect(k*16,j*21.34,16,22);
      }
      ctx.fillStyle='#ffde8a';ctx.fillText((i+1)*50+' m',79,211,88);
    }
    ctx.restore();
  }
  const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
  for(let i=0;i<pixels.data.length;i+=4){
    const value=(Math.random()-.5)*17;
    for(let c=0;c<3;c++)pixels.data[i+c]+=value;
  }
  ctx.putImageData(pixels,0,0);
  const texture=new T.CanvasTexture(canvas);
  texture.encoding=T.sRGBEncoding;texture.anisotropy=8;
  return texture;
}
function roadPoint(n,offset,dy=0){
  const p=point(n),d=path.getTangentAt(n/finish);
  p.x-=d.z*offset;p.z+=d.x*offset;
  p.y=deck(n,p.x,p.z)+dy;
  return p;
}
function makeRoad(scene){
  // One continuous strip per atlas row, independent of the square markings.
  // Shared cross-sections curve over the hills even inside the painted lines.
  const vertices=[],uv=[],indices=[],steps=26,across=12,stride=across+1;
  for(let row=0;row<10;row++){
    for(let j=0;j<=steps*16;j++){
      const n=row*16+j/steps;
      const center=point(n),dir=path.getTangentAt(n/finish);
      for(let k=0;k<=across;k++){
        const side=6*k/across-3;
        const x=center.x-dir.z*side,z=center.z+dir.x*side;
        const a=vertices.length/3;
        vertices.push(x,deck(n,x,z),z);
        uv.push(T.MathUtils.clamp(j/(16*steps),.00024,.99976),1-(row+(1+254*k/across)/256)/10);
        if(k&&j)indices.push(a-stride-1,a-stride,a,a-stride-1,a,a-1);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  const normals=geo.attributes.normal;
  for(let row=1;row<10;row++)for(let k=0;k<stride;k++){
    const right=row*(16*steps+1)*stride+k,left=right-stride;
    const v=new V().fromBufferAttribute(normals,left).add(new V().fromBufferAttribute(normals,right)).normalize();
    normals.setXYZ(left,v.x,v.y,v.z);normals.setXYZ(right,v.x,v.y,v.z);
  }
  const road=new T.Mesh(geo,new T.MeshLambertMaterial({map:pavement(),side:T.DoubleSide}));
  road.receiveShadow=true;scene.add(road);
  for(const [a,b] of crossings)span(a,b,true);
  span(64,76,false);
  function span(start,end,overWater){
    const viaduct=new T.Group();scene.add(viaduct);
    function beam(a,b,width,height,color){
      const mid=a.clone().lerp(b,.5);
      const mesh=part(viaduct,cube,color,mid.x,mid.y,mid.z,width,height,a.distanceTo(b)+.035);
      mesh.lookAt(b);
    }
    // The underside follows the same camber as the road, including the inside of the bend.
    const structure=[],faces=[];
    for(let i=0;i<=(end-start)*12;i++){
      const n=start+i/12;
      const profile=[[-3,-.012],[-3,-.42],[-2,-.42],[-1,-.42],[0,-.42],[1,-.42],[2,-.42],[3,-.42],[3,-.012]];
      for(let j=0;j<profile.length;j++){
        const p=roadPoint(n,...profile[j]),a=structure.length/3;
        structure.push(p.x,p.y,p.z);
        if(i&&j)faces.push(a-10,a-9,a,a-10,a,a-1);
      }
    }
    const baseGeo=new T.BufferGeometry();
    baseGeo.setAttribute('position',new T.Float32BufferAttribute(structure,3));
    baseGeo.setIndex(faces);baseGeo.computeVertexNormals();
    viaduct.add(new T.Mesh(baseGeo,new T.MeshLambertMaterial({color:0x70685d,side:T.DoubleSide})));
    for(let i=0;i<(end-start)*4;i++){
      const n=start+i/4;
      for(const side of [-1,1]){
        const x=side*2.97;
        const a=roadPoint(n,x),b=roadPoint(n+.25,x);
        beam(a,b,.17,.27,'#f3d9a8');
        if(n<start+.5||n>end-.5)continue;
        for(const lift of [.41,.75])beam(roadPoint(n,x,lift),roadPoint(n+.25,x,lift),.092,.075,overWater?'#216371':'#9b3422');
        if(i%2===0)part(viaduct,cube,overWater?'#234857':'#713327',a.x,a.y+.4,a.z,.13,.86,.13);
      }
    }
    const piers=overWater?[start+1.4,(start+end)/2,end-1.4]:[66,67.3,71.4,73.2];
    for(const n of piers){
      for(const side of [-1,1]){
        const p=roadPoint(n,side*2.23,-.34),base=ground(p.x,p.z);
        if(p.y<=base)continue;
        part(viaduct,tube,'#b09a80',p.x,(p.y+base)/2,p.z,.37,p.y-base,.37);
        part(viaduct,tube,'#d7c7ab',p.x,p.y-.15,p.z,.54,.27,.54);
      }
    }
    // Batch repeated railing sections and piers to keep draw calls low on phones.
    const groups=new Map();
    for(const mesh of viaduct.children){
      if(mesh.geometry!==cube&&mesh.geometry!==tube)continue;
      mesh.updateMatrix();
      if(!groups.has(mesh.material))groups.set(mesh.material,[]);
      groups.get(mesh.material).push(mesh);
    }
    for(const [mat,parts] of groups){
      const batch=new T.InstancedMesh(parts[0].geometry,mat,parts.length);
      parts.forEach((mesh,i)=>{batch.setMatrixAt(i,mesh.matrix);viaduct.remove(mesh);});
      viaduct.add(batch);
    }
  }
}
function trout(scene){
  const body=kit(),tail=kit();
  body.add(ball(15,9),'#367c83',[0,0,0],[.5,.168,.132]);
  body.add(ball(12,7),'#f8d399',[.02,-.054,0],[.449,.134,.127]);
  body.add(cone(6),'#cb7042',[-.087,.165,0],[.135,.19,.041],[0,0,.54]);
  for(const s of [-1,1]){
    body.add(ball(8,6),'#ec8a62',[0,0,.12*s],[.317,.034,.02]);
    body.add(ball(8,6),'#ffe598',[.326,.05,.101*s],.047);
    body.add(ball(7,5),'#161c29',[.34,.05,.135*s],.028);
    body.add(ball(8,5),'#f89045',[-.04,-.083,.165*s],[.15,.036,.055],[0,s*.63,.42]);
    for(let j=0;j<6;j++)body.add(ball(6,4),'#133e48',[-.25+j*.084,.05+.034*(j%2),.11*s],.016);
    tail.add(ball(9,5),'#e48549',[-.12,.071*s,0],[.205,.072,.036],[0,0,-s*.59]);
  }
  const fish=body.build(null,{ink:false}),fin=tail.build(fish,{ink:false});
  fin.position.x=-.405;
  const ringGeo=new T.RingGeometry(.92,1,32);
  const shoal=[];
  for(let i=0;i<48&&shoal.length<10;i++){
    const t=.18+i*.013,p=stream.getPointAt(t),d=stream.getTangentAt(t);
    if(routeSamples.some(q=>q.distanceTo(p)<4.38)||shoal.some(q=>q.p.distanceTo(p)<3.15))continue;
    const model=fish.clone(),ring=new T.Mesh(ringGeo,new T.MeshBasicMaterial({color:0xe1ffff,transparent:true,depthWrite:false,side:T.DoubleSide}));
    model.scale.setScalar(1.54);
    ring.rotation.x=-Math.PI/2;
    const spray=new T.InstancedMesh(ball(7,4),new T.MeshBasicMaterial({color:0xcffaff}),10);
    scene.add(model,ring,spray);
    shoal.push({p,d,model,ring,spray});
  }
  const droplet=new T.Object3D();
  return time=>shoal.forEach(({model,p,d,ring,spray},i)=>{
    const t=(time+1.94*i)%(3.48+i*.16);
    model.visible=t<1.52;ring.visible=spray.visible=t<2.34;
    if(!ring.visible)return;
    const u=t/1.52;
    model.position.copy(p).addScaledVector(d,(u-.5)*3.54);
    model.position.y=waterHeight(p.x,p.z)-.76+12.9*u*(1-u);
    model.rotation.set(0,-Math.atan2(d.z,d.x),Math.atan2(12.9*(1-2*u),3.54),'YZX');
    model.children.at(-1).rotation.y=.65*Math.sin(24*t);
    const v=t<1.4?t:t-1.4;
    ring.position.copy(p).addScaledVector(d,t<1.4?-1.54:1.54);
    ring.position.y=waterHeight(p.x,p.z)+.035;ring.scale.setScalar(.14+v*1.93);
    ring.material.opacity=.7*Math.max(0,1-v*1.3);
    spray.visible=v<.57;
    for(let j=0;j<10;j++){
      droplet.position.copy(ring.position).add(new V(Math.sin(j*12)*v*1.6,v*(.57-v)*(8+j%8),Math.cos(j*12)*v*1.6));
      droplet.scale.set(.065,.14,.065).multiplyScalar(Math.max(.01,1-v*1.7));
      droplet.updateMatrix();spray.setMatrixAt(j,droplet.matrix);
    }
    spray.instanceMatrix.needsUpdate=true;
  });
}

function river(scene,clock){
  const positions=[],indices=[],uv=[],banks=[];
  for(let j=0;j<=180;j++){
    const t=j/180,p=stream.getPointAt(t),d=stream.getTangentAt(t);
    const width=streamWidth(t);
    for(let k=0;k<=16;k++){
      const u=k/8-1,a=positions.length/3;
      const x=p.x-d.z*width*u,z=p.z+d.x*width*u;
      positions.push(x,waterHeight(x,z)+.034,z);
      banks.push(inland(x,z));
      uv.push(u,t*62);
      if(k&&j)indices.push(a-18,a-17,a,a-18,a,a-1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  geo.setAttribute('bank',new T.Float32BufferAttribute(banks,1));
  const water=new T.ShaderMaterial({
    uniforms:{time:clock},side:T.DoubleSide,transparent:true,depthWrite:false,
    vertexShader:`uniform float time;
      attribute float bank;
      varying float coast;
      varying vec2 v;
      void main(){
        v=uv;coast=bank;
        vec3 p=position;
        p.y+=.013*sin(v.y*2.2-time*3.+v.x*4.)+.008*cos(v.x*13.+v.y-time*2.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`uniform float time;
      varying float coast;
      varying vec2 v;
      void main(){
        float x=v.x+.035*sin(v.y*2.-time*2.);
        float y=v.y-time*1.6;
        float mouth=smoothstep(-6.,1.4,coast);
        float foam=smoothstep(.86,1.,abs(x))*smoothstep(-.4,2.,coast);
        // Long, intermittent foam trails visibly travel from inlet to delta.
        float thread=sin(21.*x+1.3*sin(1.7*y+x*4.)+.7*cos(.6*y));
        float ripples=smoothstep(.87,1.,thread)*smoothstep(.24,.94,sin(y*2.7+x*5.));
        float waves=sin(y*4.+sin(x*14.+y)*.8)+.53*cos(y*2.+x*9.-time);
        float glint=smoothstep(1.27,1.52,waves);
        float streak=smoothstep(.9,1.,sin(x*34.+sin(y*1.3)))*smoothstep(.2,.8,sin(y*2.+x*11.));
        vec3 rgb=mix(vec3(.012,.19,.28),vec3(.055,.54,.54),abs(x)*.85+.11*waves);
        gl_FragColor=vec4(rgb+vec3(.46,.51,.49)*(glint*.65+streak*.56+foam*.9+ripples*.71),mouth*mix(1.-smoothstep(.58,1.,abs(x)),1.,smoothstep(-1.,1.,coast)));
        #include <encodings_fragment>
      }`
  });
  scene.add(new T.Mesh(geo,water));
  const stones=new T.InstancedMesh(new T.DodecahedronGeometry(1),new T.MeshLambertMaterial(),160);
  const pebble=new T.Object3D();
  for(let i=0;i<160;i++){
    const t=(i+.5)/160,p=stream.getPointAt(t),d=stream.getTangentAt(t);
    const side=(i%2?1:-1)*(streamWidth(t)+.18+.45*Math.sin(i*9.2));
    const x=p.x-d.z*side,z=p.z+d.x*side,r=.14+.26*Math.cos(i*13)**2;
    pebble.position.set(x,coastHeight(x,z,inland(x,z)),z);
    pebble.rotation.y=i;pebble.scale.set(r*1.35,r*.82,r);
    pebble.updateMatrix();stones.setMatrixAt(i,pebble.matrix);
    stones.setColorAt(i,new T.Color(i%3?'#ac9f86':'#d7c6a5').convertSRGBToLinear());
  }
  scene.add(stones);
}

function boardTexture(){
  const canvas=document.createElement('canvas');
  canvas.width=4096;canvas.height=2048;
  const g=canvas.getContext('2d');
  g.scale(canvas.width/168,canvas.height/104);g.translate(84,52);
  g.fillStyle='#122723';g.fillRect(-84,-52,168,104);
  const turf=g.createLinearGradient(-64,-32,64,32);
  turf.addColorStop(0,'#a7c959');turf.addColorStop(.4,'#75ac51');turf.addColorStop(1,'#b4d565');
  g.fillStyle=turf;g.fillRect(-84,-52,168,104);
  for(let i=0;i<320;i++){
    g.fillStyle=i%2?'#fffbb413':'#2144200c';
    g.beginPath();
    g.ellipse(74*Math.sin(i*39),42*Math.cos(i*13),2+i%8,1+i%4,i,0,Math.PI*2);
    g.fill();
  }
  g.fillStyle='#41474c';g.fillRect(-60,11.1,13,6);
  for(let i=0;i<3;i++)for(let j=0;j<2;j++){
    g.strokeStyle='#fff0cc';g.lineWidth=.09;
    g.strokeRect(-51.5-i*4.4,11.6+j*2.7,4,2.2);
  }
  {
    const z=14.1;
    for(let i=0;i<10;i++)for(let j=0;j<2;j++){
      g.fillStyle=(i+j)%2?'#15201c':'#fff';g.fillRect(-47.5+j*.6,z-3+i*.6,.61,.61);
    }
  }
  const grain=g.getImageData(0,0,canvas.width,canvas.height);
  for(let i=0;i<grain.data.length;i+=4){
    const value=(Math.random()-.5)*18;
    for(let j=0;j<3;j++)grain.data[i+j]+=value;
  }
  g.putImageData(grain,0,0);
  const map=new T.CanvasTexture(canvas);map.encoding=T.sRGBEncoding;map.anisotropy=4;return map;
}
const sphere=new T.SphereGeometry(1,28,18),cube=new T.BoxGeometry(),tube=new T.CylinderGeometry(1,1,1,32);
const materials=new Map();
function part(group,geo,color,x,y,z,w,h,d){
  if(!materials.has(color))materials.set(color,new T.MeshPhongMaterial({color:new T.Color(color).convertSRGBToLinear(),shininess:55,specular:0x222222}));
  const mesh=new T.Mesh(geo,materials.get(color));
  mesh.position.set(x,y,z);mesh.scale.set(w,h,d);group.add(mesh);return mesh;
}
function woodland(scene,random,samples,clock,targets,fade,sites){
  const batches=new Map(),dummy=new T.Object3D();
  function add(shape,x,y,z,width,height,paint,base=ground(x,z),angle=random()*6.28){
    if(!batches.has(shape))batches.set(shape,[]);
    dummy.position.set(x,y+base,z);dummy.scale.set(width,height,width);
    dummy.rotation.y=angle;dummy.updateMatrix();
    batches.get(shape).push([dummy.matrix.clone(),new T.Color(paint).convertSRGBToLinear()]);
  }
  const {pine,leaf,bud,wood,ramp}=treeShapes();
  for(let i=0;i<2350;i++){
    const x=random()*123-61.5,z=random()*59-29.5;
    if(shoreline(x,z)<1.5||x< -37&&z>4)continue;
    if(sites.some(([cx,cz,r])=>(cx-x)**2+(cz-z)**2<r*r))continue;
    if(samples.some(p=>(p.x-x)**2+(p.z-z)**2<20))continue;
    const h=2.1+random()*4.6;
    add(wood,x,h*.26,z,.045*h,h*.55,'#663f28');
    if(random()<.72){
      const evergreen=random()<.5?['#12483b','#19634d','#33845e','#66a759']:['#1b4537','#355e34','#517f3e','#87ae46'];
      evergreen.forEach((c,j)=>add(pine,x,h*(.35+j*.158),z,h*(.244-j*.038),h*.43,c));
    }else{
      const gold=random()<.28;
      add(leaf,x,h*.55,z,h*.26,h*.29,gold?'#cb6125':'#598332');
      for(let j=0;j<4;j++){
        const a=j*1.57+x;
        add(leaf,x+h*.19*Math.cos(a),h*(.5+.11*random()),z+h*.19*Math.sin(a),h*.15,h*.18,gold?'#f68d2c':'#76a532');
      }
      add(leaf,x-.21,h*.72,z+.05,h*.22,h*.26,gold?'#ffa52d':'#92bc38');
    }
  }
  for(let i=0;i<3200;i++){
    const p=samples[Math.floor(random()*samples.length)];
    const angle=random()*6.28;
    const x=p.x+Math.sin(angle)*3.94,z=p.z+Math.cos(angle)*3.94;
    if(x>30||x< -45&&z>10||samples.some(q=>(q.x-x)**2+(q.z-z)**2<11))continue;
    const blossom=random();
    const paint=blossom<.06?'#ffcd32':blossom<.12?'#fff5cd':blossom<.15?'#e77665':'#80a93d';
    add(bud,x,.095,z,.07+random()*.19,.14+random()*.21,paint);
  }
  // Small coastal groves share the woodland wind and occlusion shader.
  for(let i=1;i<2000;i++){
    const x=82*Math.sin(i*113),z=50*Math.sin(i*43.1);
    if(Math.abs(x)<63&&Math.abs(z)<31||x< -43&&z>4&&z<32&&x> -69)continue;
    const d=inland(x,z);
    if(shoreline(x,z)<1.6||d<3.2||Math.sin(x*.31+z*.55)<-.22)continue;
    const h=2.1+2.4*Math.cos(i*13)**2,base=coastHeight(x,z,d);
    add(wood,x,h*.21,z,.052*h,h*.72,'#663f28',base,i);
    ['#164b42','#21634e','#418456','#83af4c'].forEach((c,j)=>
      add(pine,x,h*(.35+j*.158),z,h*(.244-j*.038),h*.43,c,base,i+j));
  }
  for(const [geo,items] of batches){
    const material=new T.MeshToonMaterial({transparent:true,vertexColors:true,gradientMap:ramp});
    material.onBeforeCompile=shader=>{
      shader.uniforms.uTime=clock;
      shader.uniforms.uTargets={value:targets};
      shader.uniforms.uFade=fade;
      shader.fragmentShader='varying float vReveal;\n'+shader.fragmentShader.replace('#include <output_fragment>', '#include <output_fragment>\n gl_FragColor.a *= vReveal;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a *= vReveal;');
      shader.vertexShader='varying float vReveal; uniform float uTime; uniform vec3 uTargets[4]; uniform float uFade;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
        vec3 transformed=position;
        vec3 anchor=instanceMatrix[3].xyz;
        float reveal=1.;
        for(int i=0;i<4;i++){
          if(float(i)>=uFade)break;
          vec3 line=uTargets[i]-cameraPosition;
          float along=dot(anchor-cameraPosition,line)/max(.001,dot(line,line));
          if(along>=1.)continue;
          along=max(0.,along);
          vec3 delta=cameraPosition+along*line-anchor;
          float width=length(instanceMatrix[0].xyz);
          float height=instanceMatrix[1].y;
          float lateral=smoothstep(width+.12,width+.72,length(delta.xz));
          float vertical=smoothstep(height*.65,height+.3,abs(delta.y));
          reveal=min(reveal,max(lateral,vertical));
        }
        vReveal=mix(.06,1.,reveal);
        float gust=sin(uTime*1.23+anchor.x*.31+anchor.z*.27)+.35*sin(uTime*2.7+anchor.z*.6);
        float flex=max(0.,anchor.y+position.y*instanceMatrix[1].y);
        float flutter=sin(4.7*uTime+2.6*anchor.x+position.z*3.+position.x*5.);
        float needle=smoothstep(.71,1.28,length(position.xz))*step(.27,length(instanceMatrix[0].xyz));
        transformed.y+=.023*flutter*needle;
        vec3 sway=vec3(.012*flex*flex*gust,0.,.023*flex*cos(uTime*1.6+anchor.x*.28));
        transformed+=vec3(dot(instanceMatrix[0].xyz,sway),dot(instanceMatrix[1].xyz,sway),dot(instanceMatrix[2].xyz,sway))/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz));
      `);
    };
    const mesh=new T.InstancedMesh(geo,material,items.length);
    items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
    mesh.receiveShadow=true;scene.add(mesh);
  }
}
function makeDice(scene){
  const box=new T.BoxGeometry(1,1,1,10,10,10);
  const verts=box.attributes.position;
  for(let i=0;i<verts.count;i++){
    const v=new V().fromBufferAttribute(verts,i),core=v.clone().clampScalar(-.392,.392);
    v.sub(core).normalize().multiplyScalar(.108).add(core);
    verts.setXYZ(i,v.x,v.y,v.z);
  }
  box.computeVertexNormals();
  const faces=[2,5,1,6,3,4].map(number=>{
    const canvas=document.createElement('canvas');canvas.width=canvas.height=128;
    const g=canvas.getContext('2d');g.fillStyle='#ffefc7';g.fillRect(0,0,128,128);
    const dots=number%2?[4]:[];
    if(number>1)dots.push(0,8);
    if(number>=4)dots.push(2,6);
    if(number===6)dots.push(3,5);
    for(const dot of dots){
      g.fillStyle=number===1?'#ca2718':'#172435';
      g.beginPath();g.arc(30+dot%3*34,30+Math.floor(dot/3)*34,number===1?16:10,0,Math.PI*2);g.fill();
    }
    const texture=new T.CanvasTexture(canvas);texture.encoding=T.sRGBEncoding;
    return new T.MeshPhongMaterial({map:texture,shininess:65});
  });
  const dice=Array.from({length:3},()=>{
    const die=new T.Mesh(box,faces);die.visible=false;die.castShadow=true;scene.add(die);return die;
  });
  const half=Math.PI/2;
  const angles=[null,[0,0],[0,half],[-half,0],[half,0],[0,-half],[Math.PI,0]];
  return (move,age,car)=>{
    dice.forEach((die,i)=>{
      const value=move?.dice[i];
      die.visible=!!value&&age<1650;
      if(!die.visible)return;
      const plan=move.throwPlan[i],time=age/1000;
      const {start,hits,spin,yaw}=plan;
      const t=T.MathUtils.clamp((time-start)/(hits.at(-1)-start),0,1);
      const flight=T.MathUtils.clamp((time-start)/(hits[0]-start),0,1);
      let hop=plan.height*(1-flight*flight);
      for(let j=1;j<hits.length;j++){
        if(time>=hits[j-1]&&time<hits[j]){
          hop=plan.height/(hits[0]-start)**2*(time-hits[j-1])*(hits[j]-time);
        }
      }
      const size=.94*Math.min(1,(1650-age)/170);
      const [rx,rz]=angles[value];
      const turns=(1-t)**2*2*Math.PI*spin;
      die.rotation.set(rx+turns,yaw+turns*.27,rz+turns*plan.rollAxis,'YXZ');
      die.scale.setScalar(size);
      const along=plan.along-plan.travel*(1-t)**2;
      const across=plan.across+plan.sweep*(1-t)**2+plan.sideDrift*Math.sin(t*Math.PI)-car.userData.lane*.78;
      die.position.copy(car.position).add(new V(along,0,across).applyAxisAngle(new V(0,1,0),car.rotation.y));
      const station=T.MathUtils.clamp(car.userData.station+along/3.32,0,finish);
      const {x,z}=die.position;
      const y=deck(station,x,z);
      const d=path.getTangentAt(station/finish);
      const dx=deck(station+d.x*.03,x+.1,z)-deck(station-d.x*.03,x-.1,z);
      const dz=deck(station+d.z*.03,x,z+.1)-deck(station-d.z*.03,x,z-.1);
      const up=new V(-dx,.2,-dz).normalize();
      // Project the rounded cube onto the road normal to keep corners above the road.
      const normal=new V(0,1,0).applyQuaternion(die.quaternion.clone().invert());
      const support=.392*(Math.abs(normal.x)+Math.abs(normal.y)+Math.abs(normal.z))+.108;
      die.position.y=y+size*support/up.y+hop+.007;
      die.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(new V(0,1,0),up));
    });
    return dice;
  };
}
function controls(canvas,focus){
  const view={yaw:0,zoom:1,tilt:1,touched:false};
  const fingers=new Map();
  const explore=document.getElementById('explore');
  function setExplore(on){
    view.pan=on?focus.clone():null;
    view.touched=true;
    explore.setAttribute('aria-pressed',String(on));
    explore.textContent=on?'Folgen':'Erkunden';
    document.getElementById('orbit').hidden=!on;
  }
  explore.onclick=()=>setExplore(!view.pan);
  const orbit=document.getElementById('orbit');
  orbit.onclick=()=>{view.yaw+=Math.PI/6;};
  view.explore=setExplore;
  canvas.style.touchAction='none';
  function distance(){
    const [a,b]=[...fingers.values()];
    return Math.hypot(a.x-b.x,a.y-b.y);
  }
  function zoom(factor){
    view.touched=true;
    view.zoom=T.MathUtils.clamp(view.zoom*factor,.55,3.8);
  }
  document.getElementById('near').onclick=()=>zoom(.8);
  document.getElementById('far').onclick=()=>zoom(1.25);
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    view.touched=true;
  };
  canvas.onpointermove=e=>{
    const prior=fingers.get(e.pointerId);
    if(!prior)return;
    const pair=()=>[...fingers.values()];
    const angle=([a,b])=>Math.atan2(b.y-a.y,b.x-a.x);
    const before=fingers.size===2?distance():0;
    const bearing=before?angle(pair()):0;
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(before){
      zoom(before/Math.max(1,distance()));
      if(view.pan){
        const delta=angle(pair())-bearing;
        view.yaw+=Math.atan2(Math.sin(delta),Math.cos(delta));
        view.tilt=T.MathUtils.clamp(view.tilt+(e.clientY-prior.y)*.0025,.45,2.7);
      }
    }else if(view.pan&&!(e.buttons&2)&&!e.shiftKey){
      const scale=13*view.zoom/canvas.clientHeight;
      const dx=(prior.x-e.clientX)*scale,dz=(prior.y-e.clientY)*scale*1.42;
      const angle=view.yaw+.67;
      view.pan.x=T.MathUtils.clamp(view.pan.x+dx*Math.cos(angle)+dz*Math.sin(angle),-62,62);
      view.pan.z=T.MathUtils.clamp(view.pan.z-dx*Math.sin(angle)+dz*Math.cos(angle),-30,30);
      view.pan.y=ground(view.pan.x,view.pan.z)+.5;
    }else{
      view.yaw-=(e.clientX-prior.x)*.006;
      view.tilt=T.MathUtils.clamp(view.tilt+(e.clientY-prior.y)*.005,.72,2.7);
    }
  };
  canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>fingers.delete(e.pointerId);
  canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(e.deltaY*.001));};
  document.getElementById('center').onclick=()=>{
    setExplore(false);
    Object.assign(view,{yaw:0,zoom:1,tilt:1,touched:true});
  };
  return view;
}
function mapView(samples){
  const mini=document.getElementById('mini'),g=mini.getContext('2d');
  return (cars,selected)=>{
    g.setTransform(2,0,0,2,128,64);g.clearRect(-64,-32,128,64);
    g.strokeStyle='#e7e4c9';g.lineWidth=2.1;g.lineJoin='round';
    g.beginPath();samples.forEach(p=>g.lineTo(p.x,p.z));g.stroke();
    for(const car of cars.filter(c=>c.visible).sort((a,b)=>(a===selected)-(b===selected))){
      g.fillStyle=colors[car.userData.seat];g.strokeStyle=car===selected?'white':'#15211c';
      g.lineWidth=1.2;g.beginPath();g.arc(car.position.x,car.position.z,car===selected?4:2.7,0,Math.PI*2);g.fill();g.stroke();
    }
  };
}

// Allocate bays only at actual stops. A passing car plans its own line
// through the gaps without changing the transforms of any bystanders.
function layout(players,seat=-1,position=0,side=0){
  const stops=players.map((p,i)=>i===seat?position:p.position);
  const sides=players.map((p,i)=>(i===seat&&side)||p.lane||(i%2?1:-1));
  return stops.map((n,i)=>{
    const row=stops.flatMap((p,j)=>p===n?[j]:[]).sort((a,b)=>sides[a]-sides[b]||a-b);
    if(!n||n>finish||row.length===1)return {lane:sides[i]*1.325,scale:1};
    const pitch=Math.min(2.65,5.46/row.length);
    return {lane:(row.indexOf(i)-(row.length-1)/2)*pitch,scale:Math.min(1,pitch/1.76)};
  });
}
function planDrive(players,move){
  const parked=layout(players);
  if(!move)return ()=>parked;
  const {seat,from,landed,to,fromLane,landedLane}=move;
  const before=layout(players,seat,from,fromLane);
  const stop=layout(players,seat,landed,landedLane);
  function leg(a,b,start,end){
    const length=Math.abs(b-a),dir=Math.sign(b-a);
    const obstacles=[...new Set(players.flatMap((p,j)=>j!==seat&&(p.position-a)*dir>0&&
      (b-p.position)*dir>0?[p.position]:[]))].sort((x,y)=>(x-y)*dir);
    const checkpoints=[{at:0,...start[seat]}];
    for(const pos of obstacles){
      const occupants=players.flatMap((p,j)=>j!==seat&&p.position===pos?[start[j]]:[]);
      const last=checkpoints.at(-1);
      const at=Math.abs(pos-a);
      let lane=-Math.sign(occupants[0].lane)*1.325,scale=1;
      if(occupants.length>1){
        // Two cars leave a narrow centre aisle. Larger packs use the verge.
        lane=occupants.length===2?0:(Math.sign(last.lane)||1)*2.91;
        scale=occupants.length===2?.55:.48;
      }
      checkpoints.push({at,lane,scale});
    }
    checkpoints.push({at:length,...end[seat]});
    return n=>{
      const distance=Math.abs(n-a);
      if(!length||distance>=length)return end;
      const slots=start.map((v,j)=>{
        const weight=players[j].position===a?smooth(distance,.75,1.9):1-smooth(length-distance,.8,2.4);
        return {lane:T.MathUtils.lerp(v.lane,end[j].lane,weight),scale:T.MathUtils.lerp(v.scale,end[j].scale,weight)};
      });
      const k=checkpoints.findIndex(c=>c.at>distance);
      const prev=checkpoints[k-1],next=checkpoints[k];
      const gap=next.at-prev.at;
      const margin=Math.min(.85,gap*.21);
      const f=smooth(distance,Math.max(prev.at+margin,next.at-3.7),next.at-margin);
      slots[seat]={lane:T.MathUtils.lerp(prev.lane,next.lane,f),scale:T.MathUtils.lerp(prev.scale,next.scale,f)};
      return slots;
    };
  }
  const main=leg(from,landed,before,stop),bonus=leg(landed,to,stop,parked);
  return (n,after)=>after?bonus(n):main(n);
}

function grandstands(stage){
  const fans=[],frame=kit();
  const block=(c,p,s)=>frame.add(cube,c,p,s);
  // Keep the entire gap between start and finish clear. The main stand
  // looks along the starting grid and the lower side stand faces the cars.
  const benches=[[-62.1,14.1,Math.PI/2,10],[-52.6,8.85,0,17],[-63.92,24.8,Math.PI/2,11]];
  for(const [x,z,angle,seats] of benches){
    const place=(dx,y,dz)=>[x+dx*Math.cos(angle)+dz*Math.sin(angle),y,z+dz*Math.cos(angle)-dx*Math.sin(angle)];
    const beam=(c,dx,y,dz,w,h,d)=>frame.add(cube,c,place(dx,y,dz),[w,h,d],[0,angle,0]);
    const width=seats*.88;
    for(let row=0;row<3;row++){
      const level=1.38+row*.63;
      beam('#283f50',0,level/2,-row*.79,width,level,.82);
      beam('#daa966',0,level,-row*.79,width,.09,.83);
      for(let j=0;j<seats;j++){
        const dx=(j-(seats-1)/2)*.88;
        fans.push({at:place(dx,level,-row*.79),angle});
        beam(j%2?'#f8eadd':'#b62d21',dx,level-.32,-row*.79+.42,.88,.31,.045);
      }
    }
    for(const side of [-1,1]){
      beam('#e6c594',side*width*.49,2.4,-1.92,.1,4.8,.1);
      beam('#9c3328',side*width*.49,4.65,-.69,.13,.14,2.8);
    }
    for(let j=0;j<seats;j++){
      const dx=(j-(seats-1)/2)*.88,c=j%2?'#fff5ce':'#c72f23';
      beam(c,dx,4.79,-.85,.88,.12,2.78);
      beam(c,dx,4.6,.51,.88,.27,.11);
    }
  }
  // Finish apron, gold coach lines and a checkerboard frieze behind the podium.
  for(let j=0;j<12;j++)for(let k=0;k<2;k++)
    block((j+k)%2?'#fffbed':'#162235',[-47.79-k*.34,.132,21.75+j*.5],[.34,.023,.5]);
  for(const z of [22.96,27.37])block('#fbd16a',[-55,.108,z],[15.92,.012,.09]);
  for(let j=0;j<36;j++)for(let row=0;row<2;row++)
    block((j+row)%2?'#fff8dd':'#192637',[-62.65+j*.43,.56+row*.43,19.65],[.43,.43,.15]);
  for(let j=0;j<6;j++){
    const x=-62.22+j*2.44;
    for(const side of [-1,1])block('#f8dfae',[x+side*1.14,.11,25.28],[.045,.012,3.83]);
  }
  frame.build(stage,{ink:false});
  const base=new T.Object3D(),limb=new T.Object3D();
  const clothing=['#de4932','#f8c243','#238484','#4571c7','#f9ecd4','#d25573'];
  const skin=['#e3a06f','#ffca96','#99583a','#c97c50'];
  function batch(geometry,n,palette){
    const b=new T.InstancedMesh(geometry,new T.MeshLambertMaterial(),n);
    for(let i=0;i<n;i++)b.setColorAt(i,new T.Color(palette[(i*13+Math.floor(i/7))%palette.length]).convertSRGBToLinear());
    b.frustumCulled=false;stage.add(b);return b;
  }
  const n=fans.length,round=ball(10,7);
  const shirts=batch(round,n,clothing),heads=batch(round,n,skin),caps=batch(round,n,clothing.slice().reverse());
  const hands=batch(round,2*n,skin),arms=batch(round,2*n,clothing),eyes=batch(round,2*n,['#211a20']);
  const pose=(mesh,i,x,y,z,w,h,d,angle=0)=>{
    limb.position.set(x,y,z);limb.scale.set(w,h,d);limb.rotation.z=angle;
    limb.updateMatrix();mesh.setMatrixAt(i,limb.matrix.premultiply(base.matrix));
  };
  return (time,cheer)=>{
    fans.forEach(({at,angle},i)=>{
      const wave=time*8+i*1.7,jump=Math.max(0,Math.sin(wave))*cheer;
      base.position.set(...at);base.position.y+=jump*.25;
      base.rotation.y=angle+.13*Math.sin(time+i);base.updateMatrix();
      pose(shirts,i,0,.36,0,.235,.38,.16);
      pose(heads,i,0,.83,0,.23,.25,.22);
      pose(caps,i,0,1.005,.047,.255,.111,.275);
      for(const s of [-1,1]){
        const j=i*2+(s>0?1:0),a=.39+cheer*(1.9+.43*Math.sin(wave+s));
        const dx=s*Math.sin(a),dy=-Math.cos(a);
        pose(eyes,j,s*.086,.85,.204,.023,.039,.022);
        pose(arms,j,s*.18+dx*.25,.55+dy*.25,0,.071,.29,.076,s*a);
        pose(hands,j,s*.18+dx*.53,.55+dy*.53,0,.09,.1,.086);
      }
    });
    for(const b of [shirts,heads,caps,hands,arms,eyes])b.instanceMatrix.needsUpdate=true;
  };
}

function finishArea(scene,cars){
  const stage=new T.Group();scene.add(stage);
  const slots=[0,-1,1,-2,2,-3];
  const standX=rank=>-54.9+slots[rank-1]*2.44;
  const height=rank=>[0,1.88,1.44,1.09,.65,.65,.65][rank];
  part(stage,cube,'#263744',-55,.01,24.7,16.7,.09,10.6);
  part(stage,cube,'#a32a29',-55,.074,24.8,16.6,.04,5.3);
  const crowd=grandstands(stage);
  for(let rank=1;rank<=6;rank++){
    const x=standX(rank),h=height(rank);
    part(stage,cube,'#253a49',x,h/2,21.5,2.36,h,2.4);
    part(stage,cube,['','#ffc33d','#dce9ec','#c67a46'][rank]||'#488182',x,h,21.5,2.4,.13,2.45);
    const label=document.createElement('canvas');label.width=label.height=128;
    const g=label.getContext('2d');g.fillStyle='#ffefc8';g.font='italic 900 110px sans-serif';g.textAlign='center';g.fillText(rank,64,105);
    const number=new T.Mesh(new T.PlaneGeometry(.76,Math.min(.86,h)),new T.MeshBasicMaterial({map:new T.CanvasTexture(label),transparent:true}));
    number.position.set(x,h*.5,22.72);stage.add(number);
  }
  const drivers=cars.map(car=>{
    const model=car.userData.pilot.clone();
    const figure=new T.Group();figure.add(model);stage.add(figure);
    model.position.set(0,.52,0);
    for(const s of [-1,1])part(figure,tube,'#252537',0,.28,s*.14,.12,.58,.12);
    figure.rotation.y=-Math.PI/2;
    return figure;
  });
  const confetti=[];
  for(let i=0;i<64;i++){
    confetti.push(part(stage,cube,colors[i%6],-54+Math.sin(i*12)*7,4,22+Math.cos(i)*2,.103,.19,.04));
  }
  return (players,move,t,time,age,reduced)=>{
    const cheering=move?.rank?smooth(age,3520,3980)*(1-smooth(age,6200,7300)):0;
    crowd(time,cheering);
    drivers.forEach((figure,i)=>{
      const p=players[i],car=cars[i];
      const arrived=p?.rank&&p.position>finish;
      const progress=move?.seat===i&&!reduced?T.MathUtils.clamp((age-3860)/1860,0,1):1;
      figure.visible=!!arrived&&progress>.96;
      car.userData.pilot.visible=!figure.visible;
      if(!arrived)return;
      const x=standX(p.rank);
      // Pull around the parked cars before turning into the assigned bay.
      if(progress>0){
        const across=smooth(progress,.25,.78),reverse=smooth(progress,.76,1);
        car.position.x=T.MathUtils.lerp(-48.3,x,across);
        car.position.z=T.MathUtils.lerp(car.position.z,29.03,smooth(progress,0,.29))-3.73*reverse;
        car.position.y=.12;
        car.rotation.y=-Math.PI+Math.PI*.5*(smooth(progress,0,.12)-smooth(progress,.2,.39)+smooth(progress,.64,.8));
      }
      figure.position.set(x,height(p.rank)+.08+Math.abs(Math.sin(time*4+i))*.16,21.5);
      figure.rotation.z=.09*Math.sin(time*5+i);
    });
    confetti.forEach((piece,i)=>{
      piece.visible=!!move?.rank&&t>.8&&age<moveDuration(move)+3800;
      piece.position.y=6-((time*1.8+i*.39)%6);
      piece.rotation.set(time*3+i,time+i,time*5);
    });
  };
}

function fuelStop(scene){
  const pump=new T.Group();
  scene.add(pump);
  part(pump,cube,'#db3d22',0,.66,0,.68,1.32,.56);
  part(pump,cube,'#ffecbb',0,1.2,0,.75,.66,.63);
  part(pump,cube,'#123c42',0,1.22,.33,.51,.31,.05);
  part(pump,sphere,'#ffd749',0,1.82,0,.28,.28,.12);
  const hose=new T.CatmullRomCurve3([new V(.32,1.3,0),new V(.7,1,0),new V(.66,.27,0),new V(.36,.86,.12)]);
  pump.add(new T.Mesh(new T.TubeGeometry(hose,26,.046,8,false),new T.MeshPhongMaterial({color:0x20201c})));
  const p=point(markers[7]-.5),d=path.getTangentAt((markers[7]-.5)/finish);
  pump.position.copy(p).add(new V(d.z*3.65,0,-d.x*3.65));
  pump.position.y=ground(pump.position.x,pump.position.z);
  pump.rotation.y=-Math.atan2(d.z,d.x);
  const meter=part(pump,cube,'#ffde60',0,1.22,.365,.4,.11,.015);
  return (t,filling)=>{
    pump.children[3].rotation.y=t*1.7;
    meter.scale.x=.41*(1-.94*smooth(filling,0,.2)*(1-smooth(filling,.68,.94)));
    meter.position.x=(meter.scale.x-.41)/2;
  };
}

// Blend camera angles on an arc so the camera never travels through the car
// when the player was looking at the opposite side of the road.
function followEvent(camera,focus,car,move,progress,weight,aspect,available,topView){
  const axis=new V(0,1,0);
  const orbit=new T.Spherical().setFromVector3(camera.position.clone().sub(focus));
  const yaw=car.rotation.y+(move.event===7?-.42+.39*progress:.56-.32*progress);
  const turn=yaw-orbit.theta;
  orbit.theta+=Math.atan2(Math.sin(turn),Math.cos(turn))*weight;
  orbit.phi=T.MathUtils.lerp(orbit.phi,1.08+.115*Math.sin(progress*Math.PI),weight);
  const width=move.event===7?5.8:move.event===1?4.7:5.65;
  const distance=Math.max(width/aspect,3.8/available)/(2*Math.tan(camera.fov*Math.PI/360));
  // Widen the lens on narrow screens instead of backing up through the forest.
  const radius=Math.min(distance,6.1);
  camera.zoom=T.MathUtils.lerp(1,radius/distance,weight);
  camera.updateProjectionMatrix();
  orbit.radius=Math.exp(T.MathUtils.lerp(Math.log(orbit.radius),Math.log(radius),weight));
  const center=car.position.clone();
  center.add(new V(move.event===7?-.18:.32,move.event===1 ? .59 : .88,0).applyAxisAngle(axis,car.rotation.y));
  // Finish travelling across the board before descending into the close-up.
  const aim=focus.clone().lerp(center,1-(1-weight)**3);
  camera.position.copy(aim).add(new V().setFromSpherical(orbit));
  if(topView)camera.up.set(Math.cos(weight*Math.PI/2),Math.sin(weight*Math.PI/2),0);
  camera.lookAt(aim);
}

export function attachTrack(canvas,settings){
  const renderer=new T.WebGLRenderer({canvas,antialias:true});
  renderer.outputEncoding=T.sRGBEncoding;
  renderer.setPixelRatio(Math.min(matchMedia('(pointer: coarse)').matches?1.5:2,devicePixelRatio));
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.1,1200);
  scene.background=new T.Color('#152e39');
  const sky=document.createElement('canvas');sky.width=2;sky.height=512;
  const skyCtx=sky.getContext('2d'),sunset=skyCtx.createLinearGradient(0,0,0,512);
  sunset.addColorStop(0,'#65b9f1');sunset.addColorStop(.5,'#fff4d5');sunset.addColorStop(1,'#bbdeec');
  skyCtx.fillStyle=sunset;skyCtx.fillRect(0,0,2,512);
  scene.background=new T.CanvasTexture(sky);scene.background.encoding=T.sRGBEncoding;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  scene.add(new T.HemisphereLight(0xfffbee,0xd4e3de,.94));
  const sun=new T.DirectionalLight(0xffefd0,1.03);sun.position.set(35,65,-32);scene.add(sun);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-76,right:76,top:58,bottom:-58,near:1,far:180});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0003;
  const board=new T.Mesh(landscape(),new T.MeshLambertMaterial({map:boardTexture(),vertexColors:true}));
  board.rotation.x=-Math.PI/2;scene.add(board);board.receiveShadow=true;
  let seed=283;
  const random=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296);
  const samples=path.getSpacedPoints(720);
  const drawMap=mapView(samples);
  const clock={value:0},focus=new V(-47,0,14),eye=new V(-37,7,24);
  const view=controls(canvas,focus);
  makeRoad(scene);
  river(scene,clock);
  const jump=trout(scene);
  lakeside(scene,clock);
  scene.add(createMountains(random));
  for(const z of [10.5,17.7]){
    part(scene,cube,'#dbd6bc',-42,2,z,.24,4,.24);
    for(let i=0;i<12;i++){
      part(scene,cube,i%2?'#e7442e':'#f8eaca',-46+i*1.6,.33,z,1.58,.65,.38);
    }
  }
  const banner=document.createElement('canvas');banner.width=1024;banner.height=128;
  const ink=banner.getContext('2d');ink.fillStyle='#b9311c';ink.fillRect(0,0,1024,128);
  ink.fillStyle='#fff3d4';ink.font='italic 900 85px sans-serif';ink.textAlign='center';ink.fillText('KURVENPOKAL',512,96);
  const flag=new T.CanvasTexture(banner);flag.encoding=T.sRGBEncoding;
  const arch=part(scene,cube,'#c24b35',-42,4,14.1,.2,1,7.6);
  arch.material=new T.MeshBasicMaterial({map:flag});
  const fade={value:0},sites=[],animals=[],cottages=[];
  function reserve(x,z,clearance,r){
    if(x< -37&&z>4||shoreline(x,z)<r||routeSamples.some(p=>(p.x-x)**2+(p.z-z)**2<clearance**2))return false;
    if(sites.some(([cx,cz,other])=>(cx-x)**2+(cz-z)**2<(r+other)**2))return false;
    sites.push([x,z,r]);
    return true;
  }
  for(let i=0;i<1500&&cottages.length<9;i++){
    const x=random()*98-48,z=random()*51-26;
    if(reserve(x,z,6.35,3.8))cottages.push([x,z]);
  }
  // Reserve the entire route before planting trees, including clearance
  // for antlers and tails. Family groups share a path and stagger their gait.
  for(let i=0;i<4800&&animals.length<33;i++){
    const x=random()*112-56,z=random()*52-26;
    const herd=animals.length<9&&i<2000;
    const radius=herd?3.15:i<1600&&animals.length<18?1.95:i<3200?1.12:.72;
    if(!reserve(x,z,radius+4.42,radius+1.36))continue;
    const phase=random()*6.28,pace=herd?.32:.48+random()*.23;
    for(let j=0;j<(herd?3:1);j++){
      const trail={radius,phase,pace,offset:-j*.99,size:j?1-.14*j:1};
      const fox=!herd&&animals.length%3===0;
      animals.push(fox?createFox(scene,x,z,phase,ground,trail):
        createWildlife(scene,x,z,herd||animals.length%3===1,ground,trail));
    }
  }
  const targets=Array.from({length:4},()=>new V());
  woodland(scene,random,samples,clock,targets,fade,sites);
  const rollDice=makeDice(scene);
  const chimneys=[];
  for(const [index,[x,z]] of cottages.entries()){
    const house=createCottage(index);
    const y=Math.max(.01,ground(x,z));
    house.position.set(x,y,z);
    scene.add(house);
    chimneys.push([x+1.3,y+3.85,z-.42]);
  }
  // Check rigid scenery separately from the instanced trees.
  const scenery=scene.children.filter(obj=>obj.visible&&(obj.isMesh||obj.isGroup&&obj.children[0]?.isMesh)&&!obj.isInstancedMesh&&!obj.userData.walker&&obj!==board&&obj.position.y>0&&obj.position.length()<75);
  const sight=new T.Line3(),nearest=new V();
  const bounds=scenery.map(obj=>{
    obj.updateMatrixWorld();
    return new T.Box3().setFromObject(obj).expandByScalar(.78);
  });
  const sightRay=new T.Ray();
  function clearSight(car){
    sight.start.copy(camera.position);
    sight.end.copy(car.position).y+=.74;
    sightRay.origin.copy(sight.start);
    sight.delta(sightRay.direction).normalize();
    const length=sight.distanceSq();
    scenery.forEach((obj,i)=>{
      const box=bounds[i];
      obj.visible=!fade.value||(!box.containsPoint(sight.start)&&
        (!sightRay.intersectBox(box,nearest)||nearest.distanceToSquared(sight.start)>length));
    });
  }
  const cars=colors.map(createRoadster);scene.add(...cars);
  const celebrate=finishArea(scene,cars);
  const ambience=createAmbience(scene,{ground,random,chimneys,clear:(x,z)=>shoreline(x,z)>1.2&&!(x< -37&&z>7)&&
    !routeSamples.some(p=>(p.x-x)**2+(p.z-z)**2<14.5)&&!sites.slice(0,cottages.length).some(([cx,cz,r])=>(cx-x)**2+(cz-z)**2<r*r)});

  const pump=fuelStop(scene);
  const indicator=new T.Mesh(new T.RingGeometry(1.49,1.56,56),new T.MeshBasicMaterial({color:0xffda73,transparent:true,opacity:.85}));
  indicator.rotation.x=-Math.PI/2;
  scene.add(indicator);
  scene.traverse(obj=>{if(obj.isMesh&&obj!==board&&!obj.material.transparent&&!obj.userData.ink)obj.castShadow=true;});
  let players=[],move=null,overview=false,activeSeat=0,drive=null;
  const reduced={get matches(){return !settings.motion;}};
  const begin=performance.now();

  const panel=document.querySelector('.panel');
  const header=document.querySelector('header');
  const mobile=matchMedia('(max-width:740px),(max-height:530px)');
  let previousFrame=0,dirty=true,panelTop;
  new ResizeObserver(()=>{dirty=true;}).observe(panel);
  let show=null;
  const pit=document.getElementById('pit');
  const pitCard=pit.querySelector('.pit-card');
  let entrance,firstReaction;
  function showBoard(move,name,title,rule,icon){
    const bonus=move.event===4||move.event===7||move.event===8&&move.effect>0;
    pit.dataset.kind=bonus?'bonus':move.event===8&&!move.effect?'photo':'penalty';
    document.getElementById('pit-name').textContent=name;
    document.getElementById('pit-field').textContent='Nr. '+move.event+' · '+(move.landed*50).toLocaleString('de-DE')+' m';
    document.getElementById('pit-title').textContent=title;
    document.getElementById('pit-rule').textContent=rule;
    document.getElementById('pit-icon').setAttribute('href','#'+icon);
    pit.hidden=false;
    if(reduced.matches)return;
    // Drive the sign from the very same clock as the car, including slow frames.
    entrance=pitCard.animate([
      {transform:'translateX(110vw) rotate(13deg)',offset:0},
      {transform:'translateX(110vw) rotate(13deg)',offset:.045,easing:'cubic-bezier(.15,.7,.25,1)'},
      {transform:'translateX(-4%) rotate(-3deg)',offset:.16,easing:'ease-in-out'},
      {transform:'translateX(1%) rotate(1deg)',offset:.205,easing:'ease-out'},
      {transform:'rotate(-1deg)',offset:.25},
      {transform:'rotate(-1deg)',offset:.89,easing:'ease-in-out'},
      {transform:'translateX(3%) rotate(2deg)',offset:.92,easing:'ease-in'},
      {transform:'translateX(-110vw) rotate(-12deg)',offset:1}
    ],{duration:sceneTime,fill:'both'});
    entrance.pause();
  }
  const exclamation=document.createElement('span');
  exclamation.id='exclamation';
  exclamation.hidden=true;
  canvas.parentNode.append(exclamation);
  function endShow(){
    if(!show)return;
    show.close();
    entrance?.cancel();
    entrance=null;
    pit.hidden=true;
    exclamation.hidden=true;
    document.body.classList.remove('on-field');
    show=null;
    renderer.shadowMap.needsUpdate=true;
    dirty=true;
  }
  function frame(now){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const resized=w!==canvas.userWidth||h!==canvas.userHeight;
    const pendingScene=move?.event&&(now-move.start<moveDuration(move)+300);
    if(reduced.matches&&!resized&&!dirty&&!view.touched&&!pendingScene&&!show)return;
    canvas.userWidth=w;canvas.userHeight=h;dirty=false;
    if(move&&now-move.start<moveDuration(move)+300&&now-previousFrame>72){
      renderer.shadowMap.needsUpdate=true;
      previousFrame=now;
    }
    if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio()))renderer.setSize(w,h,false);
    camera.aspect=w/h;camera.zoom=1;
    const portrait=mobile.matches&&(w<h||h>530);
    const panelRect=panel.getBoundingClientRect();
    const right=portrait?w:panelRect.left;
    const top=header.offsetHeight;
    // A mobile results panel shrinks when the dice readout is hidden.
    // Keep its previous inset until the physical dice have left the road.
    if(resized||!panelTop||!move||now-move.start>=1650)panelTop=panelRect.top;
    const bottom=portrait?panelTop:mobile.matches&& !overview?h-56:h;
    const available=Math.max(120,bottom-top);
    const centerY=top+available*.5;
    const elapsed=(now-begin)/1000;

    const age=move?now-move.start:Infinity;
    const sceneAge=move?.event?age-arrivalTime(move):-1;
    const onField=!!move?.event&&sceneAge>=0&&sceneAge<sceneTime;
    const progress=reduced.matches&&onField ? .54 : T.MathUtils.clamp(sceneAge/sceneTime,0,1);
    const framing=move?.event?smooth(sceneAge,-720,770)*(1-smooth(sceneAge,sceneTime-860,sceneTime+230)):0;
    if(!onField)endShow();
    clock.value=reduced.matches?0:elapsed;
    for(const animate of animals)animate(clock.value);
    jump(clock.value);
    pump(clock.value,onField&&move.event===7?progress:0);
    const t=reduced.matches?1:move?.event?T.MathUtils.clamp((age-1650)/(arrivalTime(move)-1650),0,1)
      :move?T.MathUtils.clamp((age-1650)/Math.max(1,(move.rank?4900:moveDuration(move))-1650),0,1):1;
    const seated=players.length?players:[0,1,2].map(seat=>({seat,position:0}));
    const positions=seated.map(p=>p.position);
    if(move&&seated[move.seat]){
      let u=move.rank?Math.min(1,t/.68):t;
      if(move.salute&&!reduced.matches){
        const middle=passTime(move),travel=arrivalTime(move)-2800;
        const extra=1150*smooth(age,middle-950,middle+950);
        u=T.MathUtils.clamp((age-1650-extra)/travel,0,1);
      }
      const bonus=reduced.matches?Number(sceneAge>=sceneTime):smooth(sceneAge,sceneTime,sceneTime+1350);
      positions[move.seat]=move.from+(move.landed-move.from)*u*u*(3-2*u)+(move.effect||0)*bonus;
    }
    const slots=drive&&players.length?drive(positions[move?.seat],sceneAge>=sceneTime):layout(seated);
    const greeting=move?.salute&&!reduced.matches?1-smooth(Math.abs(age-passTime(move)),260,720):0;
    cars.forEach((car,i)=>{
      car.visible=i<seated.length;
      if(!car.visible)return;
      const n=positions[i],driving=move?.seat===i;
      const moving=driving&&!reduced.matches&&(t<1||move.effect&&sceneAge<sceneTime+1350);
      if(moving)for(const wheel of car.userData.wheels)wheel.rotation.z=-n*14;
      const station=Math.min(finish,Math.max(0,n-Math.min(.5,n/2)));
      const p=point(station),d=path.getTangentAt(station/finish);
      const slot=slots[i];
      let lane=slot.lane;
      car.scale.setScalar(.68*slot.scale);
      let swerve=0;
      if(moving&&move.passed?.length){
        const distance=Math.min(...move.passed.map(position=>Math.abs(position-n)));
        swerve=Math.max(0,1-distance/2.5)*Math.sin(t*Math.PI);
        swerve*=Math.min(1,distance);
      }
      if(driving&&move.event===7&&!reduced.matches){
        const pullIn=smooth(t,.55,1)*(1-smooth(sceneAge,sceneTime-650,sceneTime+210));
        if(!positions.some((v,j)=>j!==i&&v===markers[7]))lane+=(-1.85-lane)*pullIn;
        // Coast to a stop just inside the square, then push up to the pump.
        const remaining=.86*smooth(t,.62,.96)*(1-smooth(progress,.34,.75));
        p.addScaledVector(d,-remaining);
      }
      p.x-=d.z*lane;p.z+=d.x*lane;
      if(n>finish+.5)p.addScaledVector(d,(n-finish-.5)*1.6);
      if(n<1)p.x-=(1-n)*(1.65+Math.floor(i/2)*3.25);
      car.userData.station=station;
      car.userData.lane=lane;
      car.position.copy(p);
      const elevation=deck(station,p.x,p.z);
      const slope=(deck(station+.16,p.x+d.x*.53,p.z+d.z*.53)-deck(station-.16,p.x-d.x*.53,p.z-d.z*.53))/1.06;
      car.rotation.order='YZX';
      car.position.y=elevation+.022+.014*Math.sin(clock.value*12+i);
      const bank=(deck(station,p.x-d.z*.6,p.z+d.x*.6)-deck(station,p.x+d.z*.6,p.z-d.x*.6))/1.2;
      car.rotation.x=-Math.atan(bank);
      car.rotation.z=Math.atan(slope)+.022*Math.sin(clock.value*6+i)+swerve*.13;
      const bend=path.getTangentAt(Math.min(1,(station+1)/finish)).cross(d).y;
      car.userData.animate(clock.value+i,reduced.matches?0:bend*2);
      car.rotation.y=-Math.atan2(d.z,d.x)+swerve*.13;
      const wave=driving?greeting:0;
      const {arms,head}=car.userData.expression;
      const hand=arms[lane>0?0:1];
      if(car.userData.waving){
        car.userData.waving.rotation.y=0;
        head.rotation.y=0;
        car.userData.waving=null;
      }
      if(wave){
        const side=lane>0?1:-1;
        car.userData.waving=hand;
        hand.rotation.y=side*1.35*wave;
        hand.rotation.z+=wave*(1.14+.49*Math.sin(age*.018));
        head.rotation.y=side*wave*(1.2+.22*Math.sin(age*.012));
        car.userData.pilot.rotation.y+=side*.55*wave;
      }
    });
    celebrate(seated,move,t,clock.value,age,reduced.matches);
    const selected=cars[move&&age<moveDuration(move)?move.seat:activeSeat]||cars[0];
    if(onField){
      if(!show){
        show=attachEvent(move,selected,{colors,part,sphere,cube,tube});
        const [noise,title,rule,icon]=eventText(move);
        firstReaction=noise;
        exclamation.textContent=noise;
        document.body.classList.add('on-field');
        showBoard(move,players[move.seat].name,title,rule,icon);
      }
      if(entrance)entrance.currentTime=sceneAge;
      show.draw(progress);
    }
    indicator.material.opacity=.85*(1-framing);
    indicator.visible=players.length>0;
    indicator.position.copy(selected.position);indicator.position.y+=.045;
    indicator.quaternion.copy(selected.quaternion);
    indicator.rotateX(-Math.PI/2);
    indicator.scale.setScalar(overview?1.95:1+.05*Math.sin(clock.value*4));
    drawMap(cars,selected);
    const driving=!!move&&!reduced.matches&&t>0&&t<1&&move.from!==move.landed;
    ambience(clock.value,players.length&&!reduced.matches&&!onField?selected:null,driving);
    const dice=rollDice(move,age,selected);
    const target=selected.position.clone();
    if(!players.length)target.z+=1;
    const offset=new V(7,7.8,7.7).multiplyScalar(portrait?1.52:1.13);
    if(target.x< -46&&target.z<19)offset.set(5,8,10).multiplyScalar(portrait?1.55:1.04);
    const atPodium=seated[selected.userData.seat]?.position>finish&&selected.position.x< -47&&selected.position.z>20;
    if(atPodium){
      target.set(-55,1.2,23);
      offset.set(.6,6.3,14).multiplyScalar(portrait?1.85:1.26);
    }
    // Frame the road ahead before the throw. No dice-dependent camera changes.
    if(players.length&&!atPodium){
      target.y=deck(selected.userData.station,target.x,target.z)+.68;
      target.add(new V(1.28,0,-selected.userData.lane*.38).applyAxisAngle(new V(0,1,0),selected.rotation.y));
    }
    if(mobile.matches&&!(selected.userData.station>56&&selected.userData.station<62)){
      offset.y=Math.max(offset.y,portrait?10:7);
      offset.multiplyScalar(T.MathUtils.clamp(h/available*.74,.88,1.45));
    }
    if(view.pan){
      target.copy(view.pan);
      offset.set(7,9,8.85);
    }else if(selected.userData.station>56&&selected.userData.station<62){
      offset.set(8,3.8,5);
    }
    offset.applyAxisAngle(new V(0,1,0),view.yaw).multiplyScalar(view.zoom);
    offset.y*=view.tilt;
    if(players.length&&!view.pan&&!overview&&!view.touched&&!atPodium){
      const minimum=Math.max(7.7*h/right,6.1*h/available)/(2*Math.tan(camera.fov*Math.PI/360));
      if(offset.length()<minimum)offset.setLength(minimum);
    }
    if(greeting&&!view.pan&&!overview&&!view.touched){
      target.lerp(selected.position.clone().add(new V(0,.82,0)),greeting*.78);
      offset.multiplyScalar(1-.24*greeting);
    }
    const destination=target.clone().add(offset);
    if(overview){
      target.set(0,0,0);
      const width=portrait?68:134;
      const height=portrait?134:68;
      const distance=Math.max(width*h/right,height*h/available)/(2*Math.tan(camera.fov*Math.PI/360));
      destination.set(0,distance,.01);
    }else if(!reduced.matches&&!players.length&&!view.touched&&elapsed<4.2){
      const f=1-Math.pow(1-elapsed/4.2,3);
      target.lerp(new V(23,0,-4),1-f);
      destination.lerp(new V(35,68,46),1-f);
    }
    const ease=reduced.matches||overview||elapsed<.2||eye.distanceTo(destination)>45||atPodium&&t===1?1:.14;
    eye.sub(focus).lerp(offset,ease);
    focus.lerp(target,ease);
    if(overview||(!view.touched&&!players.length&&elapsed<4.2&&!reduced.matches)){
      eye.copy(destination);
    }else{
      eye.add(focus);
    }
    camera.position.copy(eye);camera.up.set(0,1,0);
    if(overview&&portrait)camera.up.set(1,0,0);
    camera.lookAt(focus);
    // Give the car the upper part of the screen and the pit board the lower part.
    const stage=onField?(reduced.matches?1:smooth(progress,0,.15)*(1-smooth(progress,.89,1))):0;
    const actionHeight=Math.max(100,h*.64-top);
    const actionCenter=T.MathUtils.lerp(centerY,top+actionHeight*.52,stage);
    camera.setViewOffset(w,h,(w-right)/2*(1-stage),h/2-actionCenter,w,h);
    if(framing){
      followEvent(camera,focus,selected,move,progress,reduced.matches?1:framing,
        T.MathUtils.lerp(right,w,stage)/h,T.MathUtils.lerp(available,actionHeight,stage)/h,overview&&portrait);
    }
    if(greeting&&!view.pan&&!overview){
      const head=selected.userData.expression.head.getWorldPosition(new V());
      head.y+=.63;
      camera.updateMatrixWorld();
      head.project(camera);
      exclamation.hidden=false;
      exclamation.textContent=['Tschüüüss!','Na, noch da?','Huhu!','Bis gleich!'][move.throwPlan[0].seed%4];
      exclamation.style.transform='translate('+T.MathUtils.clamp((head.x+1)*w/2,80,right-80)+'px,'+
        T.MathUtils.clamp((1-head.y)*h/2,top+42,bottom-45)+'px) translate(-50%,-100%) rotate(-7deg) scale('+greeting+')';
    }else if(!onField)exclamation.hidden=true;
    if(onField){
      const quip=move.quip&&!reduced.matches&&progress>.63;
      const pop=reduced.matches?1:quip?smooth(progress,.64,.69)*(1-smooth(progress,.86,.92)):
        smooth(progress,.13,.21)*(1-smooth(progress,move.quip ? .49 : .63,move.quip ? .62 : .77));
      const line=quip?move.quip:firstReaction;
      if(exclamation.textContent!==line)exclamation.textContent=line;
      exclamation.hidden=pop===0;
      if(pop){
        camera.updateMatrixWorld();
        const head=selected.userData.expression.head.getWorldPosition(new V());
        head.y+=.82;
        head.project(camera);
        const pad=quip?106:58;
        const x=T.MathUtils.clamp((head.x+1)*w/2,pad,Math.max(pad,w-pad));
        const y=T.MathUtils.clamp((1-head.y)*h/2,top+30,bottom-32);
        exclamation.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-100%) rotate(-9deg) scale('+pop+')';
      }
    }
    fade.value=settings.racing&&((!view.pan&&!overview)||framing>.35)?1:0;
    if(fade.value){
      targets[0].copy(selected.position).y+=.75;
      if(onField){
        selected.userData.pilot.getWorldPosition(targets[1]).y+=.45;
        selected.localToWorld(targets[2].set(1.45,.65,.6));
        selected.localToWorld(targets[3].set(-1.55,.65,.6));
        fade.value=4;
      }else for(const die of dice)if(die.visible)targets[fade.value++].copy(die.position);
    }
    clearSight(selected);
    scene.fog=overview&&!framing?null:mist;
    renderer.render(scene,camera);
  }
  const mist=new T.FogExp2('#e9ebd9',.006);
  renderer.setAnimationLoop(frame);
  return {
    inspect(x,z){
      view.explore(true);
      view.pan.set(x,ground(x,z)+.5,z);
    },
    toggle(){dirty=true;overview=!overview;return overview;},
    reset(){endShow();dirty=true;activeSeat=0;players=[];move=null;drive=null;},
    update(next,last,seat=0){
      endShow();
      activeSeat=seat;dirty=true;renderer.shadowMap.needsUpdate=true;players=next;
      drive=planDrive(next,last);
      move=last?{...last,start:reduced.matches&&!last.event?-10000:performance.now()}:null;
    }
  };
}
