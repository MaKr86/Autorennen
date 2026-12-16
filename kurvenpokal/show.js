// Short, self-contained dioramas. The main board and its cars stay untouched.
const T=window.THREE;
const teal='#102e34',ivory='#fff4d8',gold='#ffd04c',red='#e4402d';
const ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);
const tau=2*Math.PI;
function script(m){
  const money='5 Spielmarken in die Kasse';
  const distance=(m.to*50).toLocaleString('de-DE')+' m';
  switch(m.event){
    case 1:return ['Pfffft!','Die Luft ist raus!','1× aussetzen für den Radwechsel'];
    case 2:return ['ZACK!','Parkplatz mit Vollpension','Parkverbot · 2× aussetzen'];
    case 3:return ['HUST!','Der Vergaser hat Schluckauf',money];
    case 4:return ['WUSCH!','Wer hat die Rakete bestellt?','Spurtprämie · Vor auf 3.000 m'];
    case 5:return ['KLONK!','Der Motor macht Feierabend',m.garage?'Werkstatt · Warten, bis dich jemand einholt':'Werkstatt · Als Schlusslicht 1× aussetzen'];
    case 6:return ['HÄ?!','Wo bitte geht’s nach vorne?','1× aussetzen und 5 Marken zahlen'];
    case 7:return ['UFF!','Einmal Muskelkraft, bitte!',m.effect?'Vollgetankt · Aufschließen auf '+distance:'Vollgetankt · Noch einmal würfeln'];
    case 8:return m.effect>0?['HOPP!','Das Murmeltier gibt Gas!','Freie Fahrt · 2 Felder vor']:
      m.effect<0?['MÄÄH!','Die Ziege klaut die Startnummer!','Der Ziege nach · 1 Feld zurück']:
      ['MUUH!','Bitte alle lächeln!','Gruppenfoto mit Kühen · Hier stehen bleiben'];
    case 9:return ['HOPPLA!','Das Reh hat Vorfahrt!','Wildwechsel · Zurück zu Nr. 8'];
    case 10:return ['PIEEP!','Rückwärtsgang mit Aussicht',m.effect?'Brückenstopp · Zurück auf '+distance:'Halteverbot · '+money];
    case 11:return ['TATÜ!','Blaulicht statt Grün','Halteverbot · 2× aussetzen'];
    case 12:return ['BRZZT!','Die Zündkerze funkt SOS!','Auf alle warten und zuletzt ins Ziel'];
  }
}
function captions(canvas,m,name,time,still){
  const g=canvas.getContext('2d'),w=canvas.width,h=canvas.height;
  const u=Math.min(w/960,h/540),portrait=w<h;
  const [noise,title,rule]=script(m);
  g.clearRect(0,0,w,h);
  g.save();g.translate(w/2,h/2);g.scale(u,u);
  function card(x,y,width,height,r,color){
    g.fillStyle=color;g.beginPath();g.roundRect(x-width/2,y-height/2,width,height,r);g.fill();
  }
  function text(line,x,y,size,color,limit,italic=false){
    g.textAlign='center';g.textBaseline='middle';
    g.font=(italic?'italic ':'')+'900 '+size+'px system-ui, sans-serif';
    g.fillStyle=color;g.fillText(line,x,y,limit);
  }
  const top=portrait?-365:-218,bottom=portrait?372:205;
  const maxWidth=portrait?875:774;
  card(0,top,portrait?700:466,portrait?80:47,45,teal);
  text('NR. '+m.event+'   /   '+name+'   /   '+(m.landed*50).toLocaleString('de-DE')+' m',0,top,portrait?39:23,ivory,portrait?630:412);
  const t=still ? .62 : time;
  const pop=ease(t,.18,.25)*(1-ease(t,.74,.83));
  if(pop){
    g.save();g.translate([2,3,5,8,9,10,11,12].includes(m.event)?-295:295,portrait?-217:-134);g.rotate(-.16+.04*Math.sin(t*23));
    g.scale(pop,pop);
    g.beginPath();
    for(let i=0;i<30;i++){
      const a=i/30*tau,r=i%2?.74:1;
      g.lineTo(Math.cos(a)*r*159,Math.sin(a)*r*75);
    }
    g.closePath();g.fillStyle=gold;g.fill();g.strokeStyle=teal;g.lineWidth=5;g.stroke();
    text(noise,0,2,38,teal,193,true);g.restore();
  }
  const slide=1-ease(t,.08,.23);
  g.translate(0,bottom+slide*(portrait?670:180));
  const size=portrait?225:113;
  card(0,6,maxWidth,size,24,'#061b22aa');
  card(0,0,maxWidth,size,24,teal);
  text(title,0,portrait?-46:-23,portrait?57:37,ivory,maxWidth-56,true);
  text(rule,0,portrait?38:24,portrait?47:28,gold,maxWidth-48);
  const bar=maxWidth-70;
  card(0,size/2-13,bar,5,3,'#436166');
  if(time>0)card((time-1)*bar/2,size/2-13,time*bar,5,3,gold);
  g.restore();
}
export function createShow(renderer,{roadster,colors,part,sphere,cube,tube}){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.1,90);
  const overlay=document.createElement('canvas');
  overlay.id='cinema';
  document.body.append(overlay);
  document.body.classList.add('showtime');
  const group=(parent=scene,x=0,y=0,z=0)=>{
    const o=new T.Group();parent.add(o);o.position.set(x,y,z);return o;
  };
  const oval=(o,c,...args)=>part(o,sphere,c,...args);
  const box=(o,c,...args)=>part(o,cube,c,...args);
  const cylinder=(o,c,...args)=>part(o,tube,c,...args);
  const spin=(o,c,x,y,z,r,d)=>{const a=cylinder(o,c,x,y,z,r,d,r);a.rotation.x=Math.PI/2;return a;};
  const sky=new T.Color('#88d8ff').convertSRGBToLinear();
  scene.background=sky;scene.fog=new T.Fog(sky,14,30);
  const light=new T.DirectionalLight(0xffedd4,1.08);light.position.set(6,10,5);
  scene.add(light,new T.HemisphereLight(0xfffaff,0xd4e1ee,1.06));
  const updates=[],owned=[];
  const update=fn=>updates.push(fn);
  const pine=new T.ConeGeometry(1,1,10);owned.push(pine);
  let car;
  function set(m){
    const n=m.event,paint=colors[m.seat];

    car=roadster(paint,m.seat);scene.add(car);
    car.scale.setScalar(1);
    const {wheels,pilot}=car.userData;
    // The camera is on the passenger side, with the nose in three-quarter view.
    box(scene,'#6fb449',0,-.45,0,90,.8,45);
    box(scene,'#536071',0,-.07,0,90,.14,6);
    for(let i=-16;i<17;i++){
      box(scene,i%2?ivory:red,i*1.5,.03,-2.9,1.5,.12,.32);
      box(scene,ivory,i*2,.007,2.1,1.12,.014,.078);
    }
    for(let i=-10;i<=10;i++){
      const x=i*2.35,h=2.2+1.6*Math.cos(i*13.8)**2;
      oval(scene,i%2?'#509b70':'#79b66b',x,-.1,-11,5,h*1.3,4);
      box(scene,'#724133',x,1,-6,.23,2,.23);
      for(let j=0;j<3;j++)part(scene,pine,['#165949','#207952','#50a751'][j],x,h*(.45+j*.24),-6,1.1-.19*j,h*.8,1.1-.19*j);
      for(let k=0;k<3;k++)oval(scene,ivory,x+k*.31,5+.6*Math.sin(i)+k*.13,-9,.82,.39,.5);
    }
    for(let i=0;i<30;i++){
      oval(scene,i%2?'#519340':'#91c447',i*.66-10,.22,-4,.59,.23+.24*Math.cos(i)**2,.56);
      oval(scene,i%3?ivory:gold,i*.66-10,.4,-3.55,.09,.09,.09);
    }
    update(t=>{
      const drive=ease(t,0,.24);
      car.position.set(-.6-(1-drive)*3,.016*Math.sin(t*69),0);
      car.rotation.z=.044*Math.sin(drive*Math.PI*2);
      wheels.forEach(w=>w.rotation.z=-drive*6.4);
      car.userData.animate(t*5,.45*Math.sin(t*23));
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
      for(let i=0;i<15;i++){
        const puff=oval(scene,['#474454','#797482','#d2cfc0'][i%3],0,0,0,1,1,1);
        update(t=>{
          const u=((t-.18)*2.12+i/15)%1;
          puff.visible=t>.18&&u<(t-.18)*2.12;
          puff.position.set(.49+.28*Math.sin(i*17)+.52*u,1.2+2.35*u,.27*Math.sin(i*5));
          puff.scale.setScalar(.04+.5*Math.abs(Math.sin(Math.PI*u))**.7);
        });
      }
      update(t=>{if(t>.19){car.rotation.z=.036*Math.sin(t*132);pilot.rotation.z=-.23+.14*Math.sin(t*44);}});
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
    if(n===1){
      const tire=wheels[3];
      const puddle=oval(car,'#17171c',1.18,.05,.95,.1,.085,.29);
      update(t=>{
        const f=ease(t,.22,.46);
        tire.rotation.z=0;tire.scale.set(1+.36*f,1-.64*f,1+.32*f);
        tire.position.y=.47-.103*f;puddle.scale.x=.8*f;puddle.position.y=.264*f;
        car.rotation.z=-.084*f;
        car.position.y=-.099*f;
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
        const light=group(car,.93,1.61,0);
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
      for(let i=0;i<7;i++)jets.push(oval(car,i%2?gold:red,-2,.54,0,1,.14,.12));
      update(t=>{
        const f=ease(t,.26,.88);
        car.position.x+=6*f*f;
        car.rotation.z=.26*Math.sin(f*Math.PI);
        car.position.y+=.36*Math.sin(f*Math.PI);
        jets.forEach((jet,i)=>{
          jet.visible=t>.2;
          jet.position.set(-2.2-.5*Math.sin(t*76+i),.22+i*.099,.32);
          jet.scale.x=.72+.47*Math.sin(i+t*72);
        });
        wheels.forEach(w=>w.rotation.z-=t*34);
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
      const pump=group(scene,2.76,0,-.97);
      box(pump,red,0,1,0,1,2,.71);box(pump,ivory,0,1.68,0,1.11,1,.82);
      box(pump,teal,0,1.69,.43,.85,.56,.05);
      const meter=box(pump,gold,0,1.68,.47,.12,.28,.05);
      spin(pump,red,0,2.47,0,.35,.14);spin(pump,ivory,0,2.47,.08,.24,.06);
      const legs=[];
      for(const side of [-1,1]){
        const leg=group(pilot,0,.06,side*.16);
        box(leg,paint,0,-.27,0,.2,.6,.21);oval(leg,teal,.08,-.55,0,.2,.1,.13);legs.push(leg);
      }
      update(t=>{
        const jump=ease(t,.2,.47),push=ease(t,.47,.95);
        car.position.x+=1.24*push;
        const stride=Math.sin(t*68);
        pilot.position.set(-.65-1.74*jump,1.22-.43*jump+1.45*Math.sin(jump*Math.PI)+.055*stride,.39*jump);
        pilot.rotation.z=-jump*.48;pilot.rotation.y=-.12;
        pilot.userData.steering.visible=t<.21;
        legs.forEach((leg,i)=>{leg.visible=t>.24;leg.rotation.z=.5+(i?1:-1)*stride*.69;});
        wheels.forEach(w=>w.rotation.z-=2.7*push);
        meter.scale.x=.09+.68*ease(t,.78,1);
      });
    }
    if(n===8||n===9){
      const deer=n===9,goat=n===8&&m.effect<0,cow=n===8&&!m.effect;
      const fur=deer?'#ba602d':cow||goat?ivory:'#975334';
      const critter=group();
      oval(critter,fur,0,.72,0,.64,.53,.43);
      oval(critter,fur,-.26,1.36,0,.55,.49,.5);
      oval(critter,cow?'#ffac98':'#f1bc7d',-.4,1.18,.37,.38,.23,.21);
      for(const s of [-1,1]){
        oval(critter,teal,-.41+s*.15,1.21,.56,.045,.036,.03);
        oval(critter,teal,-.28+s*.23,1.48,.438,.065,.09,.06);
        oval(critter,fur,-.27+s*.42,1.73,0,.136,.25,.1).rotation.z=-s*.65;
        if(deer||goat||cow){
          cylinder(critter,'#6b3924',-.26+s*.22,1.98,0,.053,deer?.74:.46,.057).rotation.z=-s*.35;
          if(deer)cylinder(critter,'#6b3924',-.26+s*.42,2.11,0,.046,.33,.045).rotation.z=-s*.96;
        }
        for(const z of [-.22,.22])oval(critter,fur,s*.32,.28,z,.12,.32,.115);
        if(cow)oval(critter,teal,.16,.85,s*.39,.27,.22,.059);
        if(!deer&&!cow&&!goat){
          const paw=oval(critter,fur,s*.56,1,0,.15,.38,.13);
          update(t=>paw.rotation.z=s*(1.28+.86*Math.sin(t*45)));
        }
      }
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
      for(let i=-6;i<=6;i++)box(scene,red,i*1.2,.56,-1.98,.11,1.12,.12);
      box(scene,ivory,0,1.14,-1.98,18,.15,.16);
      update(t=>{
        if(m.effect){
          const f=ease(t,.42,.99);
          car.position.x-=4.6*f;
          wheels.forEach(w=>w.rotation.z+=f*10);
          pilot.rotation.y=-2.51*f;
        }
      });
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
  return {
    draw(m,name,time,still=false){
      if(!car)set(m);
      const {width:w,height:h}=renderer.domElement;
      if(overlay.width!==w||overlay.height!==h){overlay.width=w;overlay.height=h;}
      const t=still ? .54 : time;
      updates.forEach(fn=>fn(t));
      const size=Math.max(1,1.77*h/w);
      camera.aspect=w/h;
      camera.fov=2*Math.atan(Math.tan(.276)*size)*180/Math.PI;
      camera.updateProjectionMatrix();
      const push=1.135-.094*ease(t,.14,.41)+.05*ease(t,.67,.95);
      camera.position.set((4.36-1.72*t)*push,3.39-.54*t,9.21*push);
      camera.lookAt(0,.88,0);
      renderer.render(scene,camera);
      captions(overlay,m,name,time,still);
    },
    close(){
      overlay.remove();document.body.classList.remove('showtime');
      owned.forEach(x=>x.dispose());
      car?.traverse(o=>{
        if(o.geometry?.type==='TorusGeometry'||o.geometry?.type==='CircleGeometry')o.geometry.dispose();
        if(o.material?.map){o.material.map.dispose();o.material.dispose();}
        if(o.material?.transparent)o.material.dispose();
      });
    }
  };
}

// Generate the same short sound effects at 24 kHz for all players.
export function sceneAudio(m){
  const rate=24000,out=new Float32Array(rate*5.2);
  function cue(at,hz,end,seconds,volume,noise=0,wobble=0){
    let phase=0;
    for(let i=0;i<seconds*rate;i++){
      const index=Math.round(at*rate)+i;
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
  return out;
}
