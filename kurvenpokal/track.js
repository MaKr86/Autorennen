import {markers,finish} from './race.mjs';
export const colors=['#ec3026','#25bca9','#ffd154','#4484dc','#282133','#fff4dc'];
export const moveDuration=last=>last.from===last.to?550:1650+Math.abs(last.landed-last.from)*110;
const T=window.THREE;
const V=T.Vector3;
const path=new T.CatmullRomCurve3([
 [1115,452],[770,452],[440,465],[290,470],[205,450],[177,371],[190,288],[260,219],[400,204],[565,240],[740,297],[915,321],[986,310],[1040,269],[1053,208],[1022,166],[972,185],[964,241],[1010,296],[1110,323],[1187,277],[1202,159],[1160,66],[1084,43],[920,86],[750,144],[590,160],[458,136],[280,76],[158,62],[85,89],[59,158],[80,252],[101,373],[89,478],[107,539],[205,556],[570,556],[1115,556]
].map(([y,x])=>new V((640-y)/10,0,(x-311)/10)));
path.arcLengthDivisions=1200;
const point=n=>path.getPointAt(Math.min(1,Math.max(0,n/finish)));
function boardTexture(){
  const canvas=document.createElement('canvas');
  canvas.width=4096;canvas.height=2048;
  const g=canvas.getContext('2d');
  g.scale(32,32);g.translate(64,32);
  g.fillStyle='#122723';g.fillRect(-64,-32,128,64);
  const turf=g.createLinearGradient(-64,-32,64,32);
  turf.addColorStop(0,'#506b36');turf.addColorStop(.4,'#254736');turf.addColorStop(1,'#659050');
  g.fillStyle=turf;g.fillRect(-64,-32,128,64);
  for(let i=0;i<32;i++){
    g.fillStyle=i%2?'#ffffff08':'#00000008';
    g.fillRect(i*4-64,-32,4,64);
  }
  g.fillStyle='#41474c';g.fillRect(-60,11.1,13,6);
  for(let i=0;i<3;i++)for(let j=0;j<2;j++){
    g.strokeStyle='#fff0cc';g.lineWidth=.09;
    g.strokeRect(-51.5-i*4.4,11.6+j*2.7,4,2.2);
  }
  g.strokeStyle='#d9b677';g.lineWidth=.35;g.strokeRect(-63,-31,126,62);
  g.fillStyle='#307c91';g.beginPath();g.moveTo(61,-29);g.bezierCurveTo(49,-29,56,-17,40,-12);g.bezierCurveTo(22,-6,32,14,43,9);g.bezierCurveTo(55,4,50,16,61,23);g.fill();
  for(let i=0;i<finish;i++){
    const ring=[];
    for(const side of [-1,1])for(let j=0;j<=32;j++){
      const n=i+(side===1?32-j:j)/32;
      const station=Math.max(0,n-Math.min(.5,n/2));
      const p=point(station),d=path.getTangentAt(station/finish);
      ring.push([p.x-d.z*side*3,p.z+d.x*side*3]);
    }
    g.beginPath();ring.forEach(([x,z])=>g.lineTo(x,z));g.closePath();
    const k=i+1;
    const marker=markers.indexOf(k);
    g.fillStyle=marker>0?'#9b3024':i%2?'#41474c':'#484f54';
    g.fill();g.lineWidth=.055;g.strokeStyle='#d5ccad';g.stroke();
    const p=point(i+.5),d=path.getTangentAt((i+.5)/finish);
    g.save();g.translate(p.x,p.z);g.rotate(-Math.atan2(d.x,d.z)+Math.PI/2);
    for(const side of [-1,1]){
      g.fillStyle=i%2?'#db4734':'#fff4d5';g.fillRect(-1.04,side*2.7-.18,2.1,.36);
    }
    g.fillStyle='#ffecc2';g.font='bold .56px sans-serif';g.textAlign='center';
    g.fillText(marker>0?'№ '+marker:String(k),0,-1.86);
    g.fillStyle='#f9e3ac';g.fillRect(-.46,-.05,.92,.1);
    g.restore();
  }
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
  car.userData={wheels,seat};return car;
}
export function attachTrack(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:true});
  renderer.outputEncoding=T.sRGBEncoding;
  renderer.setPixelRatio(Math.min(2,devicePixelRatio));
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(42,1,.1,1200);
  scene.background=new T.Color('#152e39');
  const sky=document.createElement('canvas');sky.width=2;sky.height=512;
  const skyCtx=sky.getContext('2d'),sunset=skyCtx.createLinearGradient(0,0,0,512);
  sunset.addColorStop(0,'#487490');sunset.addColorStop(.5,'#ffdea4');sunset.addColorStop(1,'#33515b');
  skyCtx.fillStyle=sunset;skyCtx.fillRect(0,0,2,512);
  scene.background=new T.CanvasTexture(sky);scene.background.encoding=T.sRGBEncoding;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  scene.add(new T.HemisphereLight(0xfff8ea,0x8999a4,.72));
  const sun=new T.DirectionalLight(0xffe6bc,.78);sun.position.set(35,65,-32);scene.add(sun);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-76,right:76,top:58,bottom:-58,near:1,far:180});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.0003;
  part(scene,cube,'#814229',0,-1.1,0,129,2,65);
  const board=new T.Mesh(new T.PlaneGeometry(128,64),new T.MeshLambertMaterial({map:boardTexture()}));
  board.rotation.x=-Math.PI/2;scene.add(board);board.receiveShadow=true;
  let seed=283;
  const random=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296);
  const samples=path.getSpacedPoints(580);
  const cone=new T.ConeGeometry(1,1,9);
  for(let i=0;i<52;i++){
    const angle=i*2*Math.PI/52,h=7+random()*19;
    const mountain=part(scene,cone,'#415d68',Math.cos(angle)*105,h/2-5,Math.sin(angle)*85,18,h,17);
    mountain.material=new T.MeshLambertMaterial({color:new T.Color('#506875').convertSRGBToLinear(),flatShading:true});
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
  for(let i=0;i<390;i++){
    const x=random()*120-60,z=random()*58-29;
    if(samples.some(p=>Math.hypot(p.x-x,p.z-z)<4.4)||x>30||x< -43&&z>8)continue;
    const h=1+random()*2;
    part(scene,cone,'#326653',x,h*.5,z,h*.39,h,h*.39);
    part(scene,cone,'#55865a',x,h*.85,z,h*.29,h*.84,h*.29);
  }
  for(const [x,z] of [[-21,-9],[11,-24],[21,4],[-14,-26]]){
    part(scene,cube,'#f7d399',x,1,z,4,2,2.6);
    for(const side of [-1,1]){
      part(scene,cube,'#b34c31',x,2.55,z+side*.77,4.6,.24,2).rotation.x=side*.57;
      part(scene,cube,'#245467',x+side,1,z+1.31,.75,.9,.05);
    }
  }
  const cars=colors.map(roadster);scene.add(...cars);
  scene.traverse(obj=>{if(obj.isMesh&&obj!==board&&!obj.material.transparent)obj.castShadow=true;});
  let players=[],move=null,overview=false;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const begin=performance.now();
  const focus=new V(-47,0,14),eye=new V(-37,7,24);
  function frame(now){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio()))renderer.setSize(w,h,false);
    camera.aspect=w/h;
    const portrait=w<h;
    const elapsed=(now-begin)/1000;
    const t=move?Math.min(1,(now-move.start)/moveDuration(move)):1;
    const seated=players.length?players:[0,1,2].map(seat=>({seat,position:0}));
    cars.forEach((car,i)=>{
      car.visible=i<seated.length;
      if(!car.visible)return;
      let n=seated[i].position;
      const moving=move?.seat===i&&t<1;
      if(moving){
        const u=Math.max(0,(t-.28)/.72);
        const split=move.effect?.83:1;
        const f=Math.min(1,u/split);
        n=move.from+(move.landed-move.from)*f*f*(3-2*f);
        if(u>split)n=move.landed+move.effect*(u-split)/(1-split);
        for(const wheel of car.userData.wheels)wheel.rotation.z=-n*14;
      }
      const station=Math.max(0,n-Math.min(.5,n/2));
      const p=point(station),d=path.getTangentAt(station/finish);
      const lane=((i%2)-.5)*2.65;
      const ahead=seated.slice(0,i).filter(other=>other.position===n&&other.seat%2===i%2).length;
      if(n>=1&&ahead){
        p.x-=d.x*ahead*4.25;
        p.z-=d.z*ahead*4.25;
      }
      p.x-=d.z*lane;p.z+=d.x*lane;
      if(n<1)p.x-=(1-n)*(2.2+Math.floor(i/2)*4.6);
      car.position.copy(p);car.position.y=.045+.014*Math.sin(now*.012+i);
      car.rotation.y=-Math.atan2(d.z,d.x);
    });
    const target=cars[move?.seat??0].position.clone();
    if(!move)target.z+=1;
    const offset=new V(7,4.1,7.7).multiplyScalar(portrait?1.52:1.13);
    if(move&&t<1&&move.from!==move.landed){
      const car=cars[move.seat],angle=-car.rotation.y;
      const chase=new V(-Math.cos(angle)*8-Math.sin(angle)*3,4,-Math.sin(angle)*8+Math.cos(angle)*3);
      offset.lerp(chase,Math.sin(t*Math.PI)**2);
      offset.y+=Math.sin(t*Math.PI)*2;
    }
    if(target.x< -46&&target.z<19)offset.set(5,5,10).multiplyScalar(portrait?1.55:1.04);
    const destination=target.clone().add(offset);
    if(overview){
      target.set(0,0,0);destination.set(0,Math.max(96,190/Math.max(.25,(w-350)/h)),.01);
      if(portrait)destination.set(0,Math.max(325,92/camera.aspect),.01);
    }else if(!reduced.matches&&!move&&elapsed<4.2){
      const f=1-Math.pow(1-elapsed/4.2,3);
      target.lerp(new V(23,0,-4),1-f);
      destination.lerp(new V(35,68,46),1-f);
    }
    const ease=reduced.matches||overview||elapsed<.2?1:.12;
    focus.lerp(target,ease);eye.lerp(destination,ease);
    camera.position.copy(eye);camera.up.set(0,1,0);
    if(overview&&portrait)camera.up.set(1,0,0);
    camera.lookAt(focus);
    camera.setViewOffset(w,h,portrait?0:Math.min(w*.17,175),portrait?h*.135:0,w,h);
    renderer.render(scene,camera);
  }
  renderer.setAnimationLoop(frame);
  return {
    toggle(){overview=!overview;return overview;},
    reset(){players=[];move=null;},
    update(next,last){players=next;if(last)move={...last,start:reduced.matches?-10000:performance.now()};else if(next.every(p=>!p.position))move=null;}
  };
}
