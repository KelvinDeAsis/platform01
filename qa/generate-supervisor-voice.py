"""Render original formant speech and procedural tape effects, without actor samples."""
import ctypes,json,wave
from pathlib import Path
import numpy as np

root=Path(__file__).resolve().parents[1]
lib=ctypes.CDLL(str(root/'qa/tools/espeak/eSpeak NG/libespeak-ng.dll'))
lib.espeak_Initialize.argtypes=[ctypes.c_int,ctypes.c_int,ctypes.c_char_p,ctypes.c_int]
sr=lib.espeak_Initialize(2,0,str(root/'qa/tools/espeak/eSpeak NG').encode(),0)
if sr<0:raise RuntimeError('eSpeak initialization failed')
lib.espeak_SetVoiceByName.argtypes=[ctypes.c_char_p]
if lib.espeak_SetVoiceByName(b'en+m2')!=0:raise RuntimeError('Male formant voice unavailable')
chunks=[]
CALLBACK=ctypes.CFUNCTYPE(ctypes.c_int,ctypes.POINTER(ctypes.c_short),ctypes.c_int,ctypes.c_void_p)
@CALLBACK
def collect(samples,count,events):
 if count:chunks.append(np.ctypeslib.as_array(samples,shape=(count,)).copy().astype(np.float64)/32768)
 return 0
lib.espeak_SetSynthCallback(collect)
lib.espeak_Synth.argtypes=[ctypes.c_void_p,ctypes.c_size_t,ctypes.c_uint,ctypes.c_int,ctypes.c_uint,ctypes.c_uint,ctypes.c_void_p,ctypes.c_void_p]
lines=[
 ('Supervisor recording.',148,38,.42),
 ('Subject zero one was a detainee, not a volunteer.',157,41,.22),
 ('The containment programme did this to him.',151,37,.60),
 ('He follows light and footsteps now.',166,44,.38),
 ('They ordered the evacuation train held, then sealed the station with everyone still below.',171,42,.65),
 ('If you restore the emergency circuit, the containment locks will open.',162,45,.30),
 ('Take the civil-defence exit.',170,46,.42),
 ('Do not wait for orders.',148,37,.30),
]
rng=np.random.default_rng(1701)
def breath(seconds,level):
 n=int(sr*seconds);noise=rng.normal(0,1,n);noise=np.convolve(noise,np.ones(8)/8,mode='same')
 return noise*np.sin(np.linspace(0,np.pi,n))**1.7*level
parts=[breath(.55,.045)]
for i,(text,rate,pitch,gap) in enumerate(lines):
 lib.espeak_SetParameter(1,rate,0);lib.espeak_SetParameter(3,pitch,0)
 chunks.clear();encoded=text.encode('utf-8');buf=ctypes.create_string_buffer(encoded)
 result=lib.espeak_Synth(buf,len(encoded)+1,0,1,0,1,None,None)
 if result!=0:raise RuntimeError(f'Synthesis failed {result}')
 lib.espeak_Synchronize();voice=np.concatenate(chunks)
 # Small irregular pitch and amplitude fluctuations suggest a strained voice.
 t=np.arange(len(voice))/sr
 source=np.arange(len(voice))+sr*(.00055*np.sin(t*2*np.pi*6.1)+.00023*np.sin(t*2*np.pi*9.7))
 voice=np.interp(source,np.arange(len(voice)),voice)
 voice*=.88+.08*np.sin(t*2*np.pi*5.6)+.04*np.sin(t*2*np.pi*3.1)
 parts.extend([voice,breath(gap,.045 if i in [1,3,4,6] else .012)])
lib.espeak_Terminate()
speech=np.concatenate(parts)
# Restrict the voice to an ageing recorder bandwidth without burying consonants.
freq=np.fft.rfftfreq(len(speech),1/sr);mask=(1-np.exp(-(freq/150)**3))*np.exp(-(freq/4300)**6)
speech=np.fft.irfft(np.fft.rfft(speech)*mask,n=len(speech))
speech*=.77/max(.001,np.max(np.abs(speech)))
hiss=rng.normal(0,.003,len(speech));speech=np.tanh((speech+hiss)*1.2)/1.2
staticStart=len(speech)/sr
n=int(sr*2.45);t=np.arange(n)/sr
static=rng.normal(0,.12,n)*(0.62+.22*np.sin(t*2*np.pi*17)+.16*np.sin(t*2*np.pi*43))
static*=np.minimum(1,t/.025)*np.minimum(1,(2.45-t)/.28)
static+=np.sin(t*2*np.pi*980)*.013*np.exp(-t*7)
output=np.concatenate([speech,static,np.zeros(int(sr*.18))])
out=root/'assets/audio/supervisor-tape.wav'
with wave.open(str(out),'wb') as f:
 f.setnchannels(1);f.setsampwidth(2);f.setframerate(sr);f.writeframes((np.clip(output,-1,1)*32767).astype('<i2').tobytes())
metadata={'generator':'eSpeak NG 1.52.0 formant synthesizer','voice':'en+m2','actorSamples':False,'sampleRate':sr,'duration':len(output)/sr,'staticStartsAt':staticStart,'staticDuration':2.45,'staticRms':float(np.sqrt(np.mean(static**2))),'speechRms':float(np.sqrt(np.mean(speech**2))),'peak':float(np.max(np.abs(output))),'text':' '.join(x[0] for x in lines)}
(root/'assets/audio/supervisor-tape.json').write_text(json.dumps(metadata,indent=2)+'\n')
print(json.dumps(metadata,indent=2))
