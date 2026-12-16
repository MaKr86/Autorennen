import test from 'node:test';
import assert from 'node:assert/strict';
import {planThrow,throwAudio} from './throw.mjs';

test('Gemeinsame Würfe variieren von Zug zu Zug, auch mit identischen Augen',()=>{
  const dice=Object.freeze([1,5,5]);
  const first=planThrow(dice,33,1);
  assert.deepEqual(first,planThrow(dice,33,1));
  assert.notDeepEqual(first,planThrow(dice,34,1));
});
test('Alle Würfel liegen vor der Anzeige getrennt und still',()=>{
  for(let turn=0;turn<2000;turn++){
    const plans=planThrow([1,2,3].slice(turn%3),turn,turn%6);
    for(const [i,p] of plans.entries()){
      assert.ok(p.hits.at(-1)+.028<1.27);
      assert.ok(p.along>2.2);
      for(let j=1;j<p.hits.length;j++)assert.ok(p.hits[j]>p.hits[j-1]);
      for(const q of plans.slice(i+1)){
        assert.ok(Math.hypot(p.across-q.across,p.along-q.along)>.94*Math.SQRT2);
      }
    }
  }
});
test('Erster Kontakt und Stereo-Ton stimmen überein',()=>{
  const rate=44100,plan=planThrow([4,3,6],52,1);
  const start=Math.round(rate*Math.min(...plan.map(p=>p.hits[0])));
  const [l,r]=throwAudio(plan,rate);
  for(const channel of [l,r]){
    assert.equal(channel.findIndex(x=>x!==0),start);
    assert.ok(channel.every(x=>Number.isFinite(x)&&Math.abs(x)<1));
  }
  assert.notDeepEqual(l,r);
});
