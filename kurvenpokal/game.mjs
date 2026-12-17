import {moveDuration, beginRace, rollTurn, leaveRoom, returnToLobby, roomKey} from './race.mjs';
const colors = ['#fa674e','#57d8bd','#ffca62','#729bff','#e498ef','#edf2e8'];
const result = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const error = (message,status=400) => result({error:message},status);
const show = (room,token) => ({...room,players:room.players.map(({id,...player},seat)=>({...player,seat,you:id===token}))});
const makePlayer = name => ({id:crypto.randomUUID(),name,position:0});
export async function api(request, store) {
  const match = new URL(request.url).pathname.match(/^\/api\/(rooms|room\/([a-f0-9]{16}))$/);
  if (!match) return error('Diese Adresse gibt es nicht.',404);
  let code = match[2];
  const token = request.headers.get('X-Player');
  if (request.method==='GET' && code) {
    const row = await store.get(code);
    if (!row) return error('Diese Lobby gibt es nicht.',404);
    if (!row.state.players.some(player=>player.id===token)) return error('Bitte tritt der Lobby bei.',403);
    return result(show(row.state,token));
  }
  if (request.method!=='POST') return error('Methode nicht verfügbar.',405);
  let body;
  try {
    const raw = await request.text();
    if (raw.length>2048) return error('Eingabe zu lang.',413);
    body = JSON.parse(raw);
    if (!body || typeof body!=='object') throw new Error();
  } catch { return error('Ungültige Eingabe.'); }
  const name = typeof body.name==='string' ? body.name.trim().slice(0,22) : '';
  const title=typeof body.title==='string'?body.title.trim().slice(0,36):'';
  const mode=body.mode==='quick'?'quick':'classic';
  if (!code) {
    if (!name) return error('Gib einen Fahrernamen ein.');
    code=title?await roomKey(title):crypto.randomUUID().replaceAll('-','').slice(0,16);
    const room={code,title,mode,phase:'lobby',turn:0,round:1,players:[],last:null};
    await store.create(code,room);
    body.action='join';
  }
  for (let attempt=0;attempt<5;attempt++) {
    const row = await store.get(code);
    if (!row) return error('Diese Lobby gibt es nicht.',404);
    const room = row.state;

    let responseToken = token;
    if(room.phase==='lobby'){
      room.players=room.players.filter(p=>p.id===token||!p.seen||Date.now()-p.seen<90000);
    }
    const seat=room.players.findIndex(p=>p.id===token);
    if(body.action==='pulse'&&seat>=0&&room.phase==='lobby'){
      room.players[seat].seen=Date.now();
    }else if (body.action==='join') {
      if (seat>=0){
        if(room.phase!=='lobby')return result({token,room:show(room,token)});
        room.players[seat].seen=Date.now();
      }else{
        if (!name) return error('Gib einen Fahrernamen ein.');
        if (room.phase!=='lobby') return error('Das Rennen hat bereits begonnen.',409);
        if (room.players.length===colors.length) return error('Die Lobby ist voll.',409);
        const player = makePlayer(name);
        player.seen=Date.now();
        if(!room.players.length)room.mode=mode;
        room.players.push(player);
        responseToken = player.id;
      }
    } else {
      if (seat<0) return error('Bitte tritt der Lobby bei.',403);
      if (body.version!==row.version&&!(room.phase==='lobby'&&body.action==='leave')) return error('Der Spielstand hat sich geändert.',409);
      if(body.action==='mode'&&room.phase==='lobby'&&['quick','classic'].includes(body.mode)){
        room.mode=body.mode;
      } else if (body.action==='start' && room.phase==='lobby' && room.players.length>=2) {
        room.mode=room.mode||'quick';
        beginRace(room);
      } else if (body.action==='leave') {
        leaveRoom(room,seat);
        responseToken=null;
      } else if ((seat===0||room.title||room.phase==='finished') && (body.action==='abort' && room.phase==='race' || body.action==='again' && room.phase==='finished')) {
        returnToLobby(room);
        for(const p of room.players)p.seen=Date.now();
      } else if (body.action==='roll' && room.phase==='race' && room.turn===seat) {
        if(room.rollAfter>Date.now())return error('Die Zwischenszene läuft noch.',409);
        if(!room.order){
          const old=room.players.map(p=>p.position);
          beginRace(room);
          room.turn=seat;
          room.players.forEach((p,i)=>{p.position=Math.round(old[i]*160/48);p.sixes=2;});
        }
        rollTurn(room);
        if(room.last.event||room.last.rank||room.last.salute)room.rollAfter=Date.now()+moveDuration(room.last);
        else delete room.rollAfter;
      } else return error('Diese Aktion ist gerade nicht möglich.',409);
    }
    room.version=row.version+1;
    if (await store.update(code,row.version,room)) return result({token:responseToken,room:show(room,responseToken)});
  }
  return error('Die Lobby wird gerade aktualisiert. Versuch es noch einmal.',409);
}
export function d1Store(db) {
  return {
    async get(code) {
      const row=await db.prepare('SELECT version,state FROM rooms WHERE code=?').bind(code).first();
      return row && {version:row.version,state:JSON.parse(row.state)};
    },
    create(code,state) {
      state.version=0;
      return db.prepare('INSERT OR IGNORE INTO rooms VALUES (?,0,?)').bind(code,JSON.stringify(state)).run();
    },
    async update(code,version,state) {
      const result=await db.prepare('UPDATE rooms SET version=version+1,state=? WHERE code=? AND version=?')
        .bind(JSON.stringify(state),code,version).run();
      return result.meta.changes===1;
    }
  };
}
