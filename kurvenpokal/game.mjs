import {beginRace, rollTurn, leaveRoom, returnToLobby} from './race.mjs';
const colors = ['#fa674e','#57d8bd','#ffca62','#729bff','#e498ef','#edf2e8'];
const result = (data,status=200) => Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
const error = (message,status=400) => result({error:message},status);
const show = (room,token) => ({...room,players:room.players.map(({id,...player},seat)=>({...player,seat,you:id===token}))});
const makePlayer = name => ({id:crypto.randomUUID(),name,position:0});
export async function api(request, store) {
  const match = new URL(request.url).pathname.match(/^\/api\/(rooms|room\/([a-f0-9]{16}))$/);
  if (!match) return error('Diese Adresse gibt es nicht.',404);
  const code = match[2];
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
  if (!code) {
    if (!name) return error('Gib einen Fahrernamen ein.');
    const player = makePlayer(name);
    const roomCode = crypto.randomUUID().replaceAll('-','').slice(0,16);
    const room = {code:roomCode,phase:'lobby',turn:0,round:1,players:[player],last:null};
    await store.create(roomCode,room);
    return result({token:player.id,room:show(room,player.id)},201);
  }
  for (let attempt=0;attempt<5;attempt++) {
    const row = await store.get(code);
    if (!row) return error('Diese Lobby gibt es nicht.',404);
    const room = row.state;
    const seat = room.players.findIndex(player=>player.id===token);
    let responseToken = token;
    if (body.action==='join') {
      if (seat>=0) return result({token,room:show(room,token)});
      if (!name) return error('Gib einen Fahrernamen ein.');
      if (room.phase!=='lobby') return error('Das Rennen hat bereits begonnen.',409);
      if (room.players.length===colors.length) return error('Die Lobby ist voll.',409);
      const player = makePlayer(name);
      room.players.push(player);
      responseToken = player.id;
    } else {
      if (seat<0) return error('Bitte tritt der Lobby bei.',403);
      if (body.version!==row.version) return error('Der Spielstand hat sich geändert.',409);
      if (body.action==='start' && seat===0 && room.phase==='lobby' && room.players.length>=2) {
        room.phase='race';
        beginRace(room);
      } else if (body.action==='leave') {
        leaveRoom(room,seat);
        responseToken=null;
      } else if (seat===0 && (body.action==='abort' && room.phase==='race' || body.action==='again' && room.phase==='finished')) {
        returnToLobby(room);
      } else if (body.action==='roll' && room.phase==='race' && room.turn===seat) {
        if(!room.order){
          const old=room.players.map(p=>p.position);
          beginRace(room);
          room.turn=seat;
          room.players.forEach((p,i)=>{p.position=Math.round(old[i]*160/48);p.sixes=2;});
        }
        rollTurn(room);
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
      return db.prepare('INSERT INTO rooms VALUES (?,0,?)').bind(code,JSON.stringify(state)).run();
    },
    async update(code,version,state) {
      const result=await db.prepare('UPDATE rooms SET version=version+1,state=? WHERE code=? AND version=?')
        .bind(JSON.stringify(state),code,version).run();
      return result.meta.changes===1;
    }
  };
}
