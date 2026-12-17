// Detaillierte Comic-Modelle für Kurvenpokal (Three.js r128, globales THREE).
// Alle starren Teile einer Gruppe werden zu höchstens zwei Netzen mit Vertexfarben
// zusammengefasst (matt und glänzend), dazu ein Netz für die Umrisslinie.
const T=window.THREE;
const V=T.Vector3;
const PI=Math.PI;

/* ---------------- Materialien ---------------- */
const ramp=new T.DataTexture(new Uint8Array([150,150,150,190,190,190,232,232,232,255,255,255]),4,1,T.RGBFormat);
ramp.magFilter=ramp.minFilter=T.LinearFilter;
export const toonMaterial=new T.MeshToonMaterial({vertexColors:true,gradientMap:ramp});
export const glossMaterial=new T.MeshPhongMaterial({vertexColors:true,shininess:90,specular:0x666055});
export const glassMaterial=new T.MeshPhongMaterial({color:0xbfefff,transparent:true,opacity:.34,shininess:140,specular:0xffffff,side:T.DoubleSide,depthWrite:false});
export const inkMaterial=new T.ShaderMaterial({
  side:T.BackSide,uniforms:{width:{value:.013}},
  vertexShader:`uniform float width;
    void main(){
      vec4 p=modelMatrix*vec4(position,1.);
      p.xyz+=normalize(mat3(modelMatrix)*normal)*width;
      gl_Position=projectionMatrix*viewMatrix*p;
    }`,
  fragmentShader:'void main(){gl_FragColor=vec4(.11,.05,.035,1.);}'
});
const linear=c=>new T.Color(c).convertSRGBToLinear();

/* ---------------- Grundformen (einmal erzeugt, dann kopiert) ---------------- */
const cache=new Map();
const memo=(key,make)=>{if(!cache.has(key))cache.set(key,make());return cache.get(key);};
export const ball=(w=18,h=12)=>memo('b'+w+'/'+h,()=>new T.SphereGeometry(1,w,h));
export const cyl=(top=1,bottom=1,seg=16)=>memo('c'+[top,bottom,seg],()=>new T.CylinderGeometry(top,bottom,1,seg));
export const cone=(seg=14)=>memo('k'+seg,()=>new T.ConeGeometry(1,1,seg));
export const torus=(r,tube,radial=10,seg=28,arc=PI*2)=>memo('t'+[r,tube,radial,seg,arc],()=>new T.TorusGeometry(r,tube,radial,seg,arc));
export const rbox=(w,h,d,r=Math.min(w,h,d)*.25)=>memo('r'+[w,h,d,r],()=>{
  const g=new T.BoxGeometry(w,h,d,4,4,4),p=g.attributes.position,n=g.attributes.normal;
  const inner=new V(w/2-r,h/2-r,d/2-r),v=new V(),c=new V();
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);
    c.copy(v).max(inner.clone().negate()).min(inner);
    v.sub(c).normalize();
    n.setXYZ(i,v.x,v.y,v.z);
    v.multiplyScalar(r).add(c);
    p.setXYZ(i,v.x,v.y,v.z);
  }
  return g;
});
export const hose=(points,r,seg=20,radial=7)=>new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new V(...p))),seg,r,radial);
export const lathe=(profile,seg=18)=>new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),seg);
export function extrude(shape,depth,bevel){
  const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:4,curveSegments:18});
  g.translate(0,0,-depth/2);
  return g;
}

/* ---------------- Baukasten ---------------- */
export function kit(){
  const buckets={toon:[],gloss:[]},lines=[];
  // add(Form, Farbe, [x,y,z], [sx,sy,sz], [rx,ry,rz], {gloss, ink, shade})
  function add(geo,color,pos=[0,0,0],scale=1,rot=[0,0,0],{gloss=false,ink=true,shade=0}={}){
    const s=typeof scale==='number'?[scale,scale,scale]:scale;
    const g=geo.clone();
    g.applyMatrix4(new T.Matrix4().compose(new V(...pos),new T.Quaternion().setFromEuler(new T.Euler(...rot)),new V(...s)));
    buckets[gloss?'gloss':'toon'].push({g,color:linear(color),shade});
    if(ink)lines.push(g);
    return api;
  }
  function merge(items){
    const pos=[],nor=[],col=[],idx=[];
    for(const {g,color,shade} of items){
      const p=g.attributes.position,n=g.attributes.normal,base=pos.length/3;
      let low=Infinity,high=-Infinity;
      for(let i=0;i<p.count;i++){low=Math.min(low,p.getY(i));high=Math.max(high,p.getY(i));}
      for(let i=0;i<p.count;i++){
        pos.push(p.getX(i),p.getY(i),p.getZ(i));
        nor.push(n.getX(i),n.getY(i),n.getZ(i));
        const k=1+shade*((p.getY(i)-low)/(high-low||1)-.5);
        col.push(color.r*k,color.g*k,color.b*k);
      }
      if(g.index)for(let i=0;i<g.index.count;i++)idx.push(base+g.index.getX(i));
      else for(let i=0;i<p.count;i++)idx.push(base+i);
    }
    const out=new T.BufferGeometry();
    out.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    out.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
    out.setAttribute('color',new T.Float32BufferAttribute(col,3));
    out.setIndex(idx);
    return out;
  }
  // Die Umrisslinie braucht weiche Normalen, sonst klaffen Lücken an Kanten.
  function outline(){
    const pos=[],nor=[],idx=[];
    for(const g of lines){
      const p=g.attributes.position,n=g.attributes.normal,weld=new Map(),map=[];
      for(let i=0;i<p.count;i++){
        const key=Math.round(p.getX(i)*500)+'/'+Math.round(p.getY(i)*500)+'/'+Math.round(p.getZ(i)*500);
        let at=weld.get(key);
        if(at===undefined){at=pos.length/3;weld.set(key,at);pos.push(p.getX(i),p.getY(i),p.getZ(i));nor.push(0,0,0);}
        nor[at*3]+=n.getX(i);nor[at*3+1]+=n.getY(i);nor[at*3+2]+=n.getZ(i);
        map.push(at);
      }
      const count=g.index?g.index.count:p.count;
      for(let i=0;i<count;i++)idx.push(map[g.index?g.index.getX(i):i]);
    }
    const out=new T.BufferGeometry();
    out.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    out.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
    out.setIndex(idx);
    const mesh=new T.Mesh(out,inkMaterial);
    mesh.userData.ink=true;
    return mesh;
  }
  function build(parent,{ink=true,polish=glossMaterial}={}){
    const group=new T.Group();
    for(const [name,items] of Object.entries(buckets)){
      if(!items.length)continue;
      const mesh=new T.Mesh(merge(items),name==='toon'?toonMaterial:polish);
      mesh.castShadow=mesh.receiveShadow=true;
      group.add(mesh);
    }
    if(ink&&lines.length)group.add(outline());
    parent?.add(group);
    return group;
  }
  const api={add,build};
  return api;
}

// Einzelnes, separat animierbares Teil mit Einheitsform.
const flat=new Map();
function single(parent,geo,color,pos,scale=[1,1,1],rot=[0,0,0]){
  if(!flat.has(color))flat.set(color,new T.MeshToonMaterial({color:linear(color),gradientMap:ramp}));
  const mesh=new T.Mesh(geo,flat.get(color));
  mesh.position.set(...pos);mesh.scale.set(...scale);mesh.rotation.set(...rot);
  parent.add(mesh);return mesh;
}
const group=(parent,x=0,y=0,z=0)=>{const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;};

