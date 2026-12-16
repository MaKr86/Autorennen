import {markers,finish,moveDuration,sceneTime,arrivalTime} from './race.mjs';
export const colors=['#ec3026','#25bca9','#ffd154','#4484dc','#282133','#fff4dc'];
import {attachEvent,eventText} from './show.js';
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
const stream=new T.CatmullRomCurve3([[59,-29],[55,-19],[46,-14],[40,-10],[36,-4],[37,3],[43,7],[49,8],[54,15],[61,21]].map(([x,z])=>new V(x,0,z)));
const streamWidth=t=>1.86+Math.sin(Math.PI*t)**2*2.5+.25*Math.sin(t*37);
// Signed distance to the water's edge on the same grid as the terrain.
const shore=new Float32Array(513*257).fill(20);
for(let i=0;i<=360;i++){
  const t=i/360,p=stream.getPointAt(t),r=streamWidth(t);
  const cx=(p.x+64)*4,cz=(p.z+32)*4;
  for(let j=Math.max(0,Math.floor(cz-32));j<=Math.min(256,cz+32);j++){
    for(let k=Math.floor(cx-32);k<=Math.min(512,cx+32);k++){
      const index=j*513+k;
      shore[index]=Math.min(shore[index],Math.hypot(k-cx,j-cz)/4-r);
    }
  }
}
function shoreline(x,z){
  return shore[Math.round((z+32)*4)*513+Math.round((x+64)*4)]??20;
}
const crossing=point(59);
function hill(x,z,lower=true){
  const edge=smooth(63-Math.abs(x),0,6)*smooth(31-Math.abs(z),0,5);
  const relief=.85+.48*Math.sin(x*.16+z*.13)+.29*Math.cos(z*.32-x*.11);
  const cut=.84*(1-smooth(Math.hypot(x-crossing.x,z-crossing.z),3,9));
  return relief*edge*(1-smooth(x,20,31))*(1-smooth(-x,26,38)*smooth(z,1,9))-(lower?cut:0);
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
  return -1.24+(land+1.24)*bank;
}
const crossings=[[26,32,28,30.9],[32,39,34,37],[113,120,115,117.6],[122,131,124.4,128.6]];
function bridge(n){
  for(const [a,b,left,right] of crossings){
    if(n>=a&&n<=b)return 1.17*smooth(n,a,left)*(1-smooth(n,right,b));
  }
  return 3.72*smooth(n,63.7,68.1)*(1-smooth(n,70.6,76.1));
}
function deck(n,x,z){
  return .068+hill(x,z,n<64||n>76)+bridge(n);
}
function landscape(){
  const geometry=new T.PlaneGeometry(128,64,512,256);
  const positions=geometry.attributes.position;
  for(let i=0;i<positions.count;i++){
    positions.setZ(i,ground(positions.getX(i),-positions.getY(i)));
  }
  positions.needsUpdate=true;
  geometry.computeVertexNormals();
  return geometry;
}
function pavement(){
  const canvas=document.createElement('canvas');
  canvas.width=2048;canvas.height=2560;
  const ctx=canvas.getContext('2d');
  for(let i=0;i<finish;i++){
    ctx.save();ctx.translate(i%16*128,Math.floor(i/16)*256);
    const marker=markers.indexOf(i+1);
    ctx.fillStyle=marker>0?'#ab3726':i%2?'#40474b':'#494e53';
    ctx.fillRect(0,0,128,256);
    ctx.fillStyle='#cec5a8';ctx.fillRect(0,0,2,256);
    for(const y of [2,237]){
      ctx.fillStyle=i%2?'#f2dfb6':'#cc3726';ctx.fillRect(0,y,128,17);
    }
    ctx.fillStyle='#fae5ac';ctx.fillRect(39,126,50,4);
    ctx.fillStyle='#fff5db';ctx.textAlign='center';ctx.font='bold 24px sans-serif';
    ctx.fillText((i+1)*50+' m',64,51,117);
    if(marker>0)ctx.fillText('№ '+marker,64,222);
    if(i===0||i===finish-1){
      for(let j=0;j<12;j++)for(let k=0;k<2;k++){
        ctx.fillStyle=(j+k)%2?'#141c20':'#fff9e6';
        ctx.fillRect((i===0?0:96)+k*16,j*21.34,16,22);
      }
      ctx.fillStyle='#ffde8a';ctx.fillText((i+1)*50+' m',i===0?79:48,211,88);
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
  const vertices=[],uv=[],indices=[];
  for(let i=0;i<finish;i++){
    for(let j=0;j<=12;j++){
      for(let k=0;k<=6;k++){
        const p=roadPoint(i+j/12,k-3);
        const a=vertices.length/3;
        vertices.push(p.x,p.y,p.z);
        uv.push((i%16+(1+j*126/12)/128)/16,1-(Math.floor(i/16)+(1+254*k/6)/256)/10);
        if(k&&j)indices.push(a-8,a-7,a,a-8,a,a-1);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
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
function river(scene,clock){
  const positions=[],indices=[],uv=[];
  for(let j=0;j<=180;j++){
    const t=j/180,p=stream.getPointAt(t),d=stream.getTangentAt(t);
    const width=streamWidth(t);
    for(let k=0;k<=16;k++){
      const u=k/8-1,a=positions.length/3;
      positions.push(p.x-d.z*width*u,-.81,p.z+d.x*width*u);
      uv.push(u,t*62);
      if(k&&j)indices.push(a-18,a-17,a,a-18,a,a-1);
    }
  }
  // Round off the source and outlet to match the channel excavated in the land.
  for(const end of [0,1]){
    const center=180*end*17+8,p=stream.getPointAt(end),d=stream.getTangentAt(end);
    const r=streamWidth(end);
    for(let i=0;i<=24;i++){
      const angle=Math.PI*i/24,u=Math.cos(angle),v=Math.sin(angle)*(2*end-1);
      const idx=positions.length/3;
      positions.push(p.x+r*(v*d.x-u*d.z),-.81,p.z+r*(u*d.x+v*d.z));
      uv.push(u,end*62+v*r);
      if(i)indices.push(center,idx-1,idx);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);
  const water=new T.ShaderMaterial({
    uniforms:{time:clock},side:T.DoubleSide,
    vertexShader:`uniform float time;
      varying vec2 v;
      void main(){
        v=uv;
        vec3 p=position;
        p.y+=.013*sin(v.y*2.2-time*3.+v.x*4.)+.008*cos(v.x*13.+v.y-time*2.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`uniform float time;
      varying vec2 v;
      void main(){
        float x=v.x+.035*sin(v.y*2.-time*2.);
        float y=v.y-time*1.6;
        float foam=smoothstep(.86,1.,abs(x));
        float waves=sin(y*4.+sin(x*14.+y)*.8)+.53*cos(y*2.+x*9.-time);
        float glint=smoothstep(1.27,1.52,waves);
        float streak=smoothstep(.9,1.,sin(x*34.+sin(y*1.3)+time))*smoothstep(.2,.8,sin(y*2.+x*11.));
        vec3 rgb=mix(vec3(.012,.19,.28),vec3(.055,.54,.54),abs(x)*.85+.11*waves);
        gl_FragColor=vec4(rgb+vec3(.46,.51,.49)*(glint*.65+streak*.56+foam*.9),1.);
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
    pebble.position.set(x,ground(x,z),z);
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
  g.scale(32,32);g.translate(64,32);
  g.fillStyle='#122723';g.fillRect(-64,-32,128,64);
  const turf=g.createLinearGradient(-64,-32,64,32);
  turf.addColorStop(0,'#a7c959');turf.addColorStop(.4,'#75ac51');turf.addColorStop(1,'#b4d565');
  g.fillStyle=turf;g.fillRect(-64,-32,128,64);
  for(let i=0;i<320;i++){
    g.fillStyle=i%2?'#fffbb413':'#2144200c';
    g.beginPath();
    g.ellipse(62*Math.sin(i*39),31*Math.cos(i*13),2+i%8,1+i%4,i,0,Math.PI*2);
    g.fill();
  }
  g.fillStyle='#41474c';g.fillRect(-60,11.1,13,6);
  for(let i=0;i<3;i++)for(let j=0;j<2;j++){
    g.strokeStyle='#fff0cc';g.lineWidth=.09;
    g.strokeRect(-51.5-i*4.4,11.6+j*2.7,4,2.2);
  }
  g.strokeStyle='#d9b677';g.lineWidth=.35;g.strokeRect(-63,-31,126,62);
  for(const z of [14.1,24.5]){
    for(let i=0;i<10;i++)for(let j=0;j<2;j++){
      g.fillStyle=(i+j)%2?'#15201c':'#fff';g.fillRect(-47.5+j*.6,z-3+i*.6,.61,.61);
    }
    g.fillStyle='#ffe0ab';g.font='bold 2px sans-serif';if(z>20)g.fillText('ZIEL',-53,z+.7);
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
function driver(car,color){
  const pilot=new T.Group();
  car.userData.pilot=pilot;
  pilot.position.set(-.65,1.22,0);car.add(pilot);
  const ball=(...args)=>part(pilot,sphere,...args);
  ball(color,0,.24,0,.28,.37,.31);
  const head=new T.Group(),arms=[],brows=[];
  head.position.y=.48;pilot.add(head);
  const face=(c,x,y,z,...size)=>part(head,sphere,c,x,y-.48,z,...size);
  face('#fff1ce',0,.77,0,.39,.39,.39);
  face('#e69961',.22,.72,0,.26,.26,.32);
  face('#4c2b21',0,.84,0,.408,.13,.405);
  face(color,0,1.14,0,.36,.055,.086);
  face('#ffbb7a',.49,.685,0,.086,.07,.07);
  const mouth=face('#5f211f',.449,.595,0,.026,.02,.093);
  const teeth=face('#fff7e2',.47,.611,0,.02,.024,.094);
  teeth.visible=false;
  car.userData.expression={head,arms,brows,mouth,teeth};
  ball('#db3422',-.01,.437,0,.32,.094,.36);
  const scarf=ball('#e43c29',-.51,.49,0,.53,.056,.112);
  const steering=new T.Group();
  pilot.userData.steering=steering;
  steering.position.set(.409,.256,0);pilot.add(steering);
  const rim=new T.Mesh(new T.TorusGeometry(.242,.029,8,32),materials.get('#17171c'));
  rim.rotation.y=Math.PI/2;steering.add(rim);
  part(steering,cube,'#dbd2bb',0,0,0,.05,.05,.48);
  for(const side of [-1,1]){
    face('#332a25',.344,.85,side*.18,.137,.16,.17);
    face('#274354',.41,.857,side*.18,.098,.119,.133);
    face('#fbf6db',.486,.90,side*.199,.03,.035,.038);
    const brow=face('#321f1a',.438,1,side*.18,.044,.032,.141);
    brow.visible=false;brows.push(brow);
    const arm=new T.Group();
    arm.position.set(.03,.25,.245*side);pilot.add(arm);
    part(arm,sphere,color,.186,-.014,0,.24,.108,.107);
    part(arm,sphere,'#ffd583',.342,-.014,0,.055,.116,.116);
    part(arm,sphere,'#57301e',.435,-.014,0,.132,.134,.131);
    part(arm,sphere,'#78432c',.407,.062,-side*.072,.082,.08,.08);
    arms.push(arm);
  }
  return (time,bend)=>{
    steering.rotation.x=.32*Math.sin(time*2.7)+bend*.52;
    arms.forEach((arm,i)=>arm.rotation.z=(i?-1:1)*steering.rotation.x*.45);
    pilot.rotation.y=.12*Math.sin(time*1.6)+bend*.28;
    scarf.rotation.z=.13*Math.sin(time*7);
  };
}
function woodland(scene,random,samples,clock,targets,fade,sites){
  const batches=new Map(),dummy=new T.Object3D();
  function add(shape,x,y,z,width,height,paint){
    if(!batches.has(shape))batches.set(shape,[]);
    dummy.position.set(x,y+ground(x,z),z);dummy.scale.set(width,height,width);
    dummy.rotation.y=random()*6.28;dummy.updateMatrix();
    batches.get(shape).push([dummy.matrix.clone(),new T.Color(paint).convertSRGBToLinear()]);
  }
  const pine=new T.ConeGeometry(1,1,16,3),wood=new T.CylinderGeometry(.72,1,1,7);
  const needles=pine.attributes.position;
  for(let i=0;i<needles.count;i++){
    const angle=Math.atan2(needles.getX(i),needles.getZ(i));
    const scallop=Math.cos(angle*8);
    const spread=1+.13*scallop;
    needles.setXYZ(i,needles.getX(i)*spread,needles.getY(i)-.065*scallop*(.5-needles.getY(i)),needles.getZ(i)*spread);
  }
  pine.computeVertexNormals();
  const leaf=new T.IcosahedronGeometry(1,1);
  for(let i=0;i<2350;i++){
    const x=random()*123-61.5,z=random()*59-29.5;
    if(shoreline(x,z)<1.5||x< -37&&z>8)continue;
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
    add(leaf,x,.095,z,.07+random()*.19,.14+random()*.21,paint);
  }
  for(const [geo,items] of batches){
    const material=new T.MeshLambertMaterial({transparent:true});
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
        vec3 sway=vec3(.012*flex*flex*gust,0.,.023*flex*cos(uTime*1.6+anchor.x*.28));
        transformed+=vec3(dot(instanceMatrix[0].xyz,sway),dot(instanceMatrix[1].xyz,sway),dot(instanceMatrix[2].xyz,sway))/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz));
      `);
    };
    const mesh=new T.InstancedMesh(geo,material,items.length);
    items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
    mesh.receiveShadow=true;scene.add(mesh);
  }
}
function fox(scene,x,z,side){
  const animal=new T.Group();scene.add(animal);animal.position.set(x,0,z);animal.rotation.y=side;
  const orange='#e6631f',white='#ffedcd',black='#221d19';
  part(animal,sphere,orange,0,.5,0,.47,.29,.26);
  const tail=new T.Group();tail.position.set(-.28,.51,0);animal.add(tail);
  part(tail,sphere,orange,-.4,0,0,.48,.17,.17);
  part(tail,sphere,white,-.77,0,0,.17,.124,.124);
  const head=new T.Group();animal.add(head);head.position.set(.32,.85,0);
  part(head,sphere,orange,0,0,0,.34,.33,.365);
  part(head,sphere,white,.23,-.09,0,.233,.15,.25);
  part(head,sphere,black,.44,-.049,0,.062,.054,.071);
  for(const s of [-1,1]){
    part(head,new T.ConeGeometry(.15,.36,5),orange,-.09,.324,.208*s,1,1,1).rotation.x=.29*s;
    part(head,sphere,black,.274,.056,.177*s,.045,.066,.045);
    for(const a of [-1,1])part(animal,tube,black,a*.265,.225,s*.14,.065,.396,.065);
  }
  return t=>{
    head.rotation.y=.48*Math.sin(t*1.8+x);
    head.rotation.z=.18*Math.cos(t*2.1+z);
    tail.rotation.z=-.42+.32*Math.sin(t*3+x);
    animal.position.y=ground(x,z)+Math.max(0,Math.sin(t*2+x)-.87)*2.1;
  };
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
      let hop=2.9*(1-flight*flight);
      for(let j=1;j<hits.length;j++){
        if(time>=hits[j-1]&&time<hits[j]){
          hop=19*(time-hits[j-1])*(hits[j]-time);
        }
      }
      const size=.94*Math.min(1,(1650-age)/170);
      const [rx,rz]=angles[value];
      const turns=(1-t)**2*2*Math.PI*spin;
      die.rotation.set(rx+turns,yaw+turns*.27,rz+turns*.74,'YXZ');
      die.scale.setScalar(size);
      const along=plan.along-3.1*(1-t)**3;
      const across=plan.across+plan.sideDrift*Math.sin(t*Math.PI)-car.userData.lane*.78;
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

function roadster(color,seat){
  const car=new T.Group(),chrome='#e1ddd2',rubber='#17171c';
  const oval=(...args)=>part(car,sphere,...args);
  oval(color,0,.65,0,1.92,.52,.79);
  oval(color,.85,.93,0,1.02,.47,.55);
  oval('#432621',-.53,1.06,0,.68,.26,.56);
  oval('#a4532e',-.97,1.19,0,.19,.38,.48);
  oval(chrome,1.81,.85,0,.14,.45,.46);
  oval(rubber,1.91,.85,0,.07,.37,.38);
  for(let i=-3;i<=3;i++)part(car,cube,chrome,1.98,.86,i*.084,.02,.53,.024);
  part(car,cube,chrome,1.98,.41,0,.12,.1,1.71);
  part(car,cube,'#9ccdd3',.05,1.42,0,.05,.44,1.04).rotation.z=.21;
  part(car,cube,chrome,0,1.65,0,.07,.05,1.1);
  const wheels=[];
  for(const side of [-1,1]){
    oval(chrome,1.62,1.04,side*.65,.22,.21,.21);
    oval('#fff1ab',1.78,1.05,side*.65,.09,.16,.16);
    part(car,cube,chrome,0,.37,side*.85,2.4,.09,.29);
    for(const x of [-1.18,1.18]){
      oval(color,x,.89,side*.83,.71,.22,.34);
      const wheel=new T.Group();wheel.position.set(x,.47,side*.9);car.add(wheel);wheels.push(wheel);
      for(const [paint,r,depth] of [[rubber,.47,.31],[chrome,.337,.33],[color,.26,.35],[chrome,.135,.38]]){
        part(wheel,tube,paint,0,0,0,r,depth,r).rotation.x=Math.PI/2;
      }
      for(let j=0;j<5;j++)part(wheel,cube,chrome,0,0,side*.181,.48,.025,.02).rotation.z=j*Math.PI/5;
    }
  }
  for(let i=0;i<8;i++){
    for(const side of [-1,1])part(car,cube,'#352f27',.35+i*.113,1.08,side*.54,.044,.23,.04).rotation.z=-.22;
  }
  const leather=part(car,tube,'#392c22',-.16,1.37,.23,.22,.035,.22);
  leather.rotation.z=1.1;
  for(const side of [-1,1]){
    part(car,cube,chrome,.05,1.43,side*.53,.04,.48,.04).rotation.z=.21;
    oval(chrome,.11,1.38,side*.72,.085,.103,.15);
    oval('#cb2c19',-1.78,.74,side*.36,.095,.08,.105);
  }
  const badge=document.createElement('canvas');badge.width=badge.height=128;
  const brush=badge.getContext('2d');brush.fillStyle='#fff3d4';brush.fillRect(0,0,128,128);
  brush.fillStyle='#18221f';brush.font='italic 900 94px sans-serif';brush.textAlign='center';brush.fillText(seat+1,64,97);
  const number=new T.Mesh(new T.CircleGeometry(.29,32),new T.MeshBasicMaterial({map:new T.CanvasTexture(badge)}));
  number.position.set(.84,1.405,0);number.rotation.x=-Math.PI/2;car.add(number);
  const shade=oval('#382d24',0,.024,0,2.12,.02,1.13);
  shade.material=shade.material.clone();shade.material.transparent=true;shade.material.opacity=.32;
  car.scale.setScalar(.68);
  car.userData={wheels,seat};car.userData.animate=driver(car,color);return car;
}
function wildlife(scene,x,z,deer){
  const body=new T.Group(),head=new T.Group();
  scene.add(body);body.add(head);
  body.position.set(x,ground(x,z),z);
  body.rotation.y=x;
  const fur=deer?'#aa5725':'#ece0bf';
  const leg=deer?.89:.28;
  part(body,sphere,fur,0,leg+.2,0,.62,.35,.32);
  part(body,sphere,'#fff6dc',-.57,leg+.39,0,.155,.14,.132);
  head.position.set(.45,leg+.39,0);
  part(head,sphere,fur,.09,.16,0,.215,.37,.19).rotation.z=-.42;
  part(head,sphere,fur,.27,.39,0,.31,.23,.22);
  part(head,sphere,'#281b1a',.57,.36,0,.075,.058,.064);
  for(const s of [-1,1]){
    part(head,sphere,fur,.17,deer?.59:.77,.14*s,.078,deer?.14:.29,.069).rotation.x=.32*s;
    part(head,sphere,'#211d1a',.38,.445,.187*s,.042,.053,.042);
    for(const a of [-1,1])part(body,tube,fur,a*.36,leg/2,s*.17,.075,leg+.14,.075);
    if(deer){
      part(head,tube,'#704125',.04,.78,s*.16,.033,.52,.033).rotation.z=.34;
      part(head,tube,'#704125',.09,.86,s*.16,.025,.25,.025).rotation.z=-.52;
      for(let j=0;j<4;j++)part(body,sphere,'#ffecbc',-.36+j*.18,leg+.34,.273*s,.044,.043,.043);
    }
  }
  return time=>{
    head.rotation.z=deer?-.74+.72*Math.cos(time*1.6+x):.17*Math.sin(time*4);
    head.rotation.y=.48*Math.sin(time+z);
    if(!deer)body.position.y=ground(x,z)+Math.max(0,Math.sin(time*4+x)-.53)*.92;
  };
}

function finishArea(scene,cars){
  const stage=new T.Group();scene.add(stage);
  const slots=[0,-1,1,-2,2,-3];
  const standX=rank=>-54+slots[rank-1]*2.67;
  const height=rank=>[0,1.88,1.44,1.09,.65,.65,.65][rank];
  part(stage,cube,'#263744',-55,.01,24.7,16,.09,10.6);
  part(stage,cube,'#a32a29',-55,.074,24.8,15.9,.04,5.3);
  for(let i=0;i<36;i++)for(let row=0;row<3;row++)
    part(stage,cube,(i+row)%2?'#fff5ce':'#192637',-62.65+i*.43,2.4+row*.43,19.65,.43,.43,.15);
  for(let rank=1;rank<=6;rank++){
    const x=standX(rank),h=height(rank);
    part(stage,cube,'#253a49',x,h/2,21.5,2.59,h,2.4);
    part(stage,cube,['','#ffc33d','#dce9ec','#c67a46'][rank]||'#488182',x,h,21.5,2.63,.13,2.45);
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
  return (players,move,t,time,age)=>{
    drivers.forEach((figure,i)=>{
      const p=players[i],car=cars[i];
      const arrived=p?.rank&&p.position===finish;
      const progress=move?.seat===i?T.MathUtils.clamp((t-.68)/.32,0,1):1;
      figure.visible=!!arrived&&progress>.96;
      car.userData.pilot.visible=!figure.visible;
      if(!arrived)return;
      const x=standX(p.rank);
      car.position.lerp(new V(x,.12,25.3),progress);
      car.rotation.y= -Math.PI+progress*Math.PI*.53;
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
  part(scene,cube,'#814229',0,-1.8,0,129,1,65);
  for(const side of [-1,1]){
    part(scene,cube,'#94623c',side*64,-.65,0,.7,1.3,64);
    part(scene,cube,'#94623c',0,-.65,side*32,128,1.3,.7);
  }
  const board=new T.Mesh(landscape(),new T.MeshLambertMaterial({map:boardTexture()}));
  board.rotation.x=-Math.PI/2;scene.add(board);board.receiveShadow=true;
  let seed=283;
  const random=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296);
  const samples=path.getSpacedPoints(720);
  const drawMap=mapView(samples);
  const clock={value:0},focus=new V(-47,0,14),eye=new V(-37,7,24);
  const view=controls(canvas,focus);
  makeRoad(scene);
  river(scene,clock);
  const cone=new T.ConeGeometry(1,1,9);
  for(let i=0;i<52;i++){
    const angle=i*2*Math.PI/52,h=7+random()*19;
    const mountain=part(scene,cone,'#415d68',Math.cos(angle)*105,h/2-5,Math.sin(angle)*85,18,h,17);
    mountain.material=new T.MeshLambertMaterial({color:new T.Color('#749793').convertSRGBToLinear(),flatShading:true});
    part(scene,cone,'#e1e6dc',mountain.position.x,h*.88-5,mountain.position.z,4.6,h*.25,4.35);
  }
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
    if(x< -37&&z>7||shoreline(x,z)<r||routeSamples.some(p=>(p.x-x)**2+(p.z-z)**2<clearance**2))return false;
    if(sites.some(([cx,cz,other])=>(cx-x)**2+(cz-z)**2<(r+other)**2))return false;
    sites.push([x,z,r]);
    return true;
  }
  for(let i=0;i<1500&&cottages.length<9;i++){
    const x=random()*98-48,z=random()*51-26;
    if(reserve(x,z,6.35,3.8))cottages.push([x,z]);
  }
  for(let i=0;i<3000&&animals.length<30;i++){
    const x=random()*117-58,z=random()*56-28;
    if(!reserve(x,z,animals.length<14?6.6:4.85,1.67))continue;
    animals.push(animals.length%3===0?fox(scene,x,z,random()*6.28):wildlife(scene,x,z,animals.length%3===1));
  }
  const targets=Array.from({length:4},()=>new V());
  woodland(scene,random,samples,clock,targets,fade,sites);
  const rollDice=makeDice(scene);
  for(const [index,[x,z]] of cottages.entries()){
    const start=scene.children.length;
    part(scene,cube,'#9f856d',x,-.38,z,4.12,.84,2.72);
    part(scene,cube,['#f7d399','#f7eed1','#e6a674'][index%3],x,1,z,4,2,2.6);
    part(scene,cube,'#64372a',x,.77,z+1.32,.7,1.54,.08);
    part(scene,cube,'#96523e',x+1.3,2.91,z-.42,.48,1.5,.46);
    part(scene,cube,'#4e342e',x+1.3,3.68,z-.42,.62,.18,.61);
    for(const side of [-1,1]){
      part(scene,cube,index%2?'#b34c31':'#3e6775',x,2.55,z+side*.77,4.6,.24,2).rotation.x=side*.57;
      part(scene,cube,'#245467',x+side,1,z+1.31,.75,.9,.05);
      part(scene,cube,'#fff0c1',x+side,1,z+1.36,.06,.92,.05);
      part(scene,cube,'#fff0c1',x+side,1,z+1.36,.76,.06,.05);
      part(scene,cube,'#88482d',x+side,.51,z+1.4,.95,.18,.22);
    }
    for(const obj of scene.children.slice(start))obj.position.y+=ground(x,z);
  }
  // Check rigid scenery separately from the instanced trees.
  const scenery=scene.children.filter(obj=>obj.visible&&obj.isMesh&&!obj.isInstancedMesh&&obj!==board&&obj.position.y>0&&obj.position.length()<75);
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
  const cars=colors.map(roadster);scene.add(...cars);
  const celebrate=finishArea(scene,cars);

  const pump=fuelStop(scene);
  const indicator=new T.Mesh(new T.RingGeometry(1.49,1.56,56),new T.MeshBasicMaterial({color:0xffda73,transparent:true,opacity:.85}));
  indicator.rotation.x=-Math.PI/2;
  scene.add(indicator);
  scene.traverse(obj=>{if(obj.isMesh&&obj!==board&&!obj.material.transparent)obj.castShadow=true;});
  let players=[],move=null,overview=false,activeSeat=0;
  const reduced={get matches(){return !settings.motion;}};
  const begin=performance.now();

  const panel=document.querySelector('.panel');
  const header=document.querySelector('header');
  const mobile=matchMedia('(max-width:740px),(max-height:530px)');
  let previousFrame=0,dirty=true;
  new ResizeObserver(()=>{dirty=true;}).observe(panel);
  let show=null;
  const pit=document.getElementById('pit');
  const pitCard=pit.querySelector('.pit-card');
  let entrance;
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
    const bottom=portrait?panelRect.top:mobile.matches&& !overview?h-56:h;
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
    pump(clock.value,onField&&move.event===7?progress:0);
    const t=reduced.matches?1:move?.event?T.MathUtils.clamp((age-1650)/(arrivalTime(move)-1650),0,1)
      :move?T.MathUtils.clamp((age-1650)/Math.max(1,moveDuration(move)-1650),0,1):1;
    const seated=players.length?players:[0,1,2].map(seat=>({seat,position:0}));
    cars.forEach((car,i)=>{
      car.visible=i<seated.length;
      if(!car.visible)return;
      let n=seated[i].position;
      const driving=move?.seat===i;
      const moving=driving&&!reduced.matches&&(t<1||move.effect&&sceneAge<sceneTime+1350);
      if(driving&&move.event&&reduced.matches&&sceneAge<sceneTime)n=move.landed;
      if(moving){
        const u=move.rank?Math.min(1,t/.68):t;
        n=move.from+(move.landed-move.from)*u*u*(3-2*u);
        if(move.effect&&t===1)n=move.landed+move.effect*smooth(sceneAge,sceneTime,sceneTime+1350);
        for(const wheel of car.userData.wheels)wheel.rotation.z=-n*14;
      }
      const station=Math.max(0,n-Math.min(.5,n/2));
      const p=point(station),d=path.getTangentAt(station/finish);
      let lane=((i%2)-.5)*2.65;
      let swerve=0;
      if(moving&&move.passed?.length){
        const distance=Math.min(...move.passed.map(position=>Math.abs(position-n)));
        swerve=Math.max(0,1-distance/2.5)*Math.sin(t*Math.PI);
        lane*=1-1.42*swerve;
      }
      if(driving&&move.event===7&&!reduced.matches){
        const pullIn=smooth(t,.55,1)*(1-smooth(sceneAge,sceneTime-650,sceneTime+210));
        lane+=(-1.85-lane)*pullIn;
        // Coast to a stop just inside the square, then push up to the pump.
        const remaining=.86*smooth(t,.62,.96)*(1-smooth(progress,.34,.75));
        p.addScaledVector(d,-remaining);
      }
      // Cars sharing a square take their places gradually, including bonus moves.
      const ahead=seated.slice(0,i).filter(other=>other.position===seated[i].position&&other.seat%2===i%2).length;
      if(ahead&&n>=1){
        const settle=1-smooth(Math.abs(n-seated[i].position),0,1.35);
        p.addScaledVector(d,-ahead*2.95*settle);
      }
      p.x-=d.z*lane;p.z+=d.x*lane;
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
      car.rotation.y=-Math.atan2(d.z,d.x)+swerve*.31;
    });
    celebrate(seated,move,t,clock.value,age);
    const selected=cars[move&&age<moveDuration(move)+450?move.seat:activeSeat]||cars[0];
    if(onField){
      if(!show){
        show=attachEvent(move,selected,{colors,part,sphere,cube,tube});
        const [noise,title,rule,icon]=eventText(move);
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
    const dice=rollDice(move,age,selected);
    const target=selected.position.clone();
    if(!players.length)target.z+=1;
    const offset=new V(7,4.1,7.7).multiplyScalar(portrait?1.52:1.13);
    if(move&&t>0&&t<1&&move.from!==move.landed&&!view.touched&&!mobile.matches){
      const car=cars[move.seat],angle=-car.rotation.y;
      const chase=new V(-Math.cos(angle)*8-Math.sin(angle)*3,4,-Math.sin(angle)*8+Math.cos(angle)*3);
      offset.lerp(chase,Math.sin(t*Math.PI)**2);
      offset.y+=Math.sin(t*Math.PI)*2;
    }
    if(target.x< -46&&target.z<19)offset.set(5,5,10).multiplyScalar(portrait?1.55:1.04);
    const atPodium=seated[selected.userData.seat]?.position===finish&&selected.position.x< -47&&selected.position.z>20;
    if(atPodium){
      target.set(-55,1.2,23);
      offset.set(.6,6.3,14).multiplyScalar(portrait?1.85:1.26);
    }
    if(age<1650){
      offset.y+=3;
      // Aim between the car and the actual landing cluster, including lateral drift.
      const spread=move.throwPlan;
      const center=spread.reduce((v,p)=>v.add(new V(p.along,.6,p.across-selected.userData.lane*.78)),new V());
      target.add(center.multiplyScalar(.51/spread.length).applyAxisAngle(new V(0,1,0),selected.rotation.y));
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
    if(age<1650&&!overview&&!view.pan){
      const throwWidth=move.dice.length===3?8.05:7.25;
      const minimum=Math.max(throwWidth*h/right,6.2*h/available)/(2*Math.tan(camera.fov*Math.PI/360));
      const length=Math.max(minimum,offset.length());
      // A steeper view separates the top faces, except beneath the viaduct.
      if(selected.userData.station<56||selected.userData.station>62){
        offset.y=Math.max(offset.y,Math.hypot(offset.x,offset.z)*1.46);
      }
      offset.setLength(length);
    }
    const destination=target.clone().add(offset);
    if(overview){
      target.set(0,0,0);
      const width=portrait?68:134;
      const height=portrait?134:68;
      const distance=Math.max(width*h/right,height*h/available)/(2*Math.tan(camera.fov*Math.PI/360));
      destination.set(0,distance,.01);
    }else if(!reduced.matches&&!move&&!view.touched&&elapsed<4.2){
      const f=1-Math.pow(1-elapsed/4.2,3);
      target.lerp(new V(23,0,-4),1-f);
      destination.lerp(new V(35,68,46),1-f);
    }
    const ease=reduced.matches||overview||elapsed<.2||eye.distanceTo(destination)>45||atPodium&&t===1?1:age<1650?.31:.14;
    eye.sub(focus).lerp(offset,ease);
    focus.lerp(target,ease);
    if(overview||(!view.touched&&!move&&elapsed<4.2&&!reduced.matches)){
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
    if(onField){
      const pop=reduced.matches?1:smooth(progress,.13,.21)*(1-smooth(progress,.63,.77));
      exclamation.hidden=pop===0;
      if(pop){
        camera.updateMatrixWorld();
        const head=selected.userData.expression.head.getWorldPosition(new V());
        head.y+=.82;
        head.project(camera);
        const x=T.MathUtils.clamp((head.x+1)*w/2,58,Math.max(58,right-63));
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
    reset(){endShow();dirty=true;activeSeat=0;players=[];move=null;},
    update(next,last,seat=0){
      endShow();
      activeSeat=seat;dirty=true;renderer.shadowMap.needsUpdate=true;players=next;
      move=last?{...last,start:reduced.matches&&!last.event?-10000:performance.now()}:null;
    }
  };
}
