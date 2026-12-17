// The local shortcut is independent of the seat token and the shared room.
export const lobbyPrefix='gp:lobby:';
const valid=code=>typeof code==='string'&&/^[a-f0-9]{16}$/.test(code);
export const lobbyName=room=>room.title||'Rennrunde · '+room.code.slice(0,6).toUpperCase();

export function rememberLobby(storage,{code,title},visited=Date.now()){
  if(!valid(code))return;
  storage.setItem(lobbyPrefix+code,JSON.stringify({title:typeof title==='string'?title:'',visited}));
}

export function forgetLobby(storage,code){
  if(valid(code))storage.removeItem(lobbyPrefix+code);
}

export function savedLobbies(storage){
  // Import the old list and existing invitations once. Repeating this on
  // every reload would bring back removed shortcuts with active seats.
  if(!storage.getItem('gp:importedLobbies')){
    let old;
    try{old=JSON.parse(storage.getItem('gp:lobbies'));}catch{}
    const entries=Array.isArray(old)?old:[];
    const seats=Array.from({length:storage.length},(_,i)=>storage.key(i))
      .filter(k=>k?.startsWith('kurvenpokal:')).map(k=>({code:k.slice('kurvenpokal:'.length)}));
    for(const [i,entry] of [...entries,...seats].entries()){
      if(valid(entry?.code)&&!storage.getItem(lobbyPrefix+entry.code))rememberLobby(storage,entry,-i);
    }
    storage.setItem('gp:importedLobbies','1');
    storage.removeItem('gp:lobbies');
  }
  const rooms=[];
  for(let i=0;i<storage.length;i++){
    const key=storage.key(i);
    if(!key?.startsWith(lobbyPrefix))continue;
    const code=key.slice(lobbyPrefix.length);
    if(!valid(code))continue;
    try{
      const data=JSON.parse(storage.getItem(key));
      if(typeof data?.title==='string')rooms.push({code,title:data.title,visited:data.visited});
    }catch{}
  }
  return rooms.sort((a,b)=>b.visited-a.visited);
}