/* ---------------- Fahrer: sechs Tiere, gleiche Schnittstelle wie bisher ---------------- */
const SPECIES=[
  {name:'Dachs', fur:'#f6ecd9',muzzle:'#fff7e8',patch:'#33292c',ear:'round',nose:'#2b2225'},
  {name:'Fuchs', fur:'#e8742c',muzzle:'#fff1ce',patch:'#c4561b',ear:'point',nose:'#33201c'},
  {name:'Hase',  fur:'#c9a57e',muzzle:'#fdeedb',patch:'#b78f68',ear:'long', nose:'#d9737a'},
  {name:'Bär',   fur:'#8b5a38',muzzle:'#e2b88a',patch:'#754729',ear:'round',nose:'#2b1d18'},
  {name:'Panda', fur:'#f4f0e6',muzzle:'#ffffff',patch:'#27252b',ear:'round',nose:'#27252b'},
  {name:'Katze', fur:'#a9a7ad',muzzle:'#f3eee6',patch:'#86838c',ear:'point',nose:'#d9737a'}
];
export function createDriver(car,color,seat){
  const who=SPECIES[seat%SPECIES.length];
  const leather=['#7b4126','#4a3230','#9e5e37','#523231','#804829','#584450'][seat%6];
  const brass='#edb85b',cream='#fff0c9',neutral=[0,0,0];
  const fine={ink:false},metal={gloss:true,ink:false};
  const pilot=group(car,-.65,1.22,0);
  car.userData.pilot=pilot;

  const torso=kit()
    .add(ball(24,16),color,[0,.22,0],[.29,.38,.32],[0,0,0],{shade:.35})
    .add(torus(.19,.045,8,20),'#fff1d6',[.02,.52,0],1,[PI/2,0,0])
    .add(cyl(1,1,10),'#6b4228',[.12,.09,0],[.2,.05,.25])
    .add(rbox(.04,.07,.1),'#e6b450',[.31,.09,0],1,[0,0,0],{gloss:true});
  for(let i=0;i<3;i++)torso.add(ball(8,6),'#f3c65a',[.29-.012*i*i,.19+i*.09,0],.026,[0,0,0],{gloss:true,ink:false});
  for(const side of [-1,1]){
    const trim=[[.255,.16,side*.132],[.27,.28,side*.106],[.23,.41,side*.15],[.08,.51,side*.17]];
    torso.add(hose(trim,.013,12,5),cream,undefined,1,neutral,fine)
      .add(rbox(.09,.085,.149,.022),leather,[.119,.354,side*.266],1,[side*.28,0,0],fine)
      .add(ball(8,5),brass,[.152,.361,side*.33],.017,neutral,metal);
  }
  torso.build(pilot);

  const head=group(pilot,0,.48,0);
  const skull=kit()
    .add(ball(28,20),who.fur,[0,.29,0],[.38,.37,.39],[0,0,0],{shade:.18})
    .add(ball(18,12),who.muzzle,[.22,.22,0],[.25,.19,.29])
    .add(ball(12,8),who.nose,[.47,.27,0],[.075,.055,.08],[0,0,0],{gloss:true});
  for(const s of [-1,1]){
    skull.add(ball(14,10),who.patch,[.2,.33,s*.21],[.19,who.name==='Panda'?.17:.21,.15],[0,-s*.45,0]);
    skull.add(ball(8,6),'#f19a90',[.34,.19,s*.24],[.05,.04,.055],[0,0,0],{ink:false});
    for(let w=0;w<3;w++)skull.add(cyl(1,1,4),'#57443c',[.42,.19+w*.025,s*.25],[.004,.2,.004],[s*(1.2+w*.18),0,0],{ink:false});
  }
  if(who.name==='Hase')for(const s of [-1,1])skull.add(rbox(.04,.07,.05,.015),'#fffdf5',[.44,.09,s*.028]);
  // Lederkappe mit Nieten und Riemen
  skull.add(memo('cap',()=>new T.SphereGeometry(1,28,10,0,PI*2,0,1.02)),leather,[-.015,.33,0],[.405,.39,.415],[0,0,.2],{shade:.3})
    .add(torus(.355,.028,8,40),'#4a2f1d',[-.035,.5,0],[1,1.03,1],[PI/2,.2,0])
    .add(hose([[-.3,.62,0],[-.15,.71,0],[.05,.74,0],[.2,.68,0]],.018),'#4a2f1d');
  for(const s of [-1,1]){
    // Leather ear flaps, stitched trim and the brass pivot for each strap.
    skull.add(ball(16,12),leather,[-.04,.24,s*.385],[.132,.18,.05],neutral,{shade:.26})
      .add(torus(.104,.011,6,24),'#372321',[-.043,.252,s*.419],[1,1.35,1],neutral,fine)
      .add(ball(12,9),'#462e22',[-.055,.248,s*.429],[.079,.094,.016],neutral,fine)
      .add(torus(.064,.012,6,23),brass,[-.055,.248,s*.445],1,neutral,metal)
      .add(ball(10,8),color,[-.055,.248,s*.447],[.049,.049,.015],neutral,metal)
      .add(hose([[-.02,.16,s*.39],[.08,.02,s*.31],[.14,-.03,s*.1],[.15,-.04,0]],.021),'#4a2f1d')
      .add(rbox(.067,.064,.03,.008),brass,[.063,.055,s*.342],1,[s*.63,0,.4],metal);
    for(let i=0;i<7;i++){
      const a=i*.45+.24;
      skull.add(ball(6,4),'#f1ce92',[-.04+.103*Math.cos(a),.25-.132*Math.sin(a),s*.431],.008,neutral,fine);
    }
    const strap=[[.269,.614,s*.193],[.18,.567,s*.29],[.085,.508,s*.356],[-.045,.466,s*.364],[-.237,.428,s*.305],[-.375,.412,s*.155],[-.402,.404,0]];
    skull.add(hose(strap,.04,24,8),'#432724',undefined,1,neutral,fine);
    skull.add(hose(strap.map(([x,y,z])=>[x-.004,y+.027,z+s*.021]),.006,24,5),'#d0a669',undefined,1,neutral,fine);
    skull.add(rbox(.068,.086,.02,.008),brass,[.096,.519,s*.399],1,[0,0,.46],metal);
    // Recessed lenses with rubber seals, stepped rims and two highlights.
    const tilt=[0,PI/2-s*.36,0];
    skull.add(torus(.099,.029,9,30),'#322328',[.283,.627,s*.122],1,tilt,fine)
      .add(torus(.096,.018,8,32),brass,[.308,.627,s*.13],1,tilt,metal)
      .add(torus(.079,.007,6,25),'#fff0c8',[.318,.627,s*.134],1,tilt,metal)
      .add(ball(18,12),'#287792',[.309,.627,s*.13],[.026,.082,.082],[0,-s*.36,0],metal)
      .add(ball(12,8),'#a2e8fa',[.33,.648,s*.144],[.008,.034,.057],[.31,-s*.36,0],metal)
      .add(ball(8,6),'#ffffff',[.341,.662,s*.13],.012,neutral,fine);
    // The seams follow the curved crown and continue behind the ears.
    const seam=[];
    for(let j=0;j<=18;j++){
      const angle=-1.24+j*.119;
      const x=.362*Math.sin(angle),y=.349*Math.cos(angle);
      const pt=[-.015+x*Math.cos(.2)-y*Math.sin(.2),.33+y*Math.cos(.2)+x*Math.sin(.2),s*.194];
      seam.push(pt);
      if(j%2===0)skull.add(ball(6,4),'#f2cd88',[pt[0],pt[1]+.005,s*.205],[.016,.005,.006],[0,0,.2-angle],fine);
    }
    skull.add(hose(seam,.009,22,6),'#46281f',undefined,1,neutral,fine);
  }
  skull.add(hose([[.319,.619,-.056],[.347,.651,0],[.319,.619,.056]],.014,10),brass,undefined,1,neutral,metal);
  for(const s of [-1,1]){
    // Soft cheek tufts and a whisker pad shaped to the individual animal.
    const tuft=who.ear==='point';
    for(let i=0;i<3;i++){
      skull.add(ball(10,7),i===2?who.muzzle:who.fur,[.07-i*.053,.2-i*.032,s*(.337-i*.016)],
        [tuft?.16:.094,.063,.054],[0,-s*.32,.23+i*.18],fine);
      skull.add(ball(6,5),'#956345',[.437-i*.011,.202+i*.018,s*(.127+i*.021)],.009,neutral,fine);
    }
    skull.add(hose([[.46,.163,s*.014],[.444,.16,s*.092],[.408,.181,s*.173]],.008,9,5),'#6b3b32',undefined,1,neutral,fine);
    skull.add(ball(8,6),'#29191b',[.53,.26,s*.034],[.009,.013,.016],neutral,fine);
  }
  skull.add(ball(8,6),'#fff5dc',[.522,.304,.013],[.012,.006,.02],neutral,fine);
  skull.build(head);

  const ears=[-1,1].map(s=>{
    const ear=group(head,-.08,who.ear==='long'?.66:.6,s*.25);
    const e=kit();
    if(who.ear==='long'){
      e.add(ball(14,12),who.fur,[-.03,.24,s*.02],[.075,.34,.11],[s*.16,0,.22]);
      e.add(ball(10,8),'#f0a6a2',[.015,.25,s*.02],[.04,.24,.065],[s*.16,0,.22],{ink:false});
    }else if(who.ear==='point'){
      e.add(cone(8),who.fur,[0,.08,s*.03],[.11,.27,.13],[s*.45,0,0]);
      e.add(cone(8),'#4a302a',[.035,.07,s*.028],[.07,.2,.085],[s*.45,0,0],{ink:false});
    }else{
      const dark=who.name==='Panda'||who.name==='Dachs';
      e.add(ball(14,10),dark?who.patch:who.fur,[0,.04,s*.04],[.09,.13,.13]);
      e.add(ball(10,8),who.muzzle,[.055,.04,s*.04],[.045,.075,.075],[0,0,0],{ink:false});
    }
    const earHeight=who.ear==='long'?.22:who.ear==='point'?.087:.045;
    for(let i=-1;i<=1;i++)e.add(ball(8,6),who.muzzle,[who.ear==='long'?.008:.08,earHeight*.68,s*.034+i*.023],
      [.012,earHeight*.46,.014],[i*.33,0,.09],fine);
    e.build(ear);
    return ear;
  });

  // Augen als eigene Gruppe, damit sie blinzeln können.
  const eyes=group(head,0,.37,0);
  const eye=kit(),iris=kit();
  for(const s of [-1,1]){
    eye.add(ball(16,12),'#fdfbf4',[.37,0,s*.165],[.07,.11,.095],[0,0,0],{gloss:true});
    eye.add(hose([[.392,.069,s*.1],[.404,.104,s*.162],[.367,.068,s*.246]],.011,12,6),'#432729',undefined,1,neutral,fine);
    iris.add(ball(12,10),['#297590','#4c8a55','#714b33','#42778c','#745932','#43885e'][seat%6],[.428,0,s*.162],[.03,.07,.062],[0,0,0],{ink:false});
    iris.add(ball(10,8),'#17141a',[.447,0,s*.162],[.022,.048,.043],[0,0,0],{ink:false});
    iris.add(ball(7,5),'#abdceb',[.463,-.024,s*.146],.009,neutral,fine);
    iris.add(ball(8,6),'#ffffff',[.466,.03,s*.183],[.012,.019,.019],[0,0,0],{ink:false});
  }
  eye.build(eyes);
  const gaze=iris.build(eyes,{ink:false});

  // Mund, Zähne und Brauen werden von den Ereignisszenen direkt skaliert.
  const unit=ball(14,10);
  const mouth=single(head,unit,'#5f211f',[.449,.115,0],[.026,.02,.093]);
  const teeth=single(head,unit,'#fff7e2',[.47,.131,0],[.02,.024,.094]);
  teeth.visible=false;
  const arms=[],brows=[];
  const scarf=group(pilot,-.2,.5,.06);
  const links=[];
  let joint=scarf;
  for(let i=0;i<5;i++){
    const link=group(joint,i?-.15:0,0,0);
    kit().add(rbox(.19,.055,.13-i*.008,.026),i%2?'#fff1ce':'#e43c29',[-.08,0,0]).build(link);
    links.push(link);joint=link;
  }
  kit().add(torus(.2,.07,10,24),'#e43c29',[.0,.49,0],[1,1.05,1],[PI/2,0,0])
    .add(ball(10,8),'#c9301f',[-.19,.5,.06],[.09,.08,.09]).build(pilot);

  const steering=group(pilot,.409,.256,0);
  pilot.userData.steering=steering;
  const wheel=kit()
    .add(torus(.242,.032,10,32),'#3a2418',[0,0,0],1,[0,PI/2,0])
    .add(ball(10,8),'#e9b955',[0,0,0],.052,[0,0,0],{gloss:true});
  for(let i=0;i<3;i++)wheel.add(cyl(1,1,6),'#d9d4c6',[0,0,0],[.014,.47,.014],[i*PI/3,0,0],{gloss:true,ink:false});
  wheel.build(steering);

  for(const side of [-1,1]){
    brows.push(single(head,unit,'#321f1a',[.445,.52,side*.18],[.044,.032,.141]));
    brows[brows.length-1].visible=false;
    const arm=group(pilot,.03,.25,.245*side);
    const a=kit()
      .add(ball(14,10),color,[.06,0,0],[.14,.13,.125])
      .add(ball(14,10),color,[.21,-.014,0],[.19,.102,.102])
      .add(cyl(1,1.12,12),'#fff1d6',[.36,-.014,0],[.1,.07,.1],[0,0,PI/2])
      .add(ball(14,10),'#6b3f26',[.445,-.014,0],[.125,.12,.125])
      .add(ball(10,8),'#7d4c2e',[.42,.06,-side*.085],[.078,.065,.055],[0,0,0]);
    for(let f=-1;f<=1;f++)a.add(ball(8,6),'#7d4c2e',[.53,-.014+f*.064,0],[.055,.036,.09],[0,0,0],{ink:false});
    a.add(torus(.102,.011,6,20),cream,[.116,0,0],1,[0,PI/2,0],fine)
      .add(torus(.104,.009,6,20),brass,[.333,-.014,0],1,[0,PI/2,0],metal)
      .add(ball(10,7),leather,[.444,.035,side*.089],[.086,.072,.031],neutral,fine)
      .add(ball(7,5),brass,[.427,.059,side*.117],.018,neutral,metal);
    for(let j=-1;j<=1;j++)a.add(ball(7,5),'#aa7751',[.501,-.014+j*.06,side*.083],[.023,.014,.017],neutral,fine);
    a.build(arm);
    arms.push(arm);
  }
  car.userData.expression={head,arms,brows,mouth,teeth};
  return (time,bend)=>{
    steering.rotation.x=.32*Math.sin(time*2.7)+bend*.52;
    arms.forEach((arm,i)=>arm.rotation.z=(i?-1:1)*steering.rotation.x*.45);
    pilot.rotation.y=.12*Math.sin(time*1.6)+bend*.28;
    // Atmen, Blinzeln, Ohren wippen, Schal flattern
    pilot.scale.y=1+.012*Math.sin(time*2.3);
    const blink=(time+seat*.47)%(3.42+seat*.12);
    eyes.scale.y=1-.91*Math.exp(-((blink-.18)**2)/.003);
    gaze.position.z=.016*Math.sin(time*1.72)+.014*Math.tanh(bend*3);
    gaze.position.y=.006*Math.cos(time*2.7);
    head.rotation.x=.037*Math.sin(time*2.4)-.12*Math.tanh(bend*2);
    head.position.y=.48+.012*Math.sin(time*3.1);
    ears.forEach((ear,i)=>ear.rotation.z=(who.ear==='long'?.13:.07)*Math.sin(time*(who.ear==='long'?5:2.2)+i*1.7));
    links.forEach((link,i)=>{
      link.rotation.z=.2*Math.sin(time*9-i*1.15)+(i?0:-.06);
      link.rotation.y=.13*Math.sin(time*6.3-i*.9);
    });
  };
}

