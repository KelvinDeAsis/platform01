"""Add a verified glTF skeleton and grounded in-place gait to the restored mesh."""
from pathlib import Path
import json,struct,sys,math
import numpy as np
ROOT=Path(__file__).resolve().parents[1]
PATH=ROOT/'assets/creature/lrt-game-creature.glb'
raw=PATH.read_bytes();jslen=struct.unpack_from('<I',raw,12)[0]
doc=json.loads(raw[20:20+jslen]);blob=bytearray(raw[28+jslen:28+jslen+doc['buffers'][0]['byteLength']])
assert not doc.get('skins'), 'Run build-creature.py before this rig step'

def read_accessor(index):
    a=doc['accessors'][index];v=doc['bufferViews'][a['bufferView']]
    size={'SCALAR':1,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
    return np.frombuffer(blob,dtype={5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']],offset=v.get('byteOffset',0)+a.get('byteOffset',0),count=a['count']*size).reshape(-1,size).copy()

def append_accessor(values,type_,component=5126,target=None):
    arr=np.asarray(values,dtype={5126:'<f4',5123:'<u2'}[component])
    while len(blob)%4:blob.append(0)
    view={'buffer':0,'byteOffset':len(blob),'byteLength':arr.nbytes}
    if target:view['target']=target
    doc['bufferViews'].append(view);blob.extend(arr.tobytes())
    a={'bufferView':len(doc['bufferViews'])-1,'componentType':component,'count':len(arr),'type':type_}
    if type_=='SCALAR':a.update(min=[float(arr.min())],max=[float(arr.max())])
    doc['accessors'].append(a);return len(doc['accessors'])-1

# Parent indices and bind-pose positions in model space, metres and +Y up.
bones=[
 ('Hips',None,[0,.98,-.015]),('Spine',0,[0,1.60,.015]),('Chest',1,[0,2.04,-.055]),
 ('Neck',2,[0,2.29,.05]),('Head',3,[.023,2.625,.09]),
 ('LeftShoulder',2,[-.535,2.115,-.065]),('LeftUpperArm',5,[-.535,2.115,-.065]),
 ('LeftForeArm',6,[-.872,1.596,.035]),('LeftHand',7,[-1.025,.972,.11]),
 ('RightShoulder',2,[.535,2.18,-.065]),('RightUpperArm',9,[.535,2.18,-.065]),
 ('RightForeArm',10,[.872,1.661,.035]),('RightHand',11,[1.025,1.037,.11]),
 ('LeftThigh',0,[-.288,.99,-.075]),('LeftShin',13,[-.315,.515,.023]),
 ('LeftFoot',14,[-.345,.172,.008]),('LeftToes',15,[-.347,.081,.29]),
 ('RightThigh',0,[.288,.99,-.075]),('RightShin',17,[.315,.515,.023]),
 ('RightFoot',18,[.345,.172,.008]),('RightToes',19,[.347,.081,.29]),
 ('Jaw',4,[.023,2.425,.18]),('Belly',1,[.02,1.26,.34])
]
world=np.array([b[2] for b in bones]);base_node=len(doc['nodes'])
for i,(name,parent,position) in enumerate(bones):
    local=world[i] if parent is None else world[i]-world[parent]
    node={'name':name,'translation':local.tolist(),'children':[]}
    doc['nodes'].append(node)
    if parent is not None:doc['nodes'][base_node+parent]['children'].append(base_node+i)
mesh_nodes=[i for i,n in enumerate(doc['nodes'][:base_node]) if 'mesh' in n]
doc['nodes'][0]['children']=[base_node]
doc['scenes'][0]['nodes']=[0]+mesh_nodes
for node in doc['nodes'][base_node:]:
    if not node['children']:node.pop('children')
matrices=[]
for p in world:
    m=np.eye(4);m[:3,3]=-p;matrices.append(m.flatten(order='F'))
doc['skins']=[{'name':'Bloated humanoid skeleton','skeleton':base_node,'joints':list(range(base_node,base_node+len(bones))),
               'inverseBindMatrices':append_accessor(matrices,'MAT4')}]

def clamp(x):return max(0.,min(1.,float(x)))
def skin_point(p,name):
    x,y,z=map(float,p);side=-1 if x<0 else 1;ax=abs(x)
    if any(t in name.lower() for t in ['eyes','pupils','hair']):return {4:1.}
    if ax>.61 and (z<.35 or ax>.80):
        arm,fore,hand=(6,7,8) if side<0 else (10,11,12)
        blend=clamp((1.70-y)/.23);w={arm:1-blend,fore:blend}
        hand_blend=clamp((1.08-y)/.19)
        w={k:v*(1-hand_blend) for k,v in w.items()};w[hand]=hand_blend
        shoulder=clamp((ax-.61)/.20)
        w={k:v*shoulder for k,v in w.items()};w[2]=1-shoulder
        return w
    if (y<.63 and z<.41 and ax<.64) or (y<1.08 and z<.18 and .16<ax<.59):
        thigh,shin,foot,toes=(13,14,15,16) if side<0 else (17,18,19,20)
        k=clamp((.63-y)/.20);w={thigh:1-k,shin:k}
        a=clamp((.26-y)/.11);w={j:v*(1-a) for j,v in w.items()};w[foot]=a
        toe=clamp((z-.235)/.09)*clamp((.14-y)/.07)*.55
        w={j:v*(1-toe) for j,v in w.items()};w[toes]=toe
        hip=clamp((y-.87)/.20);w={j:v*(1-hip) for j,v in w.items()};w[0]=hip
        return w
    if y>2.20:
        head=clamp((y-2.39)/.15);neck=clamp((y-2.18)/.16)
        w={2:(1-neck)*(1-head),3:neck*(1-head),4:head}
        jaw=clamp((2.51-y)/.16)*clamp((y-2.29)/.06)*clamp((z-.12)/.09)*.42
        w={j:v*(1-jaw) for j,v in w.items()};w[21]=jaw;return w
    if y<1.60:
        blend=clamp((y-1.08)/.52);w={0:1-blend,1:blend}
    else:
        blend=clamp((y-1.60)/.44);w={1:1-blend,2:blend}
    belly=clamp((z-.20)/.20)*clamp((y-.62)/.25)*clamp((1.87-y)/.27)*clamp((.76-ax)/.16)*.70
    w={j:v*(1-belly) for j,v in w.items()};w[22]=belly
    return w

weighted_vertices=0
for mesh_index,mesh in enumerate(doc['meshes']):
    for prim in mesh['primitives']:
        positions=read_accessor(prim['attributes']['POSITION'])
        joints=np.zeros((len(positions),4),np.uint16);weights=np.zeros((len(positions),4),np.float32)
        for i,p in enumerate(positions):
            values=sorted(((j,w) for j,w in skin_point(p,mesh['name']).items() if w>1e-7),key=lambda pair:-pair[1])[:4]
            total=sum(w for _,w in values)
            for k,(j,w) in enumerate(values):joints[i,k]=j;weights[i,k]=w/total
        assert np.allclose(weights.sum(axis=1),1,atol=1e-6) and joints.max()<len(bones)
        prim['attributes']['JOINTS_0']=append_accessor(joints,'VEC4',5123,34962)
        prim['attributes']['WEIGHTS_0']=append_accessor(weights,'VEC4',5126,34962)
        weighted_vertices+=len(positions)
    for node in doc['nodes']:
        if node.get('mesh')==mesh_index:node['skin']=0

def quaternion(angle,axis=0):
    q=[0.,0.,0.,math.cos(angle/2)];q[axis]=math.sin(angle/2);return q

def foot_target(phase):
    t=(phase/(2*math.pi))%1
    if t<.62:
        z=.26-.52*t/.62;heel=clamp((t-.50)/.12)
        return .172+.020*heel,.008+z,.13*heel,True
    s=(t-.62)/.38;smooth=s*s*(3-2*s)
    return .172+.085*math.sin(math.pi*s),.008-.26+.52*smooth,-.12*math.sin(math.pi*s),False

L1=math.hypot(.475,.098);L2=math.hypot(.343,.015)
rest_thigh=math.atan2(.098,.475);rest_shin=math.atan2(-.015,.343)
ik_checks=[]
def pose(phase,idle=False):
    rotations={};translations={}
    if idle:
        translations[0]=world[0].tolist()
        rotations[1]=quaternion(.005*math.sin(phase),0)
        translations[22]=(world[22]-world[1]+[0,.004*math.sin(phase),.003*math.sin(phase)]).tolist()
        rotations[21]=quaternion(.01*(1-math.cos(phase)),0)
        return rotations,translations
    drop=-.075+.009*(1-math.cos(phase*2))
    translations[0]=(world[0]+[0,drop,0]).tolist()
    rotations[1]=quaternion(.012*math.sin(phase),2)
    rotations[2]=quaternion(-.014*math.sin(phase),2)
    rotations[4]=quaternion(.010*math.sin(phase),2)
    translations[22]=(world[22]-world[1]+[0,.011*math.sin(phase*2-.55),.009*math.sin(phase*2-1)]).tolist()
    rotations[21]=quaternion(.009*(1-math.cos(phase*2)),0)
    for side,thigh,shin,foot,toes,arm,fore in [(-1,13,14,15,16,6,7),(1,17,18,19,20,10,11)]:
        leg_phase=phase+(math.pi if side>0 else 0)
        y,z,roll,stance=foot_target(leg_phase)
        hip_y=world[thigh,1]+drop;dz=z-world[thigh,2];dy=hip_y-y
        reach=min(L1+L2-1e-6,max(abs(L1-L2)+1e-6,math.hypot(dy,dz)))
        line=math.atan2(dz,dy)
        a=math.acos(np.clip((L1*L1+reach*reach-L2*L2)/(2*L1*reach),-1,1))
        b=math.acos(np.clip((L2*L2+reach*reach-L1*L1)/(2*L2*reach),-1,1))
        upper=rest_thigh-(line+a);lower=rest_shin-(line-b)-upper
        rotations[thigh]=quaternion(upper);rotations[shin]=quaternion(lower)
        rotations[foot]=quaternion(roll-upper-lower);rotations[toes]=quaternion(-roll*.30)
        rotations[arm]=quaternion(-.18*math.sin(leg_phase));rotations[fore]=quaternion(.07+.025*math.sin(leg_phase+.7))
        solved_y=hip_y-L1*math.cos(line+a)-L2*math.cos(line-b)
        solved_z=world[thigh,2]+L1*math.sin(line+a)+L2*math.sin(line-b)
        ik_checks.append({'stance':stance,'height':y,'error':math.hypot(solved_y-y,solved_z-z)})
    return rotations,translations

doc['animations']=[]
for name,duration,idle in [('Walk',1.,False),('Idle',3.2,True)]:
    times=np.linspace(0,duration,65,dtype=np.float32);input_=append_accessor(times,'SCALAR')
    poses=[pose(float(t/duration)*2*math.pi,idle) for t in times]
    animation={'name':name,'samplers':[],'channels':[]}
    for group,path,type_ in [(0,'rotation','VEC4'),(1,'translation','VEC3')]:
        affected=sorted(set().union(*(p[group].keys() for p in poses)))
        for joint in affected:
            values=[p[group][joint] for p in poses]
            if path=='rotation':assert np.allclose(np.linalg.norm(values,axis=1),1,atol=1e-6)
            animation['samplers'].append({'input':input_,'output':append_accessor(values,type_),'interpolation':'LINEAR'})
            animation['channels'].append({'sampler':len(animation['samplers'])-1,'target':{'node':base_node+joint,'path':path}})
    doc['animations'].append(animation)

assert max(c['error'] for c in ik_checks)<1e-4
doc['nodes'][0]['extras'].update(rigged=True,joints=len(bones),gait='Two-bone leg IK, 62 percent stance, in-place stride')
doc['buffers'][0]['byteLength']=len(blob)
js=json.dumps(doc,separators=(',',':')).encode();js+=b' '*((-len(js))%4);blob.extend(b'\0'*((-len(blob))%4))
out=struct.pack('<III',0x46546c67,2,28+len(js)+len(blob))+struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(blob),0x004e4942)+blob
PATH.write_bytes(out)
report={'rigged':True,'joints':len(bones),'joint_names':[b[0] for b in bones],'weighted_vertices':weighted_vertices,
        'animation_clips':['Walk','Idle'],'max_analytic_ik_error_metres':max(c['error'] for c in ik_checks),
        'stance_ankle_height_range':[min(c['height'] for c in ik_checks if c['stance']),max(c['height'] for c in ik_checks if c['stance'])],
        'gait_game_stride_metres':.52,'size_bytes':len(out),'bind_pose':'A pose',
        'scope':'Skeleton hierarchy, normalized weights, bind matrices and authored clips; browser deformation checks recorded separately'}
(ROOT/'artifacts/creature/rig-validation.json').write_text(json.dumps(report,indent=2))
mesh_report_path=ROOT/'artifacts/creature/mesh-validation.json'
mesh_report=json.loads(mesh_report_path.read_text());mesh_report.update(rigged=True,skeletons=1,animations=2,joints=len(bones),size_bytes=len(out))
mesh_report_path.write_text(json.dumps(mesh_report,indent=2))
print(json.dumps(report,indent=2))
