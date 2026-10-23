// Verify real embedded media by decoding with FFmpeg. This is not browser listening.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {HorrorAudio} from '../audio.js';
const html=readFileSync('Platform01.html','utf8');
const definition=html.match(/const CREATURE_AUDIO = (\{[\s\S]*?\});/);
assert.ok(definition,'standalone contains sample definitions');
const assets=vm.runInNewContext(`(${definition[1]})`),results=[];
for(const [name,file] of [['breath','assets/audio/dragon-studio-beast-growling-463211.mp3'],['jumpscare','assets/audio/fuzzy-jumpscare-80560.mp3']]){
 assert.ok(assets[name].startsWith('data:audio/mpeg;base64,'));
 const bytes=Buffer.from(assets[name].split(',')[1],'base64');assert.deepEqual(bytes,readFileSync(file));
 const decoded=spawnSync('ffmpeg',['-v','error','-i','pipe:0','-ac','1','-ar','48000','-f','f32le','pipe:1'],{input:bytes,maxBuffer:8*1024*1024,windowsHide:true});
 assert.equal(decoded.status,0,decoded.stderr.toString());
 const samples=new Float32Array(decoded.stdout.buffer.slice(decoded.stdout.byteOffset,decoded.stdout.byteOffset+decoded.stdout.length));
 assert.ok(samples.length>48000);assert.ok(samples.every(Number.isFinite));
 const result={name,file,embeddedBytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),decodedMonoSeconds:samples.length/48000};
 if(name==='breath'){
  const a=new HorrorAudio();a.context={createBuffer:(channels,length,sampleRate)=>{const data=new Float32Array(length);return {length,sampleRate,numberOfChannels:channels,getChannelData:()=>data};}};
  const loop=a._loopBuffer({sampleRate:48000,length:samples.length,numberOfChannels:1,getChannelData:()=>samples});
  const data=loop.getChannelData(0);let peak=0,total=0;
  for(const value of data){assert.ok(Number.isFinite(value));peak=Math.max(peak,Math.abs(value));total+=value*value;}
  assert.ok(peak>0&&peak<=.801);
  result.loopSeconds=loop.length/48000;result.loopPeak=peak;result.loopRms=Math.sqrt(total/data.length);result.seamDelta=Math.abs(data[0]-data.at(-1));
  assert.ok(result.seamDelta<.05,'crossfaded loop seam has no large discontinuity');
 }
 results.push(result);
}
const report={scope:'Exact standalone media embedding, real FFmpeg decode and waveform checks; Web Audio behavior covered by mocks, not listening tests',results};
mkdirSync('qa/evidence/creature-audio',{recursive:true});writeFileSync('qa/evidence/creature-audio/results.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