/* ---------------- Rennwagen ---------------- */
const darker=(c,k)=>'#'+new T.Color(c).multiplyScalar(k).getHexString();
// The cross sections describe the outer skin and, at the cockpit, the inner wall.
function coachwork(){
  // x, bottom, shoulder height, shoulder width, crown height, cockpit half-width
  const stations=[
    [-1.89,.67,.88,.22,.96,0],[-1.78,.50,.95,.46,1.10,0],
    [-1.53,.39,1.04,.59,1.22,0],[-1.23,.33,1.08,.67,1.30,0],
    [-1.12,.31,1.08,.69,1.30,.29],[-.98,.30,1.06,.71,1.27,.48],
    [-.72,.29,1.02,.73,1.23,.53],[-.4,.29,1.02,.73,1.23,.53],
    [-.19,.29,1.05,.72,1.27,.44],[-.09,.29,1.07,.71,1.29,.34],
    [-.01,.30,1.08,.70,1.30,.21],[.22,.30,1.07,.68,1.34,0],
    [.65,.32,1.04,.65,1.33,0],[1.10,.35,1.00,.60,1.28,0],
    [1.50,.41,.95,.53,1.22,0],[1.79,.49,.91,.46,1.23,0]
  ];
  const rings=stations.map(([x,low,y,w,top,opening])=>{
    const lip=opening?top-.035:top;
    const floor=opening ? .46 : top;
    return [
      [x,low,0],[x,low,w*.67],[x,low+.09,w*.91],[x,y-.13,w],
      [x,y,w*.98],[x,(y+top)/2,w*.84],[x,lip,opening||w*.47],
      [x,floor,opening*.93+.001],[x,floor,0],
      [x,floor,-opening*.93-.001],[x,lip,-(opening||w*.47)],
      [x,(y+top)/2,-w*.84],[x,y,-w*.98],[x,y-.13,-w],
      [x,low+.09,-w*.91],[x,low,-w*.67]
    ];
  });
  const points=rings.flat().flat();
  const indices=[];
  const stride=rings[0].length;
  for(let i=1;i<rings.length;i++){
    for(let j=0;j<stride;j++){
      const left=(i-1)*stride+j,right=(i-1)*stride+(j+1)%stride;
      indices.push(left,left+stride,right,right,left+stride,right+stride);
    }
  }
  // Close the rolled nose and tail behind the separately mounted fittings.
  for(let j=1;j<stride-1;j++){
    const end=(rings.length-1)*stride;
    indices.push(0,j,j+1,end,end+j+1,end+j);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function grilleShell(){
  const shell=new T.Shape();
  shell.moveTo(-.39,.2);
  shell.bezierCurveTo(-.39,.47,-.25,.51,0,.51);
  shell.bezierCurveTo(.25,.51,.39,.47,.39,.2);
  shell.quadraticCurveTo(.38,-.37,.23,-.42);
  shell.quadraticCurveTo(0,-.46,-.23,-.42);
  shell.quadraticCurveTo(-.38,-.37,-.39,.2);
  const opening=new T.Path();
  opening.moveTo(-.31,.2);
  opening.bezierCurveTo(-.31,.38,-.19,.42,0,.42);
  opening.bezierCurveTo(.19,.42,.31,.38,.31,.2);
  opening.quadraticCurveTo(.3,-.31,.19,-.34);
  opening.quadraticCurveTo(0,-.37,-.19,-.34);
  opening.quadraticCurveTo(-.3,-.31,-.31,.2);
  shell.holes.push(opening);
  return extrude(shell,.16,.019);
}

const bodyGeometry=coachwork();
const radiatorFrame=grilleShell();
const tyreProfile=lathe([[.319,-.13],[.37,-.14],[.421,-.135],[.454,-.106],
  [.465,-.074],[.467,.074],[.454,.106],[.421,.135],[.37,.14],[.319,.13]],40);
const rimProfile=lathe([[.115,-.06],[.24,-.085],[.35,-.1],[.362,-.12],[.362,-.137],
  [.337,-.143],[.326,-.122],[.293,-.102],[.285,.102],[.326,.122],[.337,.143],
  [.362,.137],[.362,.12],[.35,.1],[.24,.085],[.115,.06]],40);

// A small shared reflection map suggests the sky and verge in curved metal.
// Its light bands stay in world space as the car turns.
let roadsterMaterials;
function finishes(){
  if(roadsterMaterials)return roadsterMaterials;
  const faceDirections=[
    (u,v)=>[1,-v,-u],(u,v)=>[-1,-v,u],(u,v)=>[u,1,v],
    (u,v)=>[u,-1,-v],(u,v)=>[u,-v,1],(u,v)=>[-u,-v,-1]
  ];
  const size=64;
  const images=faceDirections.map(direction=>{
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=size;
    const context=canvas.getContext('2d'),image=context.createImageData(size,size);
    for(let y=0;y<size;y++){
      for(let x=0;x<size;x++){
        const [dx,dy,dz]=direction(2*(x+.5)/size-1,2*(y+.5)/size-1);
        const length=Math.hypot(dx,dy,dz);
        const height=dy/length;
        const sky=T.MathUtils.smoothstep(height,-.19,.42);
        const horizon=Math.exp(-((height-.12)**2)*31);
        const lit=Math.max(0,(dx*.41+dy*.82-dz*.39)/length)**24;
        const rgba=[58+sky*101+horizon*41+lit*50,65+sky*109+horizon*37+lit*46,
          52+sky*143+horizon*29+lit*24,255];
        image.data.set(rgba.map(n=>Math.min(255,n)),4*(y*size+x));
      }
    }
    context.putImageData(image,0,0);
    return canvas;
  });
  const reflection=new T.CubeTexture(images);
  reflection.encoding=T.sRGBEncoding;
  reflection.needsUpdate=true;
  const enamel=new T.MeshPhongMaterial({
    vertexColors:true,shininess:104,specular:0x595856,envMap:reflection,
    reflectivity:.22,combine:T.MixOperation
  });
  const metal=new T.MeshPhongMaterial({
    vertexColors:true,shininess:132,specular:0x92908a,envMap:reflection,
    reflectivity:.39,combine:T.MixOperation
  });
  roadsterMaterials={enamel,metal};
  return roadsterMaterials;
}

export function createRoadster(color,seat){
  const car=new T.Group();
  const cream='#f7ecd2',chrome='#e8e3d8',brass='#e2ae46',leather='#8a5131',dark='#2a2024';
  const gloss={gloss:true},plain={ink:false},shine={gloss:true,ink:false};
  const paint=seat===4?'#4a3f63':color;
  const trim=seat===5?'#d0463a':cream;
  const b=kit(),coach=kit();
  const {enamel,metal}=finishes();

  // Recessed cockpit with an upholstered coaming and a seat below the beltline.
  coach.add(bodyGeometry,paint,[0,0,0],1,[0,0,0],{gloss:true,ink:false});
  // The tub reaches down between the axles, with a footwell ahead of the seat.
  b.add(rbox(.94,.05,.79,.023),dark,[-.52,.49,0],1,[0,0,0],plain);
  b.add(rbox(.28,.11,.73,.027),leather,[-.88,.8,0]);
  for(const z of [-.14,.11]){
    b.add(rbox(.045,.175,.1,.013),dark,[.019,.64,z],1,[0,0,-.21],plain);
    b.add(rbox(.025,.077,.102,.008),chrome,[-.004,.666,z],1,[0,0,-.21],shine);
  }
  for(const side of [-1,1]){
    b.add(rbox(2.42,.10,.079,.026),dark,[-.04,.335,side*.44],1,[0,0,0],plain);
    b.add(rbox(.34,.055,.43,.018),dark,[1.34,.411,side*.22],1,[0,0,0],plain);
  }
  b.add(rbox(.67,.14,.81,.067),leather,[-.75,.9,0]);
  b.add(rbox(.18,.48,.83,.078),leather,[-1.01,1.06,0],1,[0,0,.22]);
  for(let i=-3;i<=3;i++){
    b.add(rbox(.55,.099,.085,.043),darker(leather,.84),[-.73,.991,i*.108],1,[0,0,0],plain);
  }
  for(const s of [-1,1]){
    const edge=[[-1.15,1.29,0],[-1.06,1.269,s*.36],[-.85,1.211,s*.52],
      [-.54,1.196,s*.53],[-.26,1.23,s*.487],[-.11,1.252,s*.26],[-.045,1.29,0]];
    b.add(hose(edge,.035,26),leather,[0,0,0],1,[0,0,0],{ink:false,shade:.19});
  }

  // Haube: Zierstreifen, Kühlluftschlitze, Riemen, Nieten, Tankdeckel
  b.add(hose([[.035,1.312,0],[.35,1.345,0],[.86,1.312,0],[1.5,1.228,0]],.017),trim,[0,0,0],1,[0,0,0],shine);
  for(const s of [-1,1]){
    b.add(hose([[.02,1.28,s*.26],[.53,1.3,s*.245],[1.55,1.194,s*.18]],.013),trim,[0,0,0],1,[0,0,0],shine);
    b.add(hose([[-1.64,.89,s*.49],[-1.14,.91,s*.68],[-.4,.91,s*.735],[.4,.91,s*.673],[1.6,.89,s*.51]],.017,30),brass,[0,0,0],1,[0,0,0],shine);
    // Pressed louvres. Each hood slot has a dark opening and a raised painted lip.
    for(let i=0;i<6;i++){
      const x=.43+i*.15,z=s*(.646-i*.018),y=1.008-i*.007;
      b.add(rbox(.055,.185,.022,.008),dark,[x,y,z],1,[-s*.21,0,-.19],plain);
      b.add(rbox(.043,.195,.037,.014),paint,[x-.027,y+.009,z+s*.012],1,[-s*.21,0,-.19],shine);
    }
    for(let i=0;i<8;i++){
      const x=-1.41+i*.227,z=s*(x< -1.02 ? .62 : .703-Math.max(0,x)*.075);
      b.add(ball(8,5),brass,[x,.79,z],.018,[0,0,0],shine);
    }
    b.add(rbox(.14,.032,.032,.009),brass,[-.19,.99,s*.713],1,[0,0,0],shine);
  }
  for(const [x,width,crown] of [[.5,.655,1.335],[1.2,.584,1.264]]){
    const belt=[[x,.89,width],[x,1.04,width*.98],[x,crown-.08,width*.68],
      [x,crown+.015,0],[x,crown-.08,-width*.68],[x,1.04,-width*.98],[x,.89,-width]];
    b.add(hose(belt,.023,30),leather,[0,0,0],1,[0,0,0],{ink:false,shade:.18});
    for(const side of [-1,1]){
      b.add(rbox(.103,.087,.033,.009),brass,[x,.982,side*(width+.009)],1,[0,0,0],shine);
      b.add(rbox(.061,.045,.009,.004),leather,[x,.982,side*(width+.03)],1,[0,0,0],plain);
    }
  }
  b.add(cyl(1,1,16),brass,[-1.4,1.34,0],[.1,.07,.1],[0,0,0],gloss);

  // Kühlergrill, Motorfigur, Kennzeichen, Stoßstange, Hupe
  b.add(radiatorFrame,chrome,[1.807,.89,0],1,[0,PI/2,0],shine);
  b.add(rbox(.04,.77,.624,.018),'#151719',[1.746,.922,0],1,[0,0,0],plain);
  for(let i=-6;i<=6;i++){
    const z=i*.042,length=.742-.105*Math.abs(i/6)**2;
    b.add(rbox(.054,length,.013,.005),i%2?'#b8b2a1':'#d6d0be',[1.826,.921,z],1,[0,0,0],shine);
  }
  b.add(rbox(.075,.023,.63,.009),chrome,[1.835,.935,0],1,[0,0,0],shine);
  b.add(cyl(.75,1,14),brass,[1.84,1.31,0],[.085,.07,.085],[0,0,0],gloss)
    .add(ball(10,8),brass,[1.84,1.39,0],[.055,.055,.055],[0,0,0],gloss);
  for(const s of [-1,1])b.add(ball(8,6),brass,[1.81,1.42,s*.09],[.04,.02,.09],[s*.4,0,0],shine);
  b.add(hose([[1.92,.42,-1.0],[2.08,.45,-.5],[2.1,.46,0],[2.08,.45,.5],[1.92,.42,1.0]],.055,30),chrome,[0,0,0],1,[0,0,0],gloss);
  for(const s of [-1,1])b.add(cyl(1,1,8),chrome,[1.95,.52,s*.34],[.035,.24,.035],[0,0,PI/2.6],gloss);
  b.add(hose([[.02,1.2,.78],[.2,1.12,.82],[.34,1.16,.8]],.026),brass,[0,0,0],1,[0,0,0],gloss)
    .add(cyl(1,.35,14),brass,[.42,1.19,.79],[.085,.14,.085],[0,0,-1.25],gloss)
    .add(ball(10,8),'#c8332a',[-.02,1.2,.78],.07,[0,0,0],gloss);

  // Scheinwerfer und Rückleuchten
  const lamp=lathe([[0,-.25],[.10,-.22],[.16,-.15],[.188,-.04],[.195,.044],[.187,.08],[.156,.084]],32);
  for(const s of [-1,1]){
    b.add(lamp,chrome,[1.83,1.06,s*.66],1,[0,0,-PI/2],gloss);
    b.add(torus(.174,.019,8,32),chrome,[1.913,1.06,s*.66],1,[0,PI/2,0],shine);
    b.add(ball(26,16),'#e6d6a5',[1.899,1.06,s*.66],[.032,.155,.155],[0,0,0],shine);
    for(let rib=-4;rib<=4;rib++){
      const z=rib*.028,h=Math.sqrt(.153**2-z*z);
      b.add(hose([[1.916,1.06-h,s*.66+z],[1.932,1.06,s*.66+z],[1.916,1.06+h,s*.66+z]],.004,6,5),'#fff4d5',[0,0,0],1,[0,0,0],shine);
    }
    b.add(cyl(1,1,8),chrome,[1.75,.88,s*.66],[.028,.2,.028],[0,0,0],gloss);
    b.add(cyl(1,1,12),chrome,[-1.88,.9,s*.45],[.085,.07,.085],[0,0,PI/2],gloss)
      .add(ball(10,8),'#d9251c',[-1.93,.9,s*.45],[.045,.065,.065],[0,0,0],gloss);
  }

  // Kotflügel, Trittbretter, Auspuff, Achsen
  const fender=new T.Shape();
  fender.absarc(0,0,.66,.14,PI-.14,false);
  fender.absarc(0,0,.57,PI-.14,.14,true);
  for(const s of [-1,1]){
    for(const x of [-1.18,1.18]){
      coach.add(extrude(fender,.3,.035),paint,[x,.47,s*.93],1,[0,0,0],{gloss:true,shade:.25});
      b.add(torus(.695,.017,6,32,PI-.34),trim,[x,.47,s*1.08],1,[0,0,.17],shine);
      b.add(cyl(1,1,8),dark,[x,.47,s*.72],[.05,.36,.05],[PI/2,0,0],plain);
      b.add(cyl(1,1,8),paint,[x-.2,.82,s*.74],[.04,.4,.04],[PI/2,0,0],shine);
    }
    b.add(rbox(1.2,.08,.36,.03),leather,[0,.42,s*.92]);
    for(let i=0;i<4;i++)b.add(rbox(1.1,.018,.025,.008),brass,[0,.466,s*(.8+i*.08)],1,[0,0,0],shine);
    b.add(hose([[1.05,.95,s*.73],[.95,.62,s*.84],[.45,.56,s*.86],[-1.5,.56,s*.78],[-1.98,.66,s*.68]],.065,36),chrome,[0,0,0],1,[0,0,0],gloss);
    for(let i=0;i<3;i++)b.add(hose([[1.02-i*.14,1.0,s*.7],[.99-i*.14,.85,s*.82],[.86-i*.14,.68,s*.85]],.033,10),chrome,[0,0,0],1,[0,0,0],gloss);
    b.add(torus(.07,.024,8,16),brass,[-1.98,.66,s*.68],1,[0,PI/2,0],gloss);
    // Rückspiegel
    b.add(hose([[.12,1.22,s*.74],[.17,1.42,s*.86]],.018,6),chrome,[0,0,0],1,[0,0,0],gloss);
    b.add(ball(12,10),chrome,[.17,1.47,s*.87],[.045,.085,.1],[0,0,0],gloss);
  }

  // Heck: Reisekoffer und Reserverad
  b.add(rbox(.46,.34,.82,.07),'#b4793f',[-1.52,1.29,0],1,[0,0,.06],{shade:.3});
  for(const z of [-.23,.23])b.add(rbox(.49,.37,.06,.015),leather,[-1.52,1.29,z],1,[0,0,.06]);
  b.add(torus(.08,.018,6,14,PI),dark,[-1.52,1.47,0]);
  b.add(torus(.26,.1,12,28),'#2c2930',[-1.99,1.0,0],1,[0,PI/2,0])
    .add(cyl(1,1,18),paint,[-2.0,1.0,0],[.17,.1,.17],[0,0,PI/2],gloss)
    .add(ball(10,8),brass,[-2.07,1.0,0],.06,[0,0,0],gloss);

  // Windschutzrahmen und Armaturenbrett
  b.add(hose([[.02,1.24,-.6],[-.02,1.6,-.6],[-.06,1.73,-.45],[-.07,1.74,0],[-.06,1.73,.45],[-.02,1.6,.6],[.02,1.24,.6]],.03,40),brass,[0,0,0],1,[0,0,0],gloss);
  b.add(rbox(.12,.2,1.0,.05),'#6d3c22',[0,1.16,0],1,[0,0,.15]);
  for(const z of [-.24,0,.24])b.add(cyl(1,1,14),brass,[-.068,1.19,z],[.065,.02,.065],[0,0,PI/2],shine)
    .add(cyl(1,1,12),'#fdf6e3',[-.082,1.19,z],[.048,.02,.048],[0,0,PI/2],plain);
  coach.build(car,{ink:false,polish:enamel});
  b.build(car,{polish:metal});

  const glass=new T.Mesh(rbox(.02,.4,1.12,.008),glassMaterial);
  glass.position.set(-.03,1.5,0);glass.rotation.z=.1;car.add(glass);

  // Räder mit Weißwand, Speichen und Profil
  const wheels=[];
  for(const s of [-1,1])for(const x of [-1.18,1.18]){
    const wheel=group(car,x,.47,s*.9);
    const w=kit()
      .add(tyreProfile,'#24262b',[0,0,0],1,[PI/2,0,0],{ink:false,shade:.12})
      .add(torus(.371,.029,10,40),cream,[0,0,s*.127],1,[0,0,0],plain)
      .add(rimProfile,chrome,[0,0,0],1,[PI/2,0,0],shine)
      .add(cyl(1,1,24),'#412e28',[0,0,0],[.235,.108,.235],[PI/2,0,0],plain);
    for(let i=0;i<24;i++){
      const a=i*PI/12;
      w.add(rbox(.041,.016,.15,.004),'#141519',[Math.cos(a)*.466,Math.sin(a)*.466,0],1,[0,0,a+PI/2],plain);
    }
    for(let i=0;i<16;i++){
      const a=i*PI/8,phase=i%2 ? .27 : -.27;
      const hub=new V(.08*Math.cos(a+phase),.08*Math.sin(a+phase),s*.153);
      const edge=new V(.322*Math.cos(a),.322*Math.sin(a),s*.116);
      const axis=edge.clone().sub(hub),center=hub.clone().lerp(edge,.5);
      const euler=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new V(0,1,0),axis.clone().normalize()));
      w.add(cyl(1,1,6),i%2?chrome:trim,center.toArray(),[.012,axis.length(),.012],[euler.x,euler.y,euler.z],shine);
    }
    w.add(cyl(.76,1,20),paint,[0,0,s*.141],[.116,.079,.116],[s*PI/2,0,0],shine);
    w.add(cyl(1,1,6),brass,[0,0,s*.19],[.051,.045,.051],[s*PI/2,0,0],shine);
    for(let i=0;i<5;i++){
      const a=i*PI*2/5;
      w.add(cyl(1,1,6),chrome,[.084*Math.cos(a),.084*Math.sin(a),s*.178],[.015,.026,.015],[PI/2,0,0],shine);
    }
    w.build(wheel,{polish:metal});
    wheels.push(wheel);
  }

  // Startnummern auf Haube und Flanken
  const badge=document.createElement('canvas');badge.width=badge.height=128;
  const g=badge.getContext('2d');
  g.fillStyle='#fff3d4';g.beginPath();g.arc(64,64,62,0,7);g.fill();
  g.lineWidth=7;g.strokeStyle='#2a1c18';g.beginPath();g.arc(64,64,58,0,7);g.stroke();
  g.fillStyle='#18221f';g.font='italic 900 86px sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(seat+1,62,70);
  const map=new T.CanvasTexture(badge);map.encoding=T.sRGBEncoding;map.anisotropy=8;
  const number=new T.MeshBasicMaterial({map,transparent:true});
  const plate=(r,x,y,z,rx,ry,rz)=>{
    const m=new T.Mesh(new T.CircleGeometry(r,32),number);
    m.position.set(x,y,z);m.rotation.set(rx,ry,rz);car.add(m);
  };
  plate(.192,.77,1.34,0,-PI/2,0,-PI/2);


  const shade=new T.Mesh(ball(24,6),new T.MeshBasicMaterial({color:0x2a2018,transparent:true,opacity:.3,depthWrite:false}));
  shade.position.set(0,.025,0);shade.scale.set(2.2,.015,1.2);car.add(shade);

  car.scale.setScalar(.68);
  car.userData={wheels,seat};
  car.userData.animate=createDriver(car,color,seat);
  return car;
}

