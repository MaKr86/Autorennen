// Event props share the live car’s coordinate system and the board’s lighting.
import {sceneTime} from './race.mjs';
import {createCritter} from './models.js';
const T=window.THREE;
const teal='#102e34',ivory='#fff4d8',gold='#ffd04c',red='#e4402d';
const ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
const tau=2*Math.PI;
export function eventText(m){
  const money='5 Spielmarken in die Kasse zahlen';
  const distance=(m.to*50).toLocaleString('de-DE')+' m';
  switch(m.event){
    case 1:return ['Pfffft!','Der Reifen macht Diät!','Für den Reifenwechsel 1 Runde aussetzen','tyre'];
    case 2:return ['ZACK!','Wild geparkt, teuer gechillt!','Parkverbot! 2 Runden aussetzen','stop'];
    case 3:return ['HUST!','Der Vergaser hat Schluckauf!',money,'repair'];
    case 4:return ['WUSCH!','Wer hat die Rakete bestellt?!','Spurtprämie · Vorrücken auf 3.000 m','boost'];
    case 5:return ['KLONK!','Klonk! Der Motor kündigt!',m.garage?'In der Werkstatt warten, bis dich jemand einholt':'Als Schlusslicht 1 Runde aussetzen','repair'];
    case 6:return ['HÄ?!','Links? Rechts? Äh … ja!','1 Runde aussetzen und 5 Marken zahlen','turn'];
    case 7:return ['UFF!','Benzin alle? Beine an!',m.effect?'Vollgetankt · Zum nächsten Auto auf '+distance+' vorfahren':'Vollgetankt · Noch einmal würfeln','fuel'];
    case 8:return m.effect>0?['HOPP!','Das Murmeltier gibt Gas!','Freie Fahrt · 2 Felder vorrücken','paw']:
      m.effect<0?['MÄÄH!','Die Ziege klaut die Startnummer!','Der Ziege nach · 1 Feld zurück','paw']:
      ['MUUH!','Bitte alle lächeln!','Fürs Kuhfoto auf diesem Feld bleiben','paw'];
    case 9:return ['HOPPLA!','Das Reh hat Vorfahrt!','Wildwechsel · Zurück zu Nr. 8','paw'];
    case 10:return ['PIEEP!','Rückwärtsgang mit Aussicht!',m.effect?'Zum nächsten Auto zurück auf '+distance:'Halteverbot · '+money,'turn'];
    case 11:return ['TATÜ!','Nur ganz kurz, Herr Wachtmeister!','Halteverbot! 2 Runden aussetzen','stop'];
    case 12:return ['BRZZT!','Die Zündkerze nimmt frei!','Warten, bis alle anderen aufgeholt haben','repair'];
  }
}
// A camera-facing column with advected density, translucent wisps and a
// shaded core. Sample a shared tile of smooth noise instead of solid puffs.
let noiseMap,plumePlane;
function exhaust(parent,heavy){
  if(!noiseMap){
    const data=new Uint8Array(128*128*4);
    let seed=719;
    for(let i=0;i<data.length;i++){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0;
      data[i]=seed>>>24;
    }
    noiseMap=new T.DataTexture(data,128,128,T.RGBAFormat);
    noiseMap.wrapS=noiseMap.wrapT=T.RepeatWrapping;
    noiseMap.magFilter=noiseMap.minFilter=T.LinearFilter;
    noiseMap.needsUpdate=true;
    plumePlane=new T.PlaneGeometry(1,1);
  }
  const time={value:0};
  const material=new T.ShaderMaterial({
    uniforms:{mist:{value:noiseMap},time,heavy:{value:heavy?1:0}},
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v;
      void main(){
        v=uv;
        vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
        p.xy+=vec2(position.x*3.35,uv.y*3.48)*length(modelMatrix[0].xyz);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`uniform float time,heavy;
      uniform sampler2D mist;
      varying vec2 v;
      vec2 field(vec2 p){
        return texture2D(mist,p/128.).rg-.5;
      }
      void main(){
        float y=v.y;
        vec2 p=vec2(v.x-.5,y);
        vec2 drift=vec2(0.,time*1.35);
        vec2 curl=field(p*4.-drift);
        p.x-=y*(.17+.13*sin(time*2.7-y*6.))+(y+.07)*curl.x*.38;
        vec2 q=vec2(p.x*7.,y*5.)-drift*1.57+curl*1.2;
        vec2 a=field(q),b=field(q*2.3+a*2.+time*.36);
        float billow=a.x+.52*b.y+.26*field(q*5.7+b*2.).x+.12*field(q*12.3).r;
        float width=.048+.31*y+.036*sin(13.*y-time*4.);
        float density=1.-abs(p.x)/width+billow*1.38;
        float fade=smoothstep(.0,.04,y)*(1.-smoothstep(.59,1.,y));
        fade*=smoothstep(.0,.07,v.x)*(1.-smoothstep(.93,1.,v.x));
        fade*=smoothstep(y,y+.28,time*.96)*(1.-smoothstep(4.1+y,5.25+y,time));
        float alpha=smoothstep(-.24,1.3,density)*fade*(.69+.23*heavy);
        vec3 shadow=mix(vec3(.12,.14,.16),vec3(.034,.031,.046),heavy);
        vec3 col=mix(shadow,vec3(.78,.76,.72),clamp(.19+y*.61-.28*density+.37*a.y-.55*p.x,.0,1.));
        gl_FragColor=vec4(col,alpha);
        #include <encodings_fragment>
      }`
  });
  const plume=new T.Mesh(plumePlane,material);
  plume.frustumCulled=false;
  plume.position.set(.49,1.17,.08);
  parent.add(plume);
  return {time,material};
}

export function attachEvent(m,car,{colors,part,sphere,cube,tube}){
  const scene=new T.Group();
  scene.position.x=.6;
  car.add(scene);
  const {wheels,pilot}=car.userData;
  const mounts=[scene],disposables=[];
  const mount=parent=>{
    const child=new T.Group();
    parent.add(child);
    mounts.push(child);
    return child;
  };
  const attached=mount(car);
  const home=pilot.position.clone();
  const saved=wheels.map(w=>({position:w.position.clone(),rotation:w.rotation.clone(),scale:w.scale.clone()}));
  const updates=[];
  const update=fn=>updates.push(fn);
  const group=(parent=scene,x=0,y=0,z=0)=>{
    const o=new T.Group();parent.add(o);o.position.set(x,y,z);return o;
  };
  const oval=(o,c,...args)=>part(o,sphere,c,...args);
  const box=(o,c,...args)=>part(o,cube,c,...args);
  const cylinder=(o,c,...args)=>part(o,tube,c,...args);
  const spin=(o,c,x,y,z,r,d)=>{const a=cylinder(o,c,x,y,z,r,d,r);a.rotation.x=Math.PI/2;return a;};
  function setup(){
    const n=m.event,paint=colors[m.seat];
    update(t=>{
      pilot.rotation.z=.17*Math.sin(t*22);
      pilot.rotation.y=-.45-.33*Math.sin(t*17);
    });
    function money(){
      const till=group(scene,2.68,0,.28);
      box(till,teal,0,.45,0,1.07,.88,.86);
      box(till,gold,0,.92,0,1.18,.13,.98);
      box(till,teal,0,1,0,.68,.04,.11);
      spin(till,gold,0,.45,.46,.24,.05);
      for(let i=0;i<5;i++){
        const coin=group();
        spin(coin,'#db8419',0,0,0,.23,.1);
        spin(coin,gold,0,0,.05,.19,.04);
        box(coin,'#bc6719',0,0,.08,.044,.23,.03);
        update(t=>{
          const u=ease(t,.23+i*.105,.51+i*.105);
          coin.visible=u>0&&u<1;
          coin.position.set(-1.32+4*u,2.26-1.28*u+1.48*Math.sin(Math.PI*u),.29);
          coin.rotation.y=u*tau*2;
          till.scale.y=1+.09*Math.sin(t*60);
        });
      }
    }
    function smoke(){
      const plume=exhaust(scene,n===5);
      disposables.push(plume.material);
      update(t=>plume.time.value=(t-.11)*sceneTime/1000);
      update(t=>{if(t>.19){car.rotation.z+=.036*Math.sin(t*132);pilot.rotation.z=-.23+.14*Math.sin(t*44);}});
    }
    function prohibition(cross){
      const o=group(scene,2.4,0,-.58);
      cylinder(o,'#63757e',0,1.2,0,.077,2.4,.077);
      spin(o,red,0,2.16,0,.77,.1);spin(o,'#1c5488',0,2.16,.06,.62,.06);
      box(o,red,0,2.16,.11,1.34,.14,.05).rotation.z=-.8;
      if(cross)box(o,red,0,2.16,.11,1.34,.14,.05).rotation.z=.8;
      update(t=>{o.rotation.z=.29*Math.sin(t*34)*Math.exp(-4*Math.max(t-.22,0));});
    }
    function sparks(x,y){
      for(let i=0;i<18;i++){
        const star=box(scene,i%2?gold:ivory,0,0,0,.095,.34,.12);
        update(t=>{
          const a=i*2.4,u=(t*4+i/18)%1;
          star.visible=t>.2;
          star.position.set(x+Math.sin(a)*u*1.6,y+Math.cos(a)*u*1.23,.26);
          star.rotation.z=-a;star.scale.y=.35*(1-u);
        });
      }
    }
    // Second beat: a physical payoff after the driver's first reaction.
    if(n===1){
      const spare=group(attached);
      spin(spare,'#232532',0,0,0,.49,.3);
      spin(spare,ivory,0,0,.15,.34,.03);
      spin(spare,paint,0,0,.18,.27,.04);
      spin(spare,'#bccad1',0,0,.21,.115,.06);
      for(let j=0;j<6;j++){
        const a=tau*j/6;
        spin(spare,teal,.195*Math.cos(a),.195*Math.sin(a),.208,.034,.02);
      }
      update(t=>{
        const u=ease(t,.47,.86);
        spare.visible=u>0&&t<.96;
        spare.position.set(4.5-3.32*u,.49+1.23*Math.abs(Math.sin(u*Math.PI*2))*(1-u),1.42-.43*ease(t,.81,.94));
        spare.rotation.z=u*7;
        spare.scale.setScalar(1-ease(t,.89,.96));
      });
    }
    if(n===2||n===11){
      const stamp=group(attached);
      cylinder(stamp,red,0,0,0,.39,.13,.39);
      cylinder(stamp,teal,0,.24,0,.1,.4,.1);
      oval(stamp,'#98502b',0,.47,0,.25,.16,.25);
      update(t=>{
        const hit=ease(t,.64,.71)*(1-ease(t,.72,.84));
        stamp.visible=t>.51&&t<.86;
        stamp.position.set(.56,3.54-1.63*hit,1.14);
        stamp.rotation.z=.38*(1-hit);
        stamp.scale.setScalar(ease(t,.51,.61)*(1-ease(t,.77,.86)));
        car.position.y-=.088*hit;
      });
    }
    if(n===3||n===5||n===12){
      // Bolts and washers pop out of the bonnet, then bounce away.
      for(let i=0;i<6;i++){
        const nut=group(attached);
        spin(nut,i%2?gold:'#c2d2d7',0,0,0,.116,.08);
        spin(nut,teal,0,0,.043,.053,.012);
        if(i%2)box(nut,'#848f9b',0,-.14,0,.084,.23,.08);
        update(t=>{
          const u=ease(t,.42+i*.028,.86+i*.023);
          nut.visible=u>0&&u<1;
          const fall=Math.min(1,u/.69);
          nut.position.set(1.02+((i%3)-.72)*u*1.68,1.43-1.27*fall+1.51*Math.sin(fall*Math.PI)+
            (u>.69?.36*Math.sin((u-.69)/.31*Math.PI):0),.44+u*(.74+.12*i));
          nut.rotation.set(3*u,i+u*7,12*u);
          nut.scale.setScalar(1-ease(u,.86,1));
        });
      }
    }
    if(n===4||n===7||n===8&&m.effect>0){
      const prize=group(attached);
      if(n===7){
        cylinder(prize,ivory,0,.7,0,.035,1.64,.035);
        for(let i=0;i<5;i++)for(let j=0;j<3;j++)
          box(prize,(i+j)%2?ivory:teal,.11+i*.21,1.42-j*.21,0,.21,.21,.05);
      }else{
        box(prize,teal,0,0,0,.66,.2,.48);
        cylinder(prize,gold,0,.29,0,.095,.46,.095);
        oval(prize,gold,0,.68,0,.39,.42,.39);
        cylinder(prize,ivory,0,.9,0,.36,.065,.36);
        for(const side of [-1,1]){
          spin(prize,gold,.4*side,.69,0,.216,.13);
          spin(prize,'#ad621a',.4*side,.69,.07,.131,.025);
        }
      }
      update(t=>{
        const lift=ease(t,.47,.66)*(1-ease(t,.83,.97));
        prize.scale.setScalar(lift);
        prize.position.set(n===7?.65:1.04,1.3+.64*lift+.1*Math.sin(t*35),.32);
        prize.rotation.y=n===7?.45*Math.sin(t*32):tau*ease(t,.52,.79);
      });
    }
    if(n===6||n===9){
      // Dizzy stars orbit the helmet after the sign spins or the deer jumps.
      const orbit=group(attached,-.65,2.62,0);
      for(let i=0;i<4;i++){
        const star=group(orbit,Math.cos(i*1.57)*.86,0,Math.sin(i*1.57)*.86);
        for(let j=0;j<3;j++)box(star,j?gold:ivory,0,0,0,.35,.091,.087).rotation.z=j*Math.PI/3;
      }
      update(t=>{
        orbit.scale.setScalar(ease(t,.52,.64)*(1-ease(t,.85,.98)));
        orbit.rotation.set(.16,t*19,.11*Math.sin(t*26));
      });
    }
    if(n===8&&m.effect<=0){
      const prop=group(attached);
      if(m.effect<0){
        // A trail of torn race-number paper follows the escaping goat.
        for(let j=0;j<9;j++){
          const scrap=box(prop,ivory,0,0,0,.14,.1,.023);
          update(t=>{
            const u=ease(t,.54+j*.018,.84+j*.017);
            scrap.visible=u>0&&u<1;
            scrap.position.set(2.4-u*2.7,.86+Math.sin(u*Math.PI)*(1+j%3*.42),.82+.13*j);
            scrap.rotation.set(j,t*34,u*12);
          });
        }
      }else{
        box(prop,teal,0,0,0,.83,.53,.42);
        box(prop,ivory,0,.34,0,.44,.18,.29);
        spin(prop,'#889ca6',0,0,.23,.21,.17);
        spin(prop,teal,0,0,.32,.15,.035);
        const flash=oval(prop,ivory,0,.39,.22,1,1,1);
        update(t=>{
          prop.position.set(1.45,1.79,1.23);
          prop.rotation.y=-.63;
          prop.scale.setScalar(ease(t,.45,.59)*(1-ease(t,.79,.9)));
          flash.scale.setScalar(.54*Math.exp(-(((t-.737)/.018)**2)));
        });
      }
    }
    if(n===10){
      for(let i=0;i<3;i++){
        const arrow=group(attached,.6-i*.65,1.25,1.15);
        for(const s of [-1,1])box(arrow,gold,0,s*.14,0,.12,.43,.09).rotation.z=-s*.75;
        update(t=>arrow.scale.setScalar(ease(t,.46+i*.055,.56+i*.055)*(1-ease(t,.82,.96))*(1+.17*Math.sin(30*t-i))));
      }
    }
    if(n===1){
      const tire=wheels[3];
      const puddle=oval(attached,'#17171c',1.18,.05,.95,.1,.085,.29);
      update(t=>{
        const f=ease(t,.13,.37)*(1-ease(t,.82,.98));
        tire.rotation.z=0;tire.scale.set(1+.36*f,1-.64*f,1+.32*f);
        tire.position.y=.47-.103*f;puddle.scale.x=.8*f;puddle.position.y=.264*f;
        car.rotation.z-=.084*f;
        car.position.y-=.067*f;
        pilot.rotation.y=-.86*f;pilot.rotation.z=-.37*f;
      });
      for(let i=0;i<6;i++){
        const air=box(scene,ivory,0,0,0,.34,.039,.043);
        update(t=>{
          const u=(t*5+i/6)%1;
          air.visible=t>.23&&t<.77;
          air.position.set(.95+u*1.6,.24+.48*u*(i%3),1.22);
          air.rotation.z=(i%3)*.33;
        });
      }
    }
    if(n===2||n===11){
      prohibition(n===11);
      for(let i=0;i<2;i++){
        const ticket=group();
        box(ticket,ivory,0,0,0,.66,.92,.05);
        box(ticket,red,0,.3,.04,.53,.13,.04);
        for(let l=0;l<4;l++)box(ticket,teal,0,.1-l*.12,.04,.45,.033,.03);
        update(t=>{
          const f=ease(t,.19+i*.25,.45+i*.25);
          ticket.position.set(1.7-(2.22-i*.72)*f,5-3.54*f,.88+i*.04);
          ticket.rotation.z=(1-f)*7+(i?-.24:.12);
        });
      }
      if(n===11){
        const light=group(attached,.93,1.61,0);
        cylinder(light,teal,0,0,0,.27,.11,.27);
        const lamp=oval(light,'#137bff',0,.15,0,.23,.27,.23);
        update(t=>{light.visible=t>.19;lamp.scale.y=.29+.13*Math.sin(t*79);});
        sparks(.26,1.88);
      }
    }
    if(n===3||n===5)smoke();
    if(n===3||n===6||n===10&&!m.effect)money();
    if(n===4){
      const jets=[];
      for(let i=0;i<7;i++)jets.push(oval(attached,i%2?gold:red,-2,.54,0,1,.14,.12));
      update(t=>{
        const f=ease(t,.26,.88);
        car.rotation.z+=.26*Math.sin(f*Math.PI);
        car.position.y+=.22*Math.sin(f*Math.PI);
        jets.forEach((jet,i)=>{
          jet.visible=t>.2;
          jet.position.set(-2.2-.5*Math.sin(t*76+i),.22+i*.099,.32);
          jet.scale.x=.72+.47*Math.sin(i+t*72);
        });
        wheels.forEach((w,i)=>w.rotation.z=saved[i].rotation.z-f*10*tau);
      });
    }
    if(n===5){
      const wrench=group(scene,1.89,1.6,.96);
      box(wrench,'#ccd5da',0,0,0,.22,1.57,.14);
      spin(wrench,'#94a9b5',0,-.72,0,.24,.15);
      for(const side of [-1,1])box(wrench,'#e3eaed',side*.17,.8,0,.19,.63,.18).rotation.z=-side*.47;
      update(t=>{wrench.visible=t>.27;wrench.rotation.z=.75+.63*Math.sin(t*33);wrench.position.y=1.42+.32*Math.cos(t*33);});
      sparks(1.53,1.27);
    }
    if(n===6){
      const post=group(scene,-2.95,0,-1.34);
      cylinder(post,'#72432a',0,1.36,0,.082,2.72,.082);
      for(let i=0;i<3;i++){
        const arrow=group(post,0,1.35+.53*i,0);
        box(arrow,[gold,red,ivory][i],0,0,0,1.6,.38,.14);
        box(arrow,[gold,red,ivory][i],.79,0,0,.38,.38,.15).rotation.z=.78;
        update(t=>arrow.rotation.y=i*3.1+ease(t,.18,.91)*tau*(i+1));
      }
      update(t=>{pilot.rotation.y=1.24*Math.sin(t*27);});
    }
    if(n===7){
      // The board already has a pump here. Leave the steering wheel in the cockpit.
      const legs=[];
      for(const side of [-1,1]){
        const leg=group(mount(pilot),0,.06,side*.16);
        box(leg,paint,0,-.27,0,.2,.6,.21);oval(leg,teal,.08,-.55,0,.2,.1,.13);legs.push(leg);
      }
      update(t=>{
        const jump=ease(t,.10,.34)*(1-ease(t,.75,.96));
        const push=ease(t,.34,.75);
        const hop=Math.sin(Math.PI*jump);
        const stride=Math.sin(t*68);
        pilot.position.set(-.65-1.73*jump,1.22-.45*jump+1.34*hop+.055*stride*jump,.22*jump+.56*hop);
        pilot.rotation.z=-jump*.48;pilot.rotation.y=-.12;
        legs.forEach((leg,i)=>{leg.scale.y=ease(jump,.1,.6);leg.rotation.z=.5+(i?1:-1)*stride*.69;});
        wheels.forEach((w,i)=>w.rotation.z=saved[i].rotation.z-2.7*push);
      });
    }
    if(n===8||n===9){
      const deer=n===9,goat=n===8&&m.effect<0,cow=n===8&&!m.effect;
      const model=createCritter(deer?'deer':goat?'goat':cow?'cow':'marmot');
      const critter=group();
      critter.add(model.root);
      model.paws.forEach((paw,i)=>update(t=>paw.rotation.z=(i?1:-1)*(1.28+.86*Math.sin(t*45))));
      if(goat){
        box(critter,ivory,-.45,.76,.53,.57,.53,.05);
        box(critter,teal,-.45,.76,.57,.084,.33,.04);
      }
      const friend=cow?critter.clone():null;
      if(friend)scene.add(friend);
      update(t=>{
        const u=ease(t,.11,.42);
        critter.position.set(4.9-u*2.72-(goat?ease(t,.66,.99)*-3:0),Math.abs(Math.sin(t*24))*.21,1);
        critter.rotation.z=.1*Math.sin(t*23);
        if(deer){
          const leap=ease(t,.36,.91);
          critter.position.x-=leap*6.4;critter.position.z=1.68;
          critter.position.y+=2.02*Math.sin(leap*Math.PI);
        }
        if(friend)friend.position.set(-critter.position.x-.72,critter.position.y,-.35);
        pilot.rotation.y=-.79;
      });
    }
    if(n===10){
      prohibition(true);
      if(m.effect)update(t=>pilot.rotation.y=-2.51*ease(t,.27,.54)*(1-ease(t,.82,1)));
    }
    if(n===12){
      const plug=group();
      for(const [color,y,r,h] of [[teal,-.42,.19,.53],[ivory,.23,.21,.97],['#99afbe',-.14,.39,.21],[teal,.85,.13,.26]]){
        cylinder(plug,color,0,y,0,r,h,r);
      }
      for(let i=0;i<5;i++)cylinder(plug,ivory,0,.16+i*.106,0,.26,.06,.26);
      update(t=>{
        const u=ease(t,.17,.52);
        plug.visible=u>0;plug.position.set(.37+1.73*u,1.16+u*.36+Math.sin(u*Math.PI)*1.8,.53);
        plug.rotation.z=u*7.12+.17*Math.sin(t*40);
      });
      sparks(.46,1.45);
    }
  }
  setup();
  // Keep the wheel in the cockpit, even when the driver leaps out or throws
  // both hands in the air. All poses are sampled from shared event time.
  const steering=pilot.userData.steering;
  const socket=mount(car);
  socket.position.copy(home);
  socket.add(steering);
  const {head,arms,brows,mouth,teeth}=car.userData.expression;
  const n=m.event;
  const celebrate=n===4||n===8&&m.effect>=0;
  const furious=[2,5,11].includes(n)||n===8&&m.effect<0;
  const stunned=[3,6,9,10].includes(n);
  const mood=mount(head);
  const accents=[];
  if(celebrate){
    for(let i=0;i<14;i++){
      const piece=box(mood,[gold,red,'#44e9dc',ivory][i%4],0,0,0,.085,.17,.04);
      accents.push(piece);
    }
  }else if(furious){
    for(let i=0;i<4;i++){
      const corner=group(mood);
      box(corner,red,0,.067,0,.056,.17,.06);
      box(corner,red,0,0,.067,.056,.06,.17);
      corner.rotation.x=i*Math.PI/2;
      accents.push(corner);
    }
  }else{
    for(let i=0;i<3;i++)accents.push(oval(mood,'#59d9ff',0,0,0,.048,.12,.061));
  }
  function react(t){
    const surprise=ease(t,.12,.2)*(1-ease(t,.23,.33));
    const hold=ease(t,.21,.35)*(1-ease(t,.8,.96));
    const punch=Math.sin(t*tau*5),bounce=Math.abs(punch),wave=Math.sin(t*tau*3);
    const push=n===7;
    // A glance to the audience, followed by a double take or a slow slump.
    if(!push){
      pilot.position.y=home.y+.19*surprise+hold*(celebrate ? .13+.28*bounce:furious ? .11*bounce:stunned ? .055*wave:-.095);
      pilot.rotation.y=T.MathUtils.lerp(pilot.rotation.y,-.89+.15*wave,hold*.68);
    }
    head.rotation.y=hold*(push?-.69:n===6?1.06*wave:stunned ? .48*wave:furious ? .24*Math.sin(t*60):-.28);
    head.rotation.z=.36*surprise+hold*(celebrate ? .26+.18*punch:push?-.19+.13*wave:furious?-.13+.17*punch:stunned ? .17*wave:-.48+.08*wave);
    head.scale.setScalar(1+.22*surprise+.13*hold);
    mouth.scale.set(.026+.017*hold,.02+.09*surprise+hold*(celebrate ? .073:stunned ? .059:.023),.093+hold*(celebrate ? .057:stunned?-.033:.013));
    teeth.visible=celebrate&&hold>.4;
    arms.forEach((arm,i)=>{
      const side=i?1:-1;
      const brow=brows[i];
      brow.visible=hold>.1||surprise>.1;
      brow.position.y=.52+.084*surprise+.035*hold;
      brow.rotation.x=side*hold*(furious?-.62:celebrate?-.16:.56);
      const pump=i?bounce:Math.abs(Math.cos(t*tau*5));
      let lift=0,spread=0;
      if(celebrate){lift=.73+.38*pump;spread=1.36;}
      else if(furious){lift=i ? .87+.31*punch:.12;spread=i?1.44:.2;}
      else if(push){lift=.49;spread=.04;}
      else if(stunned){lift=.49+.31*wave;spread=1.48;}
      else{lift=i?1.27+.11*wave:-.18;spread=i ? .45:1.04;}
      arm.rotation.order='YXZ';
      arm.rotation.y=-side*(spread*hold+.42*surprise);
      arm.rotation.z=lift*hold+.39*surprise;
      arm.scale.x=1+hold*(push ? .18:.57);
    });
    mood.visible=hold>0;
    mood.scale.setScalar(Math.max(.001,hold));
    accents.forEach((piece,i)=>{
      if(celebrate){
        const u=(t*2.8+i/14)%1,a=i*2.4;
        piece.position.set(-.35+.24*Math.cos(a),.34+1.23*Math.sin(u*Math.PI)-u*.64,Math.sin(a)*(.41+u*.88));
        piece.rotation.set(a+t*16,t*23,a+t*10);
      }else if(furious){
        const sign=i*Math.PI/2+Math.PI*.25;
        piece.position.set(.28,.84-.13*Math.cos(sign)+.058*punch,.52-.13*Math.sin(sign));
        piece.scale.setScalar(1.13+.2*punch);
      }else{
        const u=(t*3+i/3)%1;
        piece.position.set(.2,.6-u*.53,.36+u*.49);
        piece.rotation.x=-.8;
        piece.scale.set(.055,.13,.06).multiplyScalar(Math.sin(Math.PI*u));
      }
    });
  }
  return {
    draw(t){
      const blend=ease(t,0,.12)*(1-ease(t,.9,1));
      const yaw=pilot.rotation.y;
      scene.scale.setScalar(Math.max(.001,blend));
      attached.scale.setScalar(Math.max(.001,blend));
      updates.forEach(fn=>fn(t));
      pilot.rotation.y=T.MathUtils.lerp(yaw,pilot.rotation.y,blend);
      pilot.rotation.z*=blend;
      react(t);
    },
    close(){
      if(steering.parent!==pilot)pilot.add(steering);
      react(0);
      pilot.position.copy(home);
      pilot.rotation.z=0;
      wheels.forEach((wheel,i)=>{
        wheel.position.copy(saved[i].position);
        wheel.scale.copy(saved[i].scale);
        wheel.rotation.copy(saved[i].rotation);
      });
      for(const material of disposables)material.dispose();
      for(const child of mounts)child.parent.remove(child);
    }
  };
}

// Generate the same short sound effects at 24 kHz for all players.
export function sceneAudio(m){
  const rate=24000,out=new Float32Array(rate*sceneTime/1000);
  function cue(at,hz,end,seconds,volume,noise=0,wobble=0){
    let phase=0;
    for(let i=0;i<seconds*rate;i++){
      const index=Math.round(at*sceneTime/5200*rate)+i;
      if(index>=out.length)break;
      const t=i/rate,u=t/seconds;
      phase+=tau/rate*(hz+(end-hz)*u+wobble*Math.sin(t*46));
      const body=.78*Math.sin(phase)+.22*Math.sin(phase*2);
      const value=body*(1-noise)+noise*(Math.random()*2-1);
      out[index]+=value*volume*Math.min(1,t*120)*(1-u)**1.4;
    }
  }
  const n=m.event;
  cue(.08,90,170,.82,.055,.15,9);
  cue(.69,750,250,.44,.058,.18);
  if(n===1){
    cue(1.13,180,52,.28,.18,.36);
    cue(1.18,1270,85,2.4,.09,.9);
    cue(1.22,660,76,2.18,.067,0,29);
  }
  if(n===2||n===11){
    for(const t of [2.26,3.54]){
      cue(t,230,41,.19,.15,.46);
      cue(t+.05,1300,600,.34,.06);
    }
    if(n===11)for(let i=0;i<6;i++)cue(1+i*.36,i%2?480:624,i%2?480:624,.39,.06);
  }
  if([3,5,12].includes(n)){
    for(let i=0;i<8;i++){
      cue(1+i*.22,130-i*7,33,.23,.144,.29,18);
      cue(1.04+i*.22,270,120,.095,.08,.54);
    }
    if(n===5)for(let i=0;i<4;i++)cue(1.85+i*.49,985,970,.28,.118);
    if(n===12)for(let i=0;i<6;i++)cue(2.04+i*.31,1330,260,.18,.094,.36,315);
  }
  if(n===3||n===6||n===10&&!m.effect){
    for(let i=0;i<5;i++){
      cue(2.52+i*.54,1220,1250,.16,.08);
      cue(2.57+i*.54,1680,1668,.22,.067);
    }
  }
  if(n===4||n===7){
    const t=n===4?1.32:3.85;
    if(n===7)for(let i=0;i<4;i++)cue(2.45+i*.45,183,83,.28,.087,.17);
    [392,494,587,784].forEach((hz,i)=>cue(t+i*.145,hz,hz,.44,.091));
    cue(t+.55,78,345,n===4?2.45:.72,.13,.11,8);
  }
  if(n===6)cue(.98,355,779,1.52,.092,0,168);
  if(n===8){
    if(m.effect>0)for(let i=0;i<4;i++)cue(1.1+i*.42,634,1320,.39,.093);
    else cue(1.6,m.effect?297:137,89,2,.13,.03,m.effect?48:5);
    if(!m.effect)cue(3.83,770,78,.17,.148,.87);
  }
  if(n===9){cue(1.32,242,104,.5,.122);cue(1.86,390,1160,.84,.098);cue(3.91,187,49,.31,.138,.26);}
  if(n===10)for(let i=0;i<4;i++)cue(1.18+i*.67,724,724,.33,.079);
  if(n===1)for(const t of [3.45,4.46])cue(t,153,58,.21,.134,.21);
  if(n===2||n===11)cue(3.69,133,40,.22,.155,.39);
  if(n===3||n===5||n===12)for(let j=0;j<6;j++)cue(3.56+j*.13,1210+j*119,892,.13,.042);
  if(n===6||n===9)for(let j=0;j<5;j++)cue(3.22+j*.17,680+j*72,850+j*72,.17,.047);
  // Small punch lines timed to the late beats of the driver's reaction.
  if(n===1){ // squeaky final turn of the wheel nut
    for(const at of [4.23,4.43])cue(at,420,1040,.19,.055,.11,88);
  }
  if(n===2||n===11){ // spring-loaded ticket stamp
    cue(3.76,195,450,.31,.071,.02,91);
    cue(4.04,420,146,.37,.049,.015,56);
  }
  if(n===3||n===5){
    cue(3.07,182,61,.19,.114,.47);
    cue(3.31,108,31,.38,.091,.73);
  }
  if(n===7){ // fuel glug and a bell from the pump
    for(let i=0;i<4;i++)cue(3.06+i*.14,240+i*48,580+i*53,.14,.065);
    for(const hz of [970,1460,1940])cue(4.12,hz,hz,.55,.033);
  }
  if(n===8&&!m.effect){cue(3.86,246,74,.11,.14,.7);cue(4.06,1450,1640,.13,.042);}
  if(n===12)cue(4.17,1810,139,.37,.062,.27,168);
  if(m.quip){
    // A three-note comic brass reply from the pit wall.
    [330,294,220].forEach((hz,i)=>{
      cue(3.41+i*.19,hz,hz*(i===2?.66:.9),i===2?.62:.23,.063,.035,9);
      cue(3.41+i*.19,hz*2,hz*1.42,.19,.021);
    });
  }
  return out;
}
