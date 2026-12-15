export const specials = {6:-2,11:3,16:-3,22:4,28:-2,34:3,39:-3,43:2};
export const surpriseField = 8;
const surprises = [
  {effect:2,message:'Ein Murmeltier winkt dich durch. Zwei Felder vor!'},
  {effect:-1,message:'Eine Ziege klaut deine Startnummer. Ein Feld zurück!'},
  {effect:0,message:'Die Kuhherde macht ein Gruppenfoto mit dir. Du bleibst auf Feld 8.'}
];
export const randomIndex = size => {
  let n;
  do n = crypto.getRandomValues(new Uint8Array(1))[0]; while (n >= 256 - 256 % size);
  return n % size;
};
const die = () => randomIndex(6) + 1;

export function rollTurn(room) {
  const seat = room.turn;
  const dice=[die(),die()];
  const from=room.players[seat].position;
  const steps=dice[0]===dice[1] ? dice[0]+dice[1]+2 : dice[0]+dice[1];
  const landed=Math.min(48,from+steps);
  const surprise=landed===surpriseField ? surprises[randomIndex(surprises.length)] : null;
  const effect=surprise?.effect??specials[landed]??0;
  const to=Math.min(48,landed+effect);
  room.players[seat].position=to;
  room.last={seat,dice,from,landed,to,effect};
  if(surprise)room.last.surprise=surprise.message;
  if (to===48) room.phase='finished';
  else room.turn=(seat+1)%room.players.length;
}