/* ---------------- Tiere am Streckenrand ---------------- */
// Quadrupeds follow a reserved woodland clearing. The two diagonal pairs
// share a stride, with a gentler bob and a pause to graze once per orbit.
function walker(body,feet,x,z,ground,trail){
  body.userData.walker=true;
  const {radius,offset,pace,phase,size}=trail;
  body.scale.setScalar(size);
  return t=>{
    const cycle=phase+t*pace;
    const stride=1-.89*Math.cos(cycle*2);
    const a=cycle-.445*Math.sin(cycle*2)+offset;
    const px=x+radius*Math.cos(a),pz=z+radius*.79*Math.sin(a);
    const step=a*radius*5.25;
    const activity=Math.min(1,stride*1.14);
    body.position.set(px,ground(px,pz)+size*.042*activity*Math.abs(Math.sin(step)),pz);
    body.rotation.y=Math.atan2(-.79*Math.cos(a),-Math.sin(a));
    feet.forEach(({joint,sign},i)=>{
      joint.rotation.z=.49*activity*sign*Math.sin(step);
      joint.scale.y=1+.09*activity*Math.sin(step)**2-.12*activity*Math.max(0,sign*Math.cos(step));
    });
    return activity;
  };
}
export function createFox(scene,x,z,side,ground,trail){
  const animal=group(scene,x,0,z);animal.rotation.y=side;
  const orange='#e6691f',white='#fff0d0',black='#2a211d';
  const b=kit()
    .add(ball(16,12),orange,[0,.5,0],[.47,.29,.26],[0,0,.08],{shade:.35})
    .add(ball(12,8),white,[.25,.43,0],[.23,.2,.21]);
  const feet=[];
  for(const s of [-1,1])for(const a of [-1,1]){
    const joint=group(animal,a*.27,.42,s*.14);
    kit().add(cyl(1,.7,8),orange,[0,-.15,0],[.085,.33,.085])
      .add(ball(8,6),black,[.03,-.35,0],[.095,.09,.08]).build(joint,{ink:false});
    feet.push({joint,sign:s*a});
  }
  const walk=walker(animal,feet,x,z,ground,trail);
  b.build(animal);
  const tail=group(animal,-.28,.51,0);
  kit().add(ball(14,10),orange,[-.4,.03,0],[.48,.18,.18],[0,0,-.12],{shade:.3})
    .add(ball(10,8),white,[-.8,.08,0],[.2,.13,.13],[0,0,-.15]).build(tail);
  const head=group(animal,.32,.85,0);
  const h=kit()
    .add(ball(18,12),orange,[0,0,0],[.33,.31,.35],[0,0,0],{shade:.25})
    .add(ball(12,8),white,[.23,-.1,0],[.24,.14,.24])
    .add(ball(8,6),black,[.46,-.06,0],[.062,.052,.07]);
  for(const s of [-1,1]){
    h.add(cone(7),orange,[-.07,.33,s*.2],[.15,.38,.15],[.29*s,0,0])
      .add(cone(7),black,[-.035,.31,s*.2],[.085,.27,.09],[.29*s,0,0],{ink:false})
      .add(ball(8,6),white,[.29,.06,s*.16],[.06,.082,.065],[0,0,0],{ink:false})
      .add(ball(8,6),black,[.34,.06,s*.165],[.03,.05,.038],[0,0,0],{ink:false})
      .add(ball(6,5),white,[.37,.085,s*.17],.012,[0,0,0],{ink:false});
  }
  h.build(head);
  return t=>{
    head.rotation.y=.48*Math.sin(t*1.8+x);
    head.rotation.z=.18*Math.cos(t*2.1+z);
    tail.rotation.z=-.42+.32*Math.sin(t*3+x);
    tail.rotation.y=.2*Math.sin(t*2.2+z);
    walk(t);
  };
}
export function createWildlife(scene,x,z,deer,ground,trail){
  const body=group(scene,x,ground(x,z),z);body.rotation.y=x;
  const fur=deer?'#b4632b':'#d9c6a0',belly='#fff3da',dark='#2b1f1c';
  const leg=deer?.89:.28;
  const b=kit()
    .add(ball(18,12),fur,[0,leg+.2,0],[.62,.35,.32],[0,0,0],{shade:.35})
    .add(ball(12,8),belly,[.05,leg+.07,0],[.46,.2,.27])
    .add(ball(10,8),belly,[-.6,leg+.36,0],[.16,.15,.14]);
  const feet=[],walk=walker(body,feet,x,z,ground,trail);
  for(const s of [-1,1])for(const a of [-1,1]){
    const joint=group(body,a*.36,leg,s*.17);
    kit().add(cyl(1,.62,8),fur,[0,-leg*.45,0],[.095,leg*.9+.1,.095])
      .add(cyl(.75,1,8),dark,[0,.05-leg,0],[.075,.1,.075]).build(joint,{ink:false});
    feet.push({joint,sign:s*a});
    if(!deer&&a<0)b.add(ball(10,8),fur,[-.3,leg+.1,s*.22],[.24,.21,.15]);
  }
  if(deer)for(let j=0;j<9;j++)for(const s of [-1,1])
    b.add(ball(6,5),'#ffecbc',[-.4+j*.1,leg+.36+(j%3)*.05,s*(.29-(j%3)*.025)],.033,[0,0,0],{ink:false});
  b.build(body);
  const head=group(body,.45,leg+.39,0);
  const h=kit()
    .add(ball(12,10),fur,[.09,.16,0],[.2,.37,.19],[0,0,-.42])
    .add(ball(16,12),fur,[.27,.39,0],[.29,.23,.23],[0,0,0],{shade:.2})
    .add(ball(12,8),belly,[.44,.32,0],[.17,.13,.15])
    .add(ball(8,6),dark,[.6,.36,0],[.06,.05,.062]);
  for(const s of [-1,1]){
    h.add(ball(10,8),fur,[.17,deer?.6:.77,(deer?.2:.13)*s],[.08,deer?.16:.3,.075],[(deer?.75:.3)*s,0,0])
      .add(ball(8,6),'#eea39a',[.215,deer?.6:.77,(deer?.2:.13)*s],[.038,deer?.11:.22,.042],[(deer?.75:.3)*s,0,0],{ink:false})
      .add(ball(8,6),'#ffffff',[.44,.45,.16*s],[.05,.062,.055],[0,0,0],{ink:false})
      .add(ball(8,6),dark,[.485,.45,.165*s],[.022,.038,.03],[0,0,0],{ink:false});
    if(deer){
      h.add(hose([[.18,.56,s*.1],[.08,.85,s*.19],[.1,1.08,s*.27]],.03,8,6),'#8a5a36')
        .add(hose([[.11,.8,s*.18],[.26,.94,s*.22]],.022,4,5),'#8a5a36')
        .add(hose([[.08,.95,s*.23],[-.08,1.07,s*.3]],.02,4,5),'#8a5a36');
    }
  }
  h.build(head);
  return time=>{
    const pace=walk(time);
    head.rotation.z=deer?-.15-.92*(1-pace)+.18*Math.cos(time*1.6+x):.17*Math.sin(time*4);
    head.rotation.y=.48*Math.sin(time+z);
    if(!deer)body.position.y+=pace*Math.max(0,Math.sin(time*5+x)-.53)*.67;
  };
}

