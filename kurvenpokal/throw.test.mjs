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
test('Holzwürfel klingen bei einem bis drei Würfeln an jedem Kontakt und laufen aus',()=>{
  for(const rate of [24000,44100,48000]){
    for(let n=1;n<=3;n++){
      const plan=planThrow([2,4,6].slice(0,n),71+n,0);
      for(const channel of throwAudio(plan,rate)){
        for(const die of plan)for(const hit of die.hits){
          const start=Math.round(hit*rate);
          assert.ok(channel.subarray(start,start+rate*.012).some(x=>Math.abs(x)>.02));
        }
        assert.ok(channel.slice(-100).every(x=>x===0));
      }
    }
  }
});
test('Auch einzelne Würfel variieren Flugbahn und Wurfhöhe bei gleichen Augen',()=>{
  const throws=Array.from({length:64},(_,i)=>planThrow([5],i,0)[0]);
  assert.equal(new Set(throws.map(p=>p.sweep)).size,4);
  assert.ok(throws.some(p=>p.height<2)&&throws.some(p=>p.height>3));
  assert.ok(throws.some(p=>p.rollAxis<0)&&throws.some(p=>p.rollAxis>0));
});

test('Motor klingt für alle Mitspieler gleich und läuft beim Bremsen sanft aus',async()=>{
  const {engineRun}=await import('./motor.js');
  for(const distance of [-3,1,7,16]){
    const duration=1.3+.11*Math.abs(distance);
    const a=engineRun(duration,distance,1,42);
    assert.deepEqual(a,engineRun(duration,distance,1,42));
    assert.notDeepEqual(a,engineRun(duration,distance,2,42));
    assert.ok(a.every(v=>Number.isFinite(v)&&Math.abs(v)<.4));
    assert.ok(a.some(v=>Math.abs(v)>.1));
    assert.ok(a[0]===0&&Math.abs(a.at(-1))<.0001);
  }
});
