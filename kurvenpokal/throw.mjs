// One throw plan drives both the rigid dice and the impact sounds. The server
// has already determined the faces. This generator only varies the performance.
function randomSource(seed){
  let x=seed|0;
  return ()=>{
    x=(Math.imul(x,1664525)+1013904223)|0;
    return (x>>>0)/4294967296;
  };
}
export function planThrow(dice,version,seat){
  const random=randomSource(dice.reduce((n,d)=>Math.imul(n,31)+d,version*7+seat));
  const shift=random()*.76-.38;
  const forward=2.92+random()*.43;
  const lead=random()<.5?1:-1;
  const stagger=random()<.5?1:-1;
  return dice.map((value,i)=>{
    const lane=i-(dice.length-1)/2;
    const across=lane*1.41+shift;
    const along=forward+(i%2?1:-1)*stagger*(.22+.24*random())+.21*(random()-.5);
    const start=.036*(lead>0?i:dice.length-1-i)+.018*random();
    const hits=[start+.305+.081*random()];
    let gap=.236+.076*random();
    for(let j=0;j<4;j++){
      hits.push(hits.at(-1)+gap);
      gap*=.55+.10*random();
    }
    return {start,hits,along,across,sideDrift:random()*.48-.24,
      yaw:random()*Math.PI,spin:(random()<.5?1:-1)*(1+random()*1.25),
      pitch:.92+.16*random(),seed:Math.floor(random()*4294967296)};
  });
}

// Render a short stereo impulse train. A die excites the same board modes on
// every bounce, but the sound of the plastic changes with the contacting edge.
export function throwAudio(plan,rate){
  const left=new Float32Array(Math.ceil(rate*1.36)),right=new Float32Array(left.length);
  for(const die of plan){
    const random=randomSource(die.seed);
    const pan=die.across*.22;
    const l=Math.sqrt((1-pan)*.5),r=Math.sqrt((1+pan)*.5);
    function tap(at,level,hardness){
      const offset=Math.round(at*rate);
      const pitch=die.pitch*(.92+random()*.16);
      const modes=[[146,32,.16],[281,43,.26],[518,65,.2],[877,87,.17],
        [1506*pitch,121,.30],[2973*pitch,173,.34*hardness],
        [4810*pitch,246,.23*hardness],[6790*pitch,360,.15*hardness]];
      // Damped resonators, with a noisy attack instead of a pitched beep.
      const filters=modes.map(([hz,decay,gain])=>{
        const w=Math.PI*2*hz/rate,d=Math.exp(-decay/rate);
        return {a:2*d*Math.cos(w),b:d*d,x:Math.sin(w)*gain,y:0};
      });
      const decay=Math.exp(-930/rate);
      let attack=hardness,prev=0;
      const count=Math.floor(rate*(level>.12 ? .125 : .053));
      for(let j=0;j<count;j++){
        const noise=random()*2-1;
        let v=attack*(noise-.56*prev)*.6;
        prev=noise;attack*=decay;
        for(const f of filters){
          v+=f.x;
          const x=f.a*f.x-f.b*f.y;
          f.y=f.x;f.x=x;
        }
        left[offset+j]+=v*level*l;right[offset+j]+=v*level*r;
      }
    }
    die.hits.forEach((time,i)=>{
      const strength=[.48,.29,.17,.088,.045][i]*(.88+.23*random());
      tap(time,strength,.74+random()*.5);
      // The opposite corner touches down just after the leading one.
      tap(time+.004+.013*random(),strength*(.21+random()*.31),.93);
    });
    tap(die.hits.at(-1)+.028,.027,.6);
  }
  // Short early reflections give the board a place in the room.
  for(let i=0;i<left.length;i++){
    const a=left[i],b=right[i];
    left[i]=Math.tanh(a*1.25+.13*(right[i-Math.floor(rate*.017)]||0)+.07*(left[i-Math.floor(rate*.037)]||0));
    right[i]=Math.tanh(b*1.25+.12*(left[i-Math.floor(rate*.021)]||0)+.06*(right[i-Math.floor(rate*.043)]||0));
  }
  return [left,right];
}