// Tiere der Ereignisfelder Nr. 8 und 9. Gleiche Maße wie bisher, Blick nach +z.
export function createCritter(kind){
  const root=new T.Group();
  const marmot=kind==='marmot',deer=kind==='deer',goat=kind==='goat',cow=kind==='cow';
  const fur=deer?'#ba602d':cow?'#fdf5e4':goat?'#e9dfca':'#9a5b36',belly='#f4c993',dark='#1f2b30';
  const b=kit()
    .add(ball(20,14),fur,[0,.72,0],[.64,.53,.43],[0,0,0],{shade:.35})
    .add(ball(20,14),fur,[-.26,1.36,0],[.55,.49,.5],[0,0,0],{shade:.2})
    .add(ball(14,10),cow?'#ffac98':belly,[-.4,1.18,.37],[.38,.23,.21]);
  if(!cow)b.add(ball(14,10),belly,[-.05,.66,.3],[.4,.38,.17]);
  for(const s of [-1,1]){
    b.add(ball(6,5),dark,[-.41+s*.15,1.21,.575],[.045,.036,.03],[0,0,0],{ink:false})
      .add(ball(10,8),'#ffffff',[-.28+s*.23,1.49,.43],[.1,.125,.055],[0,0,0])
      .add(ball(8,6),dark,[-.28+s*.22,1.48,.478],[.052,.078,.03],[0,0,0],{ink:false})
      .add(ball(6,5),'#ffffff',[-.26+s*.22,1.52,.505],.018,[0,0,0],{ink:false})
      .add(ball(8,6),'#f19a90',[-.28+s*.36,1.3,.39],[.08,.055,.04],[0,0,0],{ink:false})
      .add(ball(12,8),fur,[-.27+s*.45,1.72,0],[.14,.26,.1],[0,0,-s*.75])
      .add(ball(8,6),'#eea39a',[-.27+s*.45,1.72,.07],[.075,.18,.05],[0,0,-s*.75],{ink:false});
    if(deer)b.add(hose([[-.26+s*.18,1.75,0],[-.26+s*.3,2.12,0],[-.26+s*.28,2.42,0]],.05,8),'#6b3924')
      .add(hose([[-.26+s*.3,2.08,0],[-.26+s*.55,2.24,0]],.036,5),'#6b3924')
      .add(hose([[-.26+s*.3,2.22,0],[-.26+s*.14,2.36,.05]],.03,5),'#6b3924');
    if(goat||cow)b.add(hose([[-.26+s*.18,1.77,0],[-.26+s*.27,2.02,-.04],[-.26+s*(goat?.2:.42),2.16,goat?-.24:0]],.055,10),cow?'#e8d7ae':'#7b6249');
    for(const z of [-.22,.22])b.add(cyl(1,.8,10),fur,[s*.32,.3,z],[.14,.56,.13]).add(ball(10,8),dark,[s*.32,.05,z+.04],[.14,.08,.15]);
    if(cow)b.add(ball(12,8),'#2c2a2e',[s*.3,.86,s*.3],[.27,.23,.16],[0,0,0],{ink:false}).add(ball(10,8),'#2c2a2e',[-.26+s*.3,1.62,.2],[.2,.17,.2],[0,0,0],{ink:false});
  }
  if(cow)b.add(torus(.3,.035,8,24),'#c8332a',[-.24,.98,.05],[1,1.1,1],[PI/2-.3,0,0]).add(ball(10,8),'#e2ae46',[-.27,.82,.44],[.11,.13,.09],[0,0,0],{gloss:true});
  if(goat)b.add(cone(8),'#f7efdd',[-.4,.86,.45],[.11,.36,.08],[PI,0,0]);
  if(marmot)b.add(rbox(.07,.1,.05,.018),'#fffdf2',[-.45,1.05,.56]).add(rbox(.07,.1,.05,.018),'#fffdf2',[-.36,1.05,.56]).add(ball(12,8),'#7c4526',[.55,.3,-.15],[.34,.14,.14],[0,0,.5]);
  b.add(ball(10,8),marmot||goat?'#3a2a28':'#8d4f4a',[-.4,1.3,.56],[.09,.06,.055]);
  b.build(root);
  const paws=[];
  if(marmot)for(const s of [-1,1]){
    const paw=group(root,s*.56,1,0);
    kit().add(ball(12,8),fur,[0,0,0],[.15,.38,.13]).add(ball(8,6),belly,[0,.3,.08],[.09,.09,.06],[0,0,0],{ink:false}).build(paw);
    paws.push(paw);
  }
  return {root,paws};
}

