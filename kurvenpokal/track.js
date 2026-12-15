import {specials,surpriseField} from './race.mjs';
export const colors=['#fa674e','#57d8bd','#ffca62','#729bff','#e498ef','#edf2e8'];
export const moveDuration = last => Math.min(2300, 450 + Math.abs(last.landed - last.from) * 130);
const waypoints=[[-10,9],[-8,4],[-11,0],[-10,-6],[-5,-10],[2,-10],[8,-8],[10,-4],[7,0],[1,-1],[-3,0],[-4,4],[0,7],[6,7],[10,10]];
const height=(x,z)=>Math.sin(x*.33)*.38+Math.sin(z*.39)*.43+Math.cos((x+z)*.27)*.34;
const curve=[];
for(let i=0;i<waypoints.length-1;i++){
  const a=waypoints[Math.max(0,i-1)], b=waypoints[i], c=waypoints[i+1], d=waypoints[Math.min(i+2,waypoints.length-1)];
  for(let n=0;n<40;n++){
    const t=n/40;
    curve.push(b.map((v,k)=>(2*v+(-a[k]+c[k])*t+(2*a[k]-5*v+4*c[k]-d[k])*t*t+(-a[k]+3*v-3*c[k]+d[k])*t*t*t)/2));
  }
}
curve.push(waypoints.at(-1));
const lengths=[0];
for(let i=1;i<curve.length;i++) lengths.push(lengths.at(-1)+Math.hypot(curve[i][0]-curve[i-1][0],curve[i][1]-curve[i-1][1]));
function point(step){
  const distance=lengths.at(-1)*Math.max(0,Math.min(48,step))/48;
  let low=1,high=lengths.length-1;
  while(low<high){const mid=(low+high)>>1;if(lengths[mid]<distance)low=mid+1;else high=mid;}
  const a=curve[low-1], b=curve[low], t=(distance-lengths[low-1])/(lengths[low]-lengths[low-1]);
  return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,Math.atan2(b[1]-a[1],b[0]-a[0])];
}
let seed=39457;
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const trees=[];
for(let i=0;i<430;i++){
  const x=random()*29-14.5,z=random()*26-13;
  if(curve.some(([a,b])=>Math.hypot(a-x,b-z)<1.24))continue;
  if(Math.hypot((x-1)*.86,z-3)<3)continue;
  trees.push([x,z,.44+random()*.86,random()>.55]);
}
const terrain=[];
for(let z=-13;z<13;z++)for(let x=-15;x<15;x++){
  terrain.push([x,z,random()]);
}
export function attachTrack(canvas){
  const ctx=canvas.getContext('2d');
  const backdrop=document.createElement('canvas'), bg=backdrop.getContext('2d');
  const foreground=document.createElement('canvas'), fg=foreground.getContext('2d');
  let flat=false, players=[], moving=null, animation=0, width,heightPx,scale, centerX,centerY,slope;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const project=([x,y,z])=>[centerX+scale*(x+z*.10),centerY+scale*(z*slope-y*(flat?.30:.89))];
  function polygon(g,verts,paint,edge){
    g.beginPath();
    verts.forEach((v,i)=>{const [x,y]=project(v);if(i)g.lineTo(x,y);else g.moveTo(x,y);});
    g.closePath();g.fillStyle=paint;g.fill();
    if(edge){g.strokeStyle=edge;g.lineWidth=.85;g.stroke();}
  }
  function text(g,message,x,y,z,size,color){
    const [u,v]=project([x,y,z]);g.font='800 '+Math.max(7,scale*size)+'px system-ui';g.fillStyle=color;
    g.textAlign='center';g.textBaseline='middle';g.fillText(message,u,v);
  }
  function floor(x,z,dy=0){return [x,height(x,z)+dy,z];}
  function box(g,x,y,z,w,h,d,angle,palette){
    const c=Math.cos(angle),s=Math.sin(angle);
    const v=(u,k,t)=>[x+c*u-s*t,y+k,z+s*u+c*t];
    const a=v(-w/2,0,-d/2), b=v(w/2,0,-d/2), c0=v(w/2,0,d/2), d0=v(-w/2,0,d/2);
    const A=v(-w/2,h,-d/2), B=v(w/2,h,-d/2), C=v(w/2,h,d/2), D=v(-w/2,h,d/2);
    polygon(g,[a,b,B,A],palette[1]);polygon(g,[d0,c0,C,D],palette[1]);
    polygon(g,[a,d0,D,A],palette[2]);polygon(g,[b,c0,C,B],palette[2]);polygon(g,[A,B,C,D],palette[0]);
  }
  function tree(g,x,z,size,light){
    const y=height(x,z), leaves=light ? ['#5b8754','#3a6948','#294f3b'] : ['#386d56','#2b5848','#224738'];
    box(g,x,y,z,.11,.4*size,.11,0,['#937352','#624831','#75523a']);
    for(let i=0;i<3;i++){
      const radius=size*(.35-i*.085), base=y+size*(.24+i*.30);
      const top=[x,base+size*.7,z], a=[x-radius,base,z], b=[x+radius,base,z], c=[x,base-.12,z+radius*.7];
      polygon(g,[a,b,top],leaves[0]);polygon(g,[a,c,top],leaves[1]);polygon(g,[c,b,top],leaves[2]);
    }
  }
  function ribbon(g,step,wide,dy,paint,edge){
    const offset=(n,side)=>{const [x,z,a]=point(n);return floor(x-Math.sin(a)*wide*side,z+Math.cos(a)*wide*side,dy);};
    polygon(g,[offset(step-.5,-1),offset(step+.5,-1),offset(step+.5,1),offset(step-.5,1)],paint,edge);
  }
  function rebuild(){
    const rect=canvas.getBoundingClientRect();
    width=rect.width;heightPx=rect.height;
    if(!width||!heightPx)return;
    const dpr=Math.min(devicePixelRatio,2);
    for(const layer of [canvas,backdrop,foreground]){layer.width=width*dpr;layer.height=heightPx*dpr;}
    for(const g of [ctx,bg,fg])g.setTransform(dpr,0,0,dpr,0,0);
    slope=flat?.95:.64;
    scale=Math.min(width/33,(heightPx-86)/(26*slope+2));
    centerX=width*.51;centerY=heightPx*.54;
    const sky=bg.createLinearGradient(0,0,0,heightPx);
    sky.addColorStop(0,'#1a332c');sky.addColorStop(.46,'#3f5b40');sky.addColorStop(1,'#172a21');
    bg.fillStyle=sky;bg.fillRect(0,0,width,heightPx);
    polygon(bg,[floor(-15,13),floor(15,13),[15,-1.7,13],[-15,-1.7,13]],'#26392e');
    polygon(bg,[floor(15,-13),floor(15,13),[15,-1.7,13],[15,-1.7,-13]],'#1c3028');
    for(const [x,z,r] of terrain){
      const shade=Math.round(25+r*11+height(x,z)*3);
      polygon(bg,[floor(x,z),floor(x+1.02,z),floor(x+1.02,z+1.02),floor(x,z+1.02)],'rgb('+(shade+12)+' '+(shade+34)+' '+(shade+14)+')');
    }
    const lake=(dy,paint,rx,rz)=>polygon(bg,Array.from({length:32},(_,i)=>{
      const a=i/32*Math.PI*2;return [1+Math.cos(a)*rx,dy,3.55+Math.sin(a)*rz];
    }),paint);
    lake(.84,'#779487',2.93,2.38);lake(.88,'#387e84',2.74,2.23);
    for(let i=0;i<9;i++){
      const x=-1.05+i*.46,z=3.35+Math.sin(i*2)*.9;
      polygon(bg,[[x,.9,z],[x+.54,.9,z],[x+.69,.9,z+.05],[x+.17,.9,z+.07]],i%2?'#75abb0':'#54979e');
    }
    const [lx,lz]=[1.2,3.3];
    polygon(bg,[[lx,.93,lz],[lx+.7,.93,lz],[lx+.51,.93,lz+.2],[lx+.12,.93,lz+.2]],'#a24c33');
    polygon(bg,[[lx+.32,.94,lz],[lx+.34,1.66,lz],[lx+.65,.98,lz]],'#ffdfab');
    for(let step=0;step<=48;step++)ribbon(bg,step,1.03,.095,'#24362d','#24362d');
    for(let step=0;step<=48;step++){
      const effect=specials[step];
      const surprise=step===surpriseField;
      ribbon(bg,step,.86,.13,step===0||step===48?'#3a4740':surprise?'#c5a5df':effect>0?'#64b48d':effect<0?'#cf885c':step%2?'#dab789':'#ecd0a4','#674f39');
      const [x,z]=point(step);
      text(bg,step===0?'START':step===48?'ZIEL':surprise?'8?':effect?(effect>0?'+':'')+effect:step,x,height(x,z)+.16,z,.40,step===0||step===48?'#fff5d8':'#3b362a');
    }
    const scenery = trees.map(args=>({z:args[1],draw:g=>tree(g,...args)}));
    for(const [x,z] of [[-5,-4],[8,3],[-5,8]]){
      scenery.push({z,draw:g=>{
        const y=height(x,z);
        box(g,x,y,z,1.25,.78,.85,0,['#e8c99a','#d2aa78','#9b754f']);
        polygon(g,[[x-.77,y+.75,z+.54],[x+.77,y+.75,z+.54],[x+.61,y+1.21,z],[x-.61,y+1.21,z]],'#ae573b');
        polygon(g,[[x-.77,y+.75,z-.54],[x+.77,y+.75,z-.54],[x+.61,y+1.21,z],[x-.61,y+1.21,z]],'#d7774c');
        box(g,x,y+.07,z+.434,.23,.47,.03,0,['#774830','#563d2c','#563d2c']);
      }});
    }
    scenery.sort((a,b)=>a.z-b.z);
    for(const item of scenery)item.draw(item.z>9.6?fg:bg);
    draw(performance.now());
  }
  function car(seat,step,lane){
    const [x,z,angle]=point(step), offset=(lane-2.5)*.24;
    const u=x-Math.sin(angle)*offset, v=z+Math.cos(angle)*offset, y=height(u,v)+.15;
    const local=(a,b)=>[u+Math.cos(angle)*a-Math.sin(angle)*b,v+Math.sin(angle)*a+Math.cos(angle)*b];
    const color=colors[seat];
    for(const a of [-.26,.24])for(const b of [-.23,.23]){
      const [wx,wz]=local(a,b);box(ctx,wx,y,wz,.19,.16,.11,angle,['#333d3e','#1c2526','#263432']);
    }
    box(ctx,u,y+.08,v,.79,.19,.42,angle,[color,'#48403b',color]);
    const [cx,cz]=local(-.08,0);box(ctx,cx,y+.27,cz,.30,.15,.32,angle,['#c8d8d1','#395b5e','#294749']);
    const [hx,hz]=local(.37,0);box(ctx,hx,y+.16,hz,.075,.08,.28,angle,['#fff0c1','#ffe0a0','#fff0c1']);
  }
  function draw(now){
    if(!width||!heightPx)return;
    ctx.drawImage(backdrop,0,0,width,heightPx);
    const t=moving?Math.min(1,(now-moving.begin)/moving.duration):1;
    const cars=(players.length?players:[{seat:0,position:0},{seat:1,position:0},{seat:2,position:0}]).map(p=>{
      let step=p.position;
      if(moving&&p.seat===moving.seat&&t<1){
        const {from,landed,to}=moving;
        const split=landed===to?1:.8;
        step=t<split?from+(landed-from)*t/split:landed+(to-landed)*(t-split)/(1-split);
      }
      return {seat:p.seat,step,z:point(step)[1]};
    });
    const overlap=new Map();
    for(const p of cars){
      const key=Math.round(p.step);
      const group=overlap.get(key)||[];
      group.push(p);overlap.set(key,group);
    }
    for(const group of overlap.values())group.sort((a,b)=>a.seat-b.seat).forEach((p,i)=>{p.lane=i+(6-group.length)/2;});
    for(const p of cars.sort((a,b)=>a.z-b.z))car(p.seat,p.step,p.lane);
    ctx.drawImage(foreground,0,0,width,heightPx);
    if(t===1)moving=null;
  }
  function animate(now){
    draw(now);
    animation=moving?requestAnimationFrame(animate):0;
  }
  new ResizeObserver(rebuild).observe(canvas);
  return {
    reset(){players=[];moving=null;draw(performance.now());},
    toggle(){flat=!flat;rebuild();return flat;},
    update(next,last){
      players=next;
      if(last&&!reduced.matches){
        moving={...last,begin:performance.now(),duration:moveDuration(last)};
        if(!animation)animation=requestAnimationFrame(animate);
      }else if(!moving)draw(performance.now());
    }
  };
}
