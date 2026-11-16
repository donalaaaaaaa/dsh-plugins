// Generate non-sensitive TTS audio using the caller's configured API key.
import { mkdir, writeFile } from 'node:fs/promises'
const key=process.env.DEEPSEEK_API_KEY
if(!key) throw new Error('Set DEEPSEEK_API_KEY in this shell before creating the test fixture')
const response=await fetch('https://api.deepseek.com/v1/tools/tts',{method:'POST',headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},body:JSON.stringify({text:'今天测试语音输入，备份文件已经准备好了。',voice_id:'stella',format:'wav'})})
if(!response.ok) throw new Error('TTS HTTP '+response.status)
const wav=Buffer.from(await response.arrayBuffer())
if(wav.toString('ascii',0,4)!=='RIFF'||wav.toString('ascii',8,12)!=='WAVE') throw new Error('Expected WAV audio')
let format,pcm
for(let offset=12;offset+8<=wav.length;) {
 const tag=wav.toString('ascii',offset,offset+4),size=wav.readUInt32LE(offset+4)
 if(tag==='fmt ') format={codec:wav.readUInt16LE(offset+8),channels:wav.readUInt16LE(offset+10),rate:wav.readUInt32LE(offset+12),bits:wav.readUInt16LE(offset+22)}
 if(tag==='data') {pcm=wav.subarray(offset+8,Math.min(wav.length,offset+8+size));break}
 offset+=8+size+(size%2)
}
if(format?.codec!==1||format.channels!==1||format.bits!==16||!pcm?.length) throw new Error('Expected mono PCM16 audio')
// Chromium fixture input uses a finite 48 kHz PCM16 WAV, including real RIFF sizes.
const frames=Math.floor(pcm.length/2*48000/format.rate),output=Buffer.alloc(44+frames*2)
output.write('RIFF');output.writeUInt32LE(output.length-8,4);output.write('WAVEfmt ',8);output.writeUInt32LE(16,16);output.writeUInt16LE(1,20);output.writeUInt16LE(1,22);output.writeUInt32LE(48000,24);output.writeUInt32LE(96000,28);output.writeUInt16LE(2,32);output.writeUInt16LE(16,34);output.write('data',36);output.writeUInt32LE(frames*2,40)
for(let i=0;i<frames;i++) output.writeInt16LE(pcm.readInt16LE(Math.min(pcm.length/2-1,Math.floor(i*format.rate/48000))*2),44+i*2)
await mkdir('/data/claude/cowork-ui-fixtures',{recursive:true})
await writeFile('/data/claude/cowork-ui-fixtures/voice.wav',output)
console.log('voice_fixture_frames='+frames)