/* ---------------- Häuser, Berge, Pflanzen ---------------- */
export function createCottage(index){
  const wall=['#f7d399','#f7eed1','#e6a674'][index%3],roof=index%2?'#b84c32':'#417080',roofLight=index%2?'#d0623f':'#548996';
  const wood='#70402b',cream='#fff2c8',glass='#2b5d73',stone=['#a99379','#97836d','#bba58a'];
  const plain={ink:false};
  const b=kit()
    .add(rbox(4.12,.84,2.72,.1),'#9f8a70',[0,-.38,0])
    .add(rbox(4,2,2.6,.07),wall,[0,1,0],1,[0,0,0],{shade:.2});
  for(let i=0;i<22;i++)b.add(rbox(.3,.19,.07,.04),stone[i%3],[-1.92+(i%11)*.385,i<11?-.12:-.38,1.37],1,[0,0,0],plain);
  // Fachwerk
  for(const x of [-1.96,-.52,.52,1.96])b.add(rbox(.11,2.0,.08,.02),wood,[x,1,1.3],1,[0,0,0],plain);
  for(const y of [.08,1.9])b.add(rbox(4.04,.11,.09,.025),wood,[0,y,1.3],1,[0,0,0],plain);
  // Giebelfüllung und Dach mit Schindelreihen
  const gable=new T.Shape();
  gable.moveTo(-1.28,0);gable.lineTo(1.28,0);gable.lineTo(0,.95);
  for(const x of [-1.96,1.96])b.add(extrude(gable,.04,.02),wall,[x,1.96,0],1,[0,PI/2,0],plain);
  for(const s of [-1,1]){
    b.add(rbox(4.6,.14,1.9,.04),roof,[0,2.55,s*.78],1,[s*.6,0,0]);
    for(let row=0;row<5;row++)for(let i=0;i<13;i++){
      const u=-.75+row*.37,off=(row%2)*.17;
      b.add(rbox(.33,.07,.4,.03),(i+row)%3?roof:roofLight,
        [-2.1+i*.345+off,2.65-u*Math.sin(.6),s*(.79+u*Math.cos(.6))],1,[s*.66,0,0],plain);
    }
  }
  b.add(cyl(1,1,10),wood,[0,3.11,0],[.09,4.66,.09],[0,0,PI/2]);
  // Schornstein
  b.add(rbox(.48,1.5,.46,.04),'#a4594a',[1.3,2.91,-.42]).add(rbox(.62,.18,.61,.04),'#4e342e',[1.3,3.68,-.42]);
  for(let i=0;i<6;i++)b.add(rbox(.5,.03,.48,.008),'#d9b6a2',[1.3,2.5+i*.2,-.42],1,[0,0,0],plain);
  // Tür, Vordach, Stufe, Laterne
  b.add(rbox(.82,1.62,.1,.03),cream,[0,.79,1.31]).add(rbox(.66,1.5,.1,.04),wood,[0,.75,1.35]);
  for(const x of [-.2,0,.2])b.add(rbox(.02,1.42,.02,.006),'#4f2c1e',[x,.75,1.405],1,[0,0,0],plain);
  b.add(ball(8,6),'#f0bd4f',[.22,.74,1.43],.05,[0,0,0],{gloss:true})
    .add(rbox(1.15,.09,.5,.03),roof,[0,1.75,1.5],1,[.35,0,0])
    .add(rbox(1.0,.16,.4,.05),'#b7a48a',[0,0,1.52])
    .add(rbox(.13,.2,.13,.03),'#ffd766',[.55,1.3,1.4],1,[0,0,0],{gloss:true})
    .add(cone(6),'#3b2a22',[.55,1.45,1.4],[.12,.11,.12]);
  // Fenster mit Läden und Blumenkästen
  for(const side of [-1,1]){
    const x=side*1.22;
    b.add(rbox(.82,.96,.07,.025),cream,[x,1.02,1.31])
      .add(rbox(.68,.82,.07,.015),glass,[x,1.02,1.34],1,[0,0,0],{gloss:true,ink:false})
      .add(rbox(.05,.84,.04,.012),cream,[x,1.02,1.39],1,[0,0,0],plain)
      .add(rbox(.72,.05,.04,.012),cream,[x,1.02,1.39],1,[0,0,0],plain)
      .add(rbox(.95,.19,.24,.04),'#88482d',[x,.44,1.44]);
    for(const s of [-1,1]){
      b.add(rbox(.27,.94,.06,.02),roof,[x+s*.57,1.02,1.34]);
      for(let i=0;i<4;i++)b.add(rbox(.21,.035,.03,.01),cream,[x+s*.57,.72+i*.2,1.385],1,[0,0,0],plain);
    }
    for(let i=0;i<7;i++){
      b.add(ball(6,5),'#4f8f36',[x-.39+i*.13,.56,1.46],[.09,.07,.09],[0,0,0],plain);
      b.add(ball(6,5),['#ff5d6c','#ffd23f','#ffffff'][(i+index)%3],[x-.39+i*.13,.63+(i%2)*.04,1.48],.052,[0,0,0],plain);
    }
  }
  // Holzstapel und Fass
  for(let i=0;i<9;i++)b.add(cyl(1,1,9),i%2?'#9a6540':'#b07a4e',[-2.25,.11+Math.floor(i/3)*.2,-.3+(i%3)*.23+Math.floor(i/3)*.06],[.11,.42,.11],[0,0,PI/2],plain);
  b.add(cyl(1,1,12),'#8a5a36',[2.28,.36,.85],[.26,.72,.26]).add(torus(.27,.025,6,18),'#4c4a4f',[2.28,.18,.85],1,[PI/2,0,0],plain).add(torus(.27,.025,6,18),'#4c4a4f',[2.28,.55,.85],1,[PI/2,0,0],plain);
  const house=b.build(null);
  return house;
}

