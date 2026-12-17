export const finish=160;
export const markers=[0,5,24,45,51,67,79,89,101,108,114,127,148];
export const sceneTime=7000;
export const arrivalTime=move=>2950+Math.abs(move.landed-move.from)*110+(move.salute?1150:0);
export function passTime(move){
  const f=(move.salute-move.from)/(move.landed-move.from);
  const fraction=.5-Math.sin(Math.asin(1-2*f)/3);
  return 1650+575+(arrivalTime(move)-2800)*fraction;
}
export function moveDuration(move){
  if(move.event)return arrivalTime(move)+sceneTime+(move.effect?1350:350);
  return move.rank===1?6950:move.rank?5900:move.from===move.to?1750:arrivalTime(move);
}
const surprises=[
  [2,'Ein Murmeltier winkt dich durch. Zwei Felder vor!'],
  [-1,'Eine Ziege klaut deine Startnummer. Ein Feld zurück!'],
  [0,'Gruppenfoto mit der Kuhherde! Du bleibst stehen.']
];
function die(){
  let n;
  do n=crypto.getRandomValues(new Uint8Array(1))[0]; while(n>=252);
  return n%6+1;
}
export function beginRace(room,random=die){
  delete room.rollAfter;
  room.phase='race';
  room.last=null;
  room.pot=0;
  room.pending=0;
  room.count=3;
  room.order=[];
  room.players.forEach((p,i)=>Object.assign(p,{position:0,lane:i%2?1:-1,sixes:0,skip:0,wait:null,paid:0,rank:0}));
  let seats=room.players.map((_,i)=>i);
  while(seats.length>1){
    const scores=seats.map(()=>random()+random()+random());
    room.order.push(seats.map((seat,i)=>({seat,total:scores[i]})));
    seats=seats.filter((_,i)=>scores[i]===Math.max(...scores));
  }
  room.turn=seats[0];
}
function release(room){
  for(const p of room.players){
    const others=room.players.filter(q=>q!==p);
    if(p.wait==='garage'&&!others.some(q=>q.position<p.position))p.wait=null;
    if(p.wait==='last'&&others.every(q=>q.position>=markers[12]))p.wait=null;
  }
}
function nextTurn(room,log,skipped=[]){
  for(;;){
    room.turn=(room.turn+1)%room.players.length;
    const p=room.players[room.turn];
    if(p.rank||p.wait)continue;
    if(!p.skip)return;
    p.skip--;
    skipped.push(p.name);
    log.push(p.name+' setzt aus.');
  }
}
function land(room,p,log,random){
  const n=markers.indexOf(p.position);
  const others=room.players.filter(q=>q!==p);
  const behind=others.filter(q=>q.position<p.position);
  const ahead=others.filter(q=>q.position>p.position&&!q.rank);
  const pay=()=>{p.paid+=5;room.pot+=5;log.push('5 Marken in die Kasse.');};
  if(n>0)log.push('Nr. '+n+' ·');
  switch(n){
    case 1:p.skip=1;log.push('Reifenpanne! Einmal aussetzen.');break;
    case 2:p.skip=2;log.push('Parkverbot! Zweimal aussetzen.');break;
    case 11:p.skip=2;log.push('Halteverbot! Zweimal aussetzen.');break;
    case 3:log.push('Vergaserschaden.');pay();break;
    case 4:p.position=60;log.push('Spurtprämie! Vor auf 3.000 m.');break;
    case 5:
      if(behind.length){p.wait='garage';log.push('Werkstatt bis zum nächsten Überholmanöver.');}
      else{p.skip=1;log.push('Werkstatt! Einmal aussetzen.');}
      break;
    case 6:p.skip=1;log.push('Verfahren! Einmal aussetzen.');pay();break;
    case 7:
      if(!ahead.length){log.push('Vollgetankt! Extrazug.');return true;}
      p.position=Math.min(...ahead.map(q=>q.position));log.push('Zum nächsten Auto aufgeschlossen.');break;
    case 8:{
      const [step,message]=surprises[(random()-1)%3];
      p.position+=step;log.push(message);break;
    }
    case 9:p.position=markers[8];log.push('Wildwechsel! Zurück zu Nr. 8.');break;
    case 10:
      if(behind.length){p.position=Math.max(...behind.map(q=>q.position));log.push('Zurück zum nächsten Auto.');}
      else pay();
      break;
    case 12:p.wait='last';log.push('Kerzenschaden! Warten, bis alle aufgeholt haben.');break;
  }
  return false;
}
export function rollTurn(room,random=die){
  const seat=room.turn,p=room.players[seat];
  const dice=Array.from({length:room.count},()=>random());
  const from=p.position,log=[];
  const fromLane=p.lane??(seat%2?1:-1);
  let landed=from,again=false;
  if(p.sixes<2){
    p.sixes=Math.min(2,p.sixes+dice.filter(n=>n===6).length);
    log.push(['Noch keine Sechs.','Erste Sechs · Auto bereit.','Zweite Sechs · Start frei ab dem nächsten Zug!'][p.sixes]);
  }else{
    const triple=dice.length===3&&dice.every(n=>n===dice[0]);
    const hits=dice.filter(n=>n===1||n===5);
    const points=triple?({1:10,5:8}[dice[0]]??6):hits.reduce((sum,n)=>sum+(n===1?2:1),0);
    room.pending+=points;
    const keepRolling=room.mode!=='classic'||triple||hits.length>=2||dice.length===1;
    if(points&&keepRolling&&from+room.pending<=finish){
      again=true;
      room.count=triple?3:dice.length-hits.length||3;
      log.push((triple?'Drilling! ':'')+'+'+points*50+' m · gesammelt '+room.pending*50+' m.');
    }else{
      room.count=3;
      landed=Math.min(finish+1,from+room.pending);
      room.pending=0;
      const others=room.players.filter(q=>q!==p);
      p.position=landed;
      if(landed>finish){
        p.rank=1+others.filter(q=>q.rank).length;
        log.push('Ziel! Platz '+p.rank+'.');
        finishIfDecided(room);
      }else if(landed!==from){
        log.push((landed-from)*50+' m gefahren.');
        if(landed===finish)log.push('8.000 m! Noch mindestens 50 m bis ins Ziel.');
        again=land(room,p,log,random);
      }else log.push('Keine Strecke erzielt.');
      for(const q of others)if(q.wait==='garage'&&from<q.position&&Math.max(landed,p.position)>=q.position)q.wait=null;
      release(room);
      if(room.players.every(q=>q.rank||q.wait)){
        for(const q of room.players)if(q.wait==='garage'){q.wait=null;q.skip=1;}
        if(room.players.every(q=>q.rank||q.wait))for(const q of room.players)q.wait=null;
      }
    }
  }
  const skipped=[];
  if(!again&&room.phase==='race')nextTurn(room,log,skipped);
  const passed=room.players.filter(q=>q!==p&&!q.rank&&q.position>from&&q.position<p.position).map(q=>q.position);
  // Choose the open side once and carry it into the next turn. Passing
  // a parked car must never reassign that car's lane.
  const chooseLane=(at,preferred)=>{
    const occupied=room.players.flatMap((q,i)=>q!==p&&q.position===at?[q.lane??(i%2?1:-1)]:[]);
    return occupied.includes(preferred)&&!occupied.includes(-preferred)?-preferred:preferred;
  };
  const encounter=passed.filter(at=>at<landed).sort((a,b)=>a-b);
  const passingLane=encounter.reduce((lane,at)=>chooseLane(at,lane),fromLane);
  const landedLane=landed===from?fromLane:chooseLane(landed,passingLane);
  p.lane=p.position===landed?landedLane:chooseLane(p.position,landedLane);
  const event=from===landed?0:Math.max(0,markers.indexOf(landed));
  const salute=!p.rank&&landed-from>=6&&encounter.some(at=>at>=from+2&&at<=landed-2)
    &&((room.version??0)+seat+from+landed)%3!==0
    ?encounter.find(at=>at>=from+2&&at<=landed-2):0;
  const quips={1:'Luft nach oben!',2:'Parkprofi!',3:'Bitte anschieben!',5:'Läuft ja super!',6:'Wo bin ich?',9:'Reh-spekt!',10:'Rückwärts auch!',11:'Nur fünf Minuten!',12:'Funke gesucht!'};
  const quip=(room.version+seat+event)%2===0?quips[event]:undefined;
  room.last={seat,dice,fromLane,landedLane,salute,quip,extraTurn:event===7&&again,skipped,garage:p.wait==='garage',from,landed,to:p.position,effect:p.position-landed,message:log.join(' '),event,passed,rank:p.rank};
}