export function createMountains(random){
  const b=kit();
  for(let i=0;i<52;i++){
    const angle=i*2*PI/52,h=7+random()*19,x=Math.cos(angle)*105,z=Math.sin(angle)*85;
    const geo=new T.ConeGeometry(1,1,11,6).toNonIndexed(),p=geo.attributes.position;
    for(let k=0;k<p.count;k++){
      const y=p.getY(k);
      if(y>.49||y<-.49)continue;
      const a=Math.atan2(p.getZ(k),p.getX(k)),j=1+.24*Math.sin(a*3+i+y*9)+.11*Math.sin(a*7+y*23);
      p.setXYZ(k,p.getX(k)*j,y,p.getZ(k)*j);
    }
    geo.computeVertexNormals();
    b.add(geo,i%3?'#6f95a0':'#7fa596',[x,h/2-5,z],[18,h,17],[0,i,0],{ink:false,shade:.4});
    const cap=new T.ConeGeometry(1,1,11,2).toNonIndexed(),q=cap.attributes.position;
    for(let k=0;k<q.count;k++)if(q.getY(k)<-.49&&Math.hypot(q.getX(k),q.getZ(k))>.5){
      const a=Math.atan2(q.getZ(k),q.getX(k));
      q.setY(k,-.5-.28*Math.max(0,Math.sin(a*5+i)));
    }
    cap.computeVertexNormals();
    b.add(cap,'#f2f4ee',[x,h*.86-5,z],[5,h*.29,4.8],[0,i,0],{ink:false});
  }
  return b.build(null,{ink:false});
}

// Baumformen für die instanzierten Wälder, mit Licht-Schatten-Verlauf als Vertexfarbe.
function tint(geo,low,high){
  const p=geo.attributes.position,col=[];
  let min=Infinity,max=-Infinity;
  for(let i=0;i<p.count;i++){min=Math.min(min,p.getY(i));max=Math.max(max,p.getY(i));}
  for(let i=0;i<p.count;i++){const k=low+(high-low)*(p.getY(i)-min)/(max-min||1);col.push(k,k,k);}
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3));
  return geo;
}
export function treeShapes(){
  const pine=new T.ConeGeometry(1,1,18,3),n=pine.attributes.position;
  for(let i=0;i<n.count;i++){
    const angle=Math.atan2(n.getX(i),n.getZ(i)),scallop=Math.cos(angle*10),low=.5-n.getY(i);
    const spread=1+.16*scallop*low;
    n.setXYZ(i,n.getX(i)*spread,n.getY(i)-.11*Math.max(0,scallop)*low,n.getZ(i)*spread);
  }
  pine.computeVertexNormals();
  const leaf=new T.SphereGeometry(1,9,7),p=leaf.attributes.position,v=new V();
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);
    const k=1+.13*Math.sin(v.x*7+1)*Math.sin(v.y*6)*Math.sin(v.z*8+2)+.05*Math.sin((v.x+v.z)*13);
    p.setXYZ(i,v.x*k,v.y*k,v.z*k);
  }
  const wood=new T.CylinderGeometry(.6,1,1,8,3),w=wood.attributes.position;
  for(let i=0;i<w.count;i++)if(w.getY(i)<-.49){w.setX(i,w.getX(i)*1.7);w.setZ(i,w.getZ(i)*1.7);}
  wood.computeVertexNormals();
  // Blumen und Bodenkraut sind winzig: 20 Dreiecke genügen.
  const bud=new T.IcosahedronGeometry(1,0);
  // Bake secondary shapes into each reusable canopy tier. The forest keeps
  // its four instanced batches, including the original wind and sight shader.
  const tier=kit(),crown=kit(),trunk=kit();
  tier.add(pine,'#c7c7c7',[0,0,0],1,[0,0,0],{shade:.55});
  crown.add(leaf,'#d7d7d7',[0,0,0],1,[0,0,0],{shade:.49});
  trunk.add(wood,'#d4c2aa',[0,0,0],1,[0,0,0],{shade:.35});
  const cluster=new T.IcosahedronGeometry(1,0);
  for(let i=0;i<9;i++){
    const a=i*2.39996,x=Math.sin(a),z=Math.cos(a);
    // Stagger descending spruce boughs, with short, pale new tips.
    const y=-.34+.055*Math.sin(i*12);
    tier.add(cluster,i%2?'#e4e6d5':'#bdcfbf',[.74*x,y,.74*z],[.32,.19,.56],[.28,a,0,'YXZ'],{shade:.47});
    for(const s of [-1,1]){
      const angle=a+.14*s;
      tier.add(cone(4),i%3?'#ffffeb':'#d6e5d4',[Math.sin(angle)*.99,y-.048,Math.cos(angle)*.99],
        [.157,.49,.158],[1.92,angle,0,'YXZ'],{shade:.45});
    }
    const lat=Math.asin((i-4)/5),r=Math.cos(lat);
    // Irregular clusters of sunlit outer leaves, including a darker underside.
    crown.add(cluster,i%3?'#f8ffed':'#dcdfc5',[x*r*.91,Math.sin(lat)*.91,z*r*.91],
      [.33,.37,.31],[a,lat,0],{shade:.44});
    crown.add(cluster,'#fffada',[x*r*1.1,Math.sin(lat)*.95+.13,z*r*1.1],
      [.17,.12,.19],[a,lat,0]);
  }
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3,x=Math.sin(a),z=Math.cos(a);
    // The trunk instances are considerably taller than they are wide.
    trunk.add(cyl(.17,.61,5),'#d0bfa5',[1.28*x,-.423,1.28*z],[1.12,2.38,.22],
      [1.68,a,0,'YXZ']);
    trunk.add(cyl(.35,.76,5),'#dac7b6',[1.41*x,.24+i*.039,1.41*z],[.79,3.54,.12],
      [1.46,a,0,'YXZ']);
    trunk.add(cyl(.13,.21,4),i%2?'#96816a':'#ffe6c1',[.84*x,-.036,.84*z],[.89,.72,1]);
  }
  const geo=b=>b.build(null,{ink:false}).children[0].geometry;
  return {pine:geo(tier),leaf:geo(crown),bud:tint(bud,.8,1.15),wood:geo(trunk),ramp};

}

/* ---------------- Leben in der Landschaft ---------------- */
export function createAmbience(scene,{ground,clear,random,chimneys}){
  const dummy=new T.Object3D();
  function swarm(geo,material,count,colors){
    const mesh=new T.InstancedMesh(geo,material,count);
    mesh.frustumCulled=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    if(colors)for(let i=0;i<count;i++)mesh.setColorAt(i,linear(colors[i%colors.length]));
    scene.add(mesh);return mesh;
  }
  const set=(mesh,i,x,y,z,sx,sy,sz,rx=0,ry=0,rz=0)=>{
    dummy.position.set(x,y,z);dummy.scale.set(sx,sy,sz);dummy.rotation.set(rx,ry,rz);
    dummy.updateMatrix();mesh.setMatrixAt(i,dummy.matrix);
  };
  const white=new T.MeshToonMaterial({gradientMap:ramp});

  // Grasbüschel und Kiesel
  const blade=new T.ConeGeometry(.038,.27,3);blade.translate(0,.135,0);
  const tufts=swarm(blade,white,5400,['#5f9b35','#7cb240','#94c14a']);
  for(let n=0,tries=0;n<1800&&tries<9000;tries++){
    const x=random()*120-60,z=random()*58-29;
    if(!clear(x,z))continue;
    for(let j=0;j<3;j++)set(tufts,n*3+j,x+(j-1)*.09,ground(x,z),z+(j%2)*.05,1,.7+random()*.8,1,0,0,(1-j)*.45);
    n++;
  }
  const stone=new T.DodecahedronGeometry(1);
  const rocks=swarm(stone,white,220,['#a79f8f','#bfb6a3','#8f8a80']);
  for(let n=0,tries=0;n<220&&tries<3000;tries++){
    const x=random()*120-60,z=random()*58-29;
    if(!clear(x,z))continue;
    const r=.07+random()*.22;
    set(rocks,n++,x,ground(x,z),z,r*1.3,r*.8,r,random(),random()*6,random());
  }

  // Schmetterlinge
  const wing=new T.CircleGeometry(.11,8);wing.translate(.1,0,0);wing.rotateX(-PI/2);
  const flyers=Array.from({length:28},()=>{
    let x=0,z=0,tries=0;
    do{x=random()*100-50;z=random()*50-25;}while(!clear(x,z)&&++tries<50);
    return {x,z,p:random()*6.28};
  });
  const wings=swarm(wing,new T.MeshBasicMaterial({side:T.DoubleSide,transparent:true}),56,['#ffd23f','#ffd23f','#ffffff','#ffffff','#ff8a5c','#ff8a5c','#8fc6ff','#8fc6ff']);
  // Lake gulls face +X. Share five articulated batches across both flocks.
  const body=kit(),snow='#fff8e6',slate='#94aebf',tip='#25364a';
  const plume=ball(10,7);
  body.add(ball(16,10),snow,[0,0,0],[.44,.159,.178],[0,0,.07],{shade:.35});
  body.add(plume,slate,[-.08,.068,0],[.358,.116,.176]);
  body.add(ball(14,10),snow,[.316,.11,0],[.171,.157,.157]);
  body.add(cone(10),'#ffb52e',[.537,.1,0],[.061,.234,.071],[0,0,-1.67]);
  body.add(plume,'#bb5732',[.506,.071,0],[.085,.019,.047]);
  for(const s of [-1,1]){
    body.add(plume,'#182534',[.387,.148,s*.134],.037);
    body.add(ball(6,4),'#ffffff',[.405,.16,s*.159],.011);
    body.add(plume,'#ee943c',[-.327,-.083,s*.072],[.111,.028,.039]);
  }
  for(let j=-2;j<=2;j++)
    body.add(plume,snow,[-.417,.035,j*.053],[.229,.029,.064],[0,j*.15,-.09]);
  const count=16;
  const batch=b=>swarm(b.build(null,{ink:false}).children[0].geometry,toonMaterial,count);
  const gulls=batch(body);
  const fans=[-1,1].map(s=>{
    const arm=kit(),hand=kit();
    arm.add(plume,slate,[.009,.025,s*.278],[.207,.065,.37],[0,s*.14,0]);
    for(let j=0;j<5;j++)
      arm.add(plume,'#dbe6e7',[-.127,.005,s*(.13+j*.098)],[.152,.032,.091],[0,s*.34,0]);
    for(let j=0;j<6;j++){
      const length=.32-j*.026;
      const x=.052-j*.071,z=s*(length*.68-j*.021);
      hand.add(plume,j<3?tip:'#708ba2',[x,0,z],[.074,.029,length],[0,-s*(.33+j*.092),0]);
      hand.add(plume,j<3?slate:snow,[x+.032,.018,z*.48],[.08,.028,length*.74],[0,-s*.44,0]);
    }
    return {s,arm:batch(arm),hand:batch(hand)};
  });
  const shoulder=new T.Object3D(),elbow=new T.Object3D();
  function fly(time){
    for(let i=0;i<count;i++){
      const direction=i<8?1:-1;
      const a=direction*time*.104+(i%8)*.104+(i<8?0:PI);
      const r=(i<8?42:28)+(i%3)*2.1,phase=time*7.7+i*2.35;
      const beat=Math.sin(phase)*smoothFlight(time,i);
      const scale=.86+.19*Math.sin(i*37);
      dummy.position.set(Math.cos(a)*r,11+2*Math.sin(a*3+i*.7)+.09*beat+(i<8?0:4),Math.sin(a)*r*.53);
      dummy.rotation.set(.21*direction,.0,.035*Math.cos(phase),'YZX');
      dummy.rotation.y=Math.atan2(-direction*.53*Math.cos(a),-direction*Math.sin(a));
      dummy.scale.setScalar(scale);dummy.updateMatrix();
      gulls.setMatrixAt(i,dummy.matrix);
      for(const {s,arm,hand} of fans){
        shoulder.position.set(.03,.07,s*.09);
        shoulder.rotation.x=-s*(.18+.68*beat);
        shoulder.updateMatrix();shoulder.matrix.premultiply(dummy.matrix);
        arm.setMatrixAt(i,shoulder.matrix);
        elbow.position.set(.027,0,s*.546);
        elbow.rotation.x=s*(.25+.32*Math.cos(phase)*smoothFlight(time,i));
        elbow.updateMatrix();elbow.matrix.premultiply(shoulder.matrix);
        hand.setMatrixAt(i,elbow.matrix);
      }
    }
    dummy.rotation.order='XYZ';
    gulls.instanceMatrix.needsUpdate=true;
    for(const {arm,hand} of fans)arm.instanceMatrix.needsUpdate=hand.instanceMatrix.needsUpdate=true;
  }
  function smoothFlight(time,i){
    return T.MathUtils.smoothstep(Math.sin(time*1.11+i*2),-.65,.4);
  }
  // Schornsteinrauch
  const puff=ball(8,6);
  const smoke=swarm(puff,new T.MeshBasicMaterial({color:0xf3eee4,transparent:true,opacity:.62,depthWrite:false}),chimneys.length*6);
  // Wolken
  const cloud=kit();
  for(let c=0;c<14;c++){
    const a=c*PI/7+random()*.3,x=Math.cos(a)*(78+random()*14),z=Math.sin(a)*(62+random()*10),y=24+random()*14;
    for(const [dx,dy,s] of [[0,0,3.6],[-3.4,-.6,2.4],[3.6,-.5,2.6],[1.4,1.4,2.7],[-1.6,1,2.3]])
      cloud.add(ball(12,8),'#fffaf0',[x+dx,y+dy,z],[s,s*.66,s*.8],[0,0,0],{ink:false});
  }
  const clouds=cloud.build(scene,{ink:false});
  clouds.children.forEach(m=>{m.material=new T.MeshBasicMaterial({vertexColors:true,fog:false,transparent:true,opacity:.93});m.castShadow=m.receiveShadow=false;});
  // Fahrstaub und Auspuffwölkchen
  const dust=swarm(puff,new T.MeshBasicMaterial({color:0xe9d8b0,transparent:true,opacity:.6,depthWrite:false}),22);

  return (time,car,moving)=>{
    clouds.rotation.y=time*.006;
    flyers.forEach((f,i)=>{
      const x=f.x+Math.sin(time*.7+f.p)*1.6,z=f.z+Math.cos(time*.53+f.p*2)*1.6;
      const y=ground(x,z)+.9+.35*Math.sin(time*2.3+f.p),head=time*.6+f.p,flap=.9*Math.sin(time*17+f.p);
      set(wings,i*2,x,y,z,1,1,.75,0,head,flap);
      set(wings,i*2+1,x,y,z,1,1,.75,0,head+PI,flap);
    });
    fly(time);
    chimneys.forEach(([x,y,z],c)=>{
      for(let j=0;j<6;j++){
        const u=(time*.22+j/6+c*.31)%1,s=(.1+u*.34)*(1-u*u*u);
        set(smoke,c*6+j,x+u*u*1.4+Math.sin(u*9+c)*.14,y+u*2.5,z,s,s,s);
      }
    });
    for(let i=0;i<22;i++){
      if(!car){set(dust,i,0,-20,0,.001,.001,.001);continue;}
      const u=(time*(moving?2.3:.8)+i/22)%1,back=-1.5-u*(moving?2.3:.7);
      const side=moving&&i<14?(i%2?.62:-.62):.46;
      const at=new V(back,.3+u*(moving?.55:.4)+(i%3)*.06,side+Math.sin(i*7)*.18*u).applyQuaternion(car.quaternion).multiplyScalar(1).add(car.position);
      const s=moving?(.06+u*.19)*(1-u*u):i>17?(.025+u*.07)*(1-u):.001;
      set(dust,i,at.x,at.y,at.z,s,s,s);
    }
    for(const mesh of [wings,smoke,dust])mesh.instanceMatrix.needsUpdate=true;
  };
}