function finishIfDecided(room){
  const remaining=room.players.filter(p=>!p.rank);
  if(remaining.length>1)return;
  if(remaining.length)remaining[0].rank=room.players.length;
  room.phase='finished';
}

export function returnToLobby(room){
  delete room.rollAfter;
  room.phase='lobby';
  room.turn=0;
  room.round++;
  room.last=null;
  room.order=[];
  room.pending=0;
  room.count=3;
  room.players=room.players.map(({id,name})=>({id,name,position:0,seen:Date.now()}));
}

export function leaveRoom(room,seat){
  const wasDriving=room.turn===seat;
  room.players.splice(seat,1);
  if(room.phase==='lobby'||room.players.length<2||room.players.every(p=>p.rank)){
    returnToLobby(room);
    return;
  }
  room.order=[];
  room.last=null;
  const ranked=room.players.filter(p=>p.rank).sort((a,b)=>a.rank-b.rank);
  ranked.forEach((p,i)=>{p.rank=i+1;});
  finishIfDecided(room);
  if(room.phase==='finished'){room.turn=0;return;}
  release(room);
  if(seat<room.turn)room.turn--;
  if(wasDriving){
    room.pending=0;
    room.count=3;
    room.turn--;
    if(room.players.every(p=>p.wait||p.rank)){
      for(const player of room.players)player.wait=null;
    }
    nextTurn(room,[]);
  }
}

export async function roomKey(title){
  const normalized=title.trim().normalize('NFKC').toLowerCase().replace(/\s+/g,' ');
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('Kurvenpokal/'+normalized));
  return Array.from(new Uint8Array(digest,0,8),n=>n.toString(16).padStart(2,'0')).join('');
}
