"""Reproducible, unrigged LRT creature. Metres, +Y up, +Z forward.

Run with the bundled Python; optional mesh packages are local to .tools/python.
The current revision follows the reference's obese silhouette, swollen folds,
wet mottled skin, stretched lower face and ragged black costume.
"""
from pathlib import Path
import sys, json, struct, io, math
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / '.tools/python'))
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, distance_transform_edt, map_coordinates
from skimage.measure import marching_cubes
import trimesh, xatlas, pymeshlab

OUT = ROOT / 'assets/creature'
QA = ROOT / 'artifacts/creature'
OUT.mkdir(parents=True, exist_ok=True)
QA.mkdir(parents=True, exist_ok=True)
STEP = .010
ORIGIN = np.array([-1.60, -.06, -.66])
END = np.array([1.60, 3.04, 1.06])
SHAPE = np.ceil((END - ORIGIN) / STEP).astype(int) + 1
field = np.full(SHAPE, 5., dtype=np.float32)

def smooth_min(a, b, k):
    h = np.clip(.5 + .5 * (b-a) / k, 0, 1)
    return b*(1-h) + a*h - k*h*(1-h)

def add_sdf(center, radius, fn, blend=.025, subtract=False):
    c, r = np.asarray(center), np.asarray(radius)
    low = np.maximum(0, np.floor((c-r-.065-ORIGIN)/STEP).astype(int))
    high = np.minimum(SHAPE, np.ceil((c+r+.065-ORIGIN)/STEP).astype(int)+1)
    slices = tuple(slice(int(a), int(b)) for a,b in zip(low,high))
    coords = np.meshgrid(*[ORIGIN[i]+np.arange(low[i], high[i])*STEP for i in range(3)], indexing='ij', sparse=True)
    d = fn(*coords).astype(np.float32)
    field[slices] = np.maximum(field[slices], -d) if subtract else smooth_min(field[slices], d, blend)

def ellipsoid(c, r, blend=.025, subtract=False):
    c, r = np.asarray(c), np.asarray(r)
    def fn(x,y,z):
        p = [(x-c[0])/r[0], (y-c[1])/r[1], (z-c[2])/r[2]]
        return (np.sqrt(sum(t*t for t in p))-1)*min(r)
    add_sdf(c,r,fn,blend,subtract)

def limb(a,b,r1,r2,blend=.025):
    a,b = np.array(a),np.array(b); v=b-a
    center=(a+b)/2; bounds=np.abs(v)/2+max(r1,r2)
    def fn(x,y,z):
        p=[x-a[0],y-a[1],z-a[2]]
        t=np.clip(sum(p[i]*v[i] for i in range(3))/np.dot(v,v),0,1)
        return np.sqrt(sum((p[i]-t*v[i])**2 for i in range(3)))-(r1+(r2-r1)*t)
    add_sdf(center,bounds,fn,blend)

print('Sculpting connected body', flush=True)
# Huge hanging abdomen and heavy shoulders; all bulges join the same surface.
ellipsoid([0,.92,-.005],[.49,.43,.32],blend=.07)
ellipsoid([.025,1.28,.145],[.685,.71,.555],blend=.065)
ellipsoid([-.03,1.94,-.03],[.565,.38,.36],blend=.065)
ellipsoid([-.04,2.12,-.16],[.545,.22,.30],blend=.07)
for side in [-1,1]:
    ellipsoid([side*.28,1.96,.275],[.32,.185,.18],blend=.035)
    ellipsoid([side*.27,1.17,.526],[.32,.38,.17],blend=.035)
ellipsoid([0,.86,.448],[.43,.21,.255],blend=.045)
# Irregular swollen nodules embedded into the abdomen, rather than floating balls.
rng=np.random.default_rng(831)
for i in range(24):
    x=rng.uniform(-.48,.48); y=rng.uniform(.80,1.76)
    surface=.145+.555*np.sqrt(max(.08,1-(x/.685)**2-((y-1.28)/.71)**2))
    r=rng.uniform(.09,.155)
    ellipsoid([x,y,surface-.040],[r,r*rng.uniform(.75,1.4),r*.50],blend=.025)
# Neck is almost buried in overlapping, sagging rolls of flesh.
limb([0,2.18,-.02],[.023,2.51,.065],.225,.13,.055)
ellipsoid([0,2.27,.06],[.35,.17,.23],blend=.04)
for level,width,depth in [(2.23,.355,.26),(2.33,.303,.225),(2.425,.244,.197)]:
    points=[]
    for t in np.linspace(0,np.pi,25):
        points.append([width*np.cos(t),level-.055*np.sin(t),.042+depth*np.sin(t)])
    for a,b in zip(points,points[1:]):limb(a,b,.048,.048,.012)
ellipsoid([.023,2.625,.09],[.213,.269,.158],blend=.02)
ellipsoid([.023,2.43,.135],[.197,.112,.115],blend=.02)
# Stretched lower-face tissue supports the mouth rim all the way around.
ellipsoid([.023,2.51,.151],[.244,.215,.155],blend=.018)
for side in [-1,1]:
    ellipsoid([.023+side*.194,2.555,.208],[.076,.086,.059],blend=.012)
# Ridged brows, cheekbones, bridge, nose and ears are part of the body.
for side in [-1,1]:
    x=.023+side*.102
    ellipsoid([x,2.714,.211],[.087,.043,.047],blend=.012)
    limb([.023+side*.15,2.64,.18],[.023+side*.19,2.566,.216],.035,.029,.012)
    ellipsoid([.023+side*.21,2.66,.075],[.038,.07,.03],blend=.008)
    ellipsoid([x,2.68,.244],[.059,.037,.062],subtract=True)
ellipsoid([.023,2.66,.222],[.027,.081,.032],blend=.009)
ellipsoid([.023,2.623,.254],[.04,.026,.034],blend=.008)
for side in [-1,1]:
    ellipsoid([.023+side*.018,2.612,.275],[.009,.007,.012],subtract=True)

# Short heavy legs and long, swollen arms in a relaxed A pose.
finger_paths=[]
for side in [-1,1]:
    offset=.045 if side==1 else -.02
    swelling=1.10 if side==-1 else .93
    shoulder=[side*.535,2.135+offset,-.065]
    elbow=[side*.872,1.616+offset,.035]
    wrist=[side*1.025,.992+offset,.11]
    limb(shoulder,elbow,.213*swelling,.195*swelling,.04)
    ellipsoid(shoulder,[.24*swelling,.21,.245*swelling],blend=.04)
    ellipsoid(elbow,[.22*swelling,.195,.225*swelling],blend=.035)
    limb(elbow,wrist,.22*swelling,.135*swelling,.035)
    for i in range(6):
        h=(i+.4)/6; c=np.array(elbow)*(1-h)+np.array(wrist)*h
        size=(.245-.059*h)*swelling
        ellipsoid(c+[0,0,.012],[size,.075+size*.24,size*.93],blend=.018)
    # The shoulder/upper-arm folds have irregular lobes and different sizes.
    for h in [.26,.52,.78]:
        c=np.array(shoulder)*(1-h)+np.array(elbow)*h
        ellipsoid(c+[side*.025,-.006,.045],[.23*swelling,.112,.22*swelling],blend=.02)
    palm=[side*1.068,.824+offset,.14]
    limb(wrist,palm,.125*swelling,.12*swelling,.03)
    ellipsoid(palm,[.147*swelling,.181,.097*swelling],blend=.025)
    for j in range(4):
        x=side*(.96+j*.065)
        y=.728+offset + (0 if j in [1,2] else .035)
        a=[x,y,.164]; b=[x+side*.022,y-.116,.183]; c=[x+side*.015,y-.242+(abs(1.5-j)*.023),.225]
        limb(a,b,.034*swelling,.027*swelling,.014);limb(b,c,.027*swelling,.018*swelling,.011)
        ellipsoid(b,[.034,.034,.034],blend=.01)
        finger_paths.append((c,[c[0]-side*.009,c[1]-.08,c[2]+.044]))
    a=[side*.94,.87+offset,.16];b=[side*.858,.792+offset,.227];c=[side*.843,.688+offset,.244]
    limb(a,b,.052,.034,.022);limb(b,c,.034,.022,.014)
    finger_paths.append((c,[c[0]+side*.01,c[1]-.065,c[2]+.046]))
    hip=[side*.288,.99,-.075];knee=[side*.315,.515,.023];ankle=[side*.345,.172,.008]
    limb(hip,knee,.195,.145,.045)
    ellipsoid(knee,[.167,.149,.161],blend=.03)
    limb(knee,ankle,.144,.088,.03)
    ellipsoid([side*.347,.099,.127],[.122,.070,.197],blend=.027)
    for j in range(4):
        ellipsoid([side*(.275+j*.046),.081,.294+(j==0)*.018],[.027,.033,.058],blend=.015)

# Recessed navel and localized skin pits support the diseased surface treatment.
ellipsoid([.005,1.19,.756],[.033,.028,.032],subtract=True)
for c in [[-.28,1.56,.637],[.24,1.38,.739],[-.16,.95,.701],[.08,1.72,.654]]:
    ellipsoid(c,[.018,.017,.014],subtract=True)

# The stretched lip contour resembles the reference; the interior is an actual cavity.
MC=np.array([.023,2.459,.241]); MR=np.array([.215,.161,.175])
def mouth_distance(x,y,z):
    vertical=(y-MC[1])/MR[1]
    width=MR[0]*np.clip(1+.33*vertical,.55,1.45)
    return (np.sqrt(((x-MC[0])/width)**2+vertical**2+((z-MC[2])/MR[2])**2)-1)*min(MR)
add_sdf(MC,[.29,.20,.18],mouth_distance,subtract=True)
def mouth_ring(t):
    # A stretched upper gape tapers toward the chin, like the reference.
    x=.023+.215*np.cos(t)*(1+.33*np.sin(t))
    y=2.459+.161*np.sin(t)+.037*np.cos(t)**2+.008*np.cos(t)
    z=.238+.014*np.cos(t)
    return np.array([x,y,z])
for i in range(48):
    a=mouth_ring(i*2*np.pi/48); b=mouth_ring((i+1)*2*np.pi/48)
    limb(a,b,.019,.019,.009)
verts,faces,_,_=marching_cubes(field,0,spacing=(STEP,STEP,STEP),allow_degenerate=False)
verts+=ORIGIN
body=trimesh.Trimesh(verts,faces,process=True)
body.remove_unreferenced_vertices(); body.fix_normals()
components=body.split(only_watertight=False)
print(f'Before simplification: {len(body.faces)} triangles; components={[(len(c.faces),round(c.area,5)) for c in components]}',flush=True)
# Tiny disjoint voxel fragments from fine ridges are discarded before decimation.
body=max(components,key=lambda c:c.area)
source_body=body.copy()
ms=pymeshlab.MeshSet()
ms.add_mesh(pymeshlab.Mesh(source_body.vertices,source_body.faces))
ms.meshing_decimation_quadric_edge_collapse(targetfacenum=10500,preservetopology=True,preservenormal=True,optimalplacement=True,autoclean=True)
result=ms.current_mesh()
body=trimesh.Trimesh(result.vertex_matrix(),result.face_matrix(),process=True)
body.fix_normals()
assert body.is_watertight and len(body.split(only_watertight=False))==1
print(f'Body: {len(body.faces)} triangles; watertight={body.is_watertight}',flush=True)
parts=[]
def part(name,mesh,mat):
    mesh.remove_unreferenced_vertices(); mesh.fix_normals()
    parts.append(dict(name=name,mesh=mesh,mat=mat))

# Split surface material at the cavity while retaining a connected geometric body.
centers=body.triangles_center
cut_d=mouth_distance(*centers.T)
interior=(np.abs(cut_d)<.006)&(centers[:,2]<.216)&(centers[:,1]<2.65)
for mask,name,mat in [(~interior,'Connected skin',0),(interior,'Recessed mouth cavity',2)]:
    part(name,body.submesh([np.flatnonzero(mask)],append=True,repair=False),mat)

def uv_sphere(center,scale,segments=12,rings=8):
    mesh=trimesh.creation.uv_sphere(radius=1,count=[rings,segments])
    mesh.vertices=mesh.vertices*np.array(scale)+np.array(center)
    return mesh

def tube(points,radii,sides=10,cap=True):
    points=np.array(points,float); vs=[]
    for i,p in enumerate(points):
        direction=points[min(i+1,len(points)-1)]-points[max(i-1,0)]
        direction/=np.linalg.norm(direction)
        ref=np.array([0,0,1.]) if abs(direction[2])<.8 else np.array([1.,0,0])
        u=np.cross(direction,ref);u/=np.linalg.norm(u);v=np.cross(direction,u)
        for j in range(sides):
            theta=2*np.pi*j/sides;vs.append(p+radii[i]*(u*np.cos(theta)+v*np.sin(theta)))
    fs=[]
    for i in range(len(points)-1):
        for j in range(sides):
            a=i*sides+j;b=i*sides+(j+1)%sides;c=(i+1)*sides+j;d=(i+1)*sides+(j+1)%sides
            fs.extend([[a,b,c],[b,d,c]])
    if cap:
        vs.extend([points[0],points[-1]]);n=len(vs)
        for j in range(sides):
            fs.extend([[n-2,(j+1)%sides,j],[n-1,(len(points)-1)*sides+j,(len(points)-1)*sides+(j+1)%sides]])
    return trimesh.Trimesh(vs,fs,process=True)

print('Building facial features, claws and costume',flush=True)
eyes=[];pupils=[];teeth=[];claws=[]
for side in [-1,1]:
    x=.023+side*.102
    pupils.append(uv_sphere([x,2.684,.225],[.033,.027,.025]))
    eyes.append(uv_sphere([x,2.684,.250],[.018,.020,.0045]))
    pupils.append(uv_sphere([x,2.684,.255],[.004,.009,.0025],12,8))
for top in [True,False]:
    angles=np.linspace(.17,np.pi-.17,13) if top else np.linspace(np.pi+.17,2*np.pi-.17,13)
    for j,t in enumerate(angles):
        root=mouth_ring(t);x,root_y,_=root
        length=(.034+.018*(.5+.5*np.sin(j*4.9)))*(1.2 if j in [2,10] else 1)
        a=[x,root_y,root[2]-.012];b=[x+.004*np.sin(j),root_y+(-length if top else length),root[2]-.011]
        teeth.append(tube([a,[(a[k]+b[k])/2 for k in range(3)],b],[.012,.008,.0018],8))
for a,b in finger_paths:
    m=(np.array(a)+np.array(b))/2;m[2]-=.004
    claws.append(tube([a,m,b],[.022,.012,.0012],9))
part('Amber emissive eyes',trimesh.util.concatenate(eyes),4)
part('Dark eyeballs and pupils',trimesh.util.concatenate(pupils),5)
part('Twenty-six individual teeth',trimesh.util.concatenate(teeth),3)
part('Ten hooked hand claws',trimesh.util.concatenate(claws),6)
# Dark gums inside the pale skin lip; rounded tongue sits deep behind the teeth.
gum_points=[mouth_ring(t)-[0,0,.009] for t in np.linspace(0,2*np.pi,65)]
part('Gums and recessed tongue',trimesh.util.concatenate([tube(gum_points,[.010]*65,8),uv_sphere([.023,2.399,.114],[.066,.028,.033])]),2)
# Scalp cap is a thin, black, irregular shell, ending above brows.
v=[];f=[];N=40;R=8
for i in range(R+1):
    for j in range(N):
        t=j*2*np.pi/N
        limit=1.04+.08*np.sin(5*t)+.025*np.sin(11*t)
        phi=.025+(limit-.025)*i/R
        v.append([.023+.217*np.sin(phi)*np.cos(t),2.625+.277*np.cos(phi),.09+.165*np.sin(phi)*np.sin(t)])
for i in range(R):
    for j in range(N):
        a=i*N+j;b=i*N+(j+1)%N;c=a+N;d=b+N
        f.extend([[a,c,b],[b,c,d]])
part('Cropped ragged black hair',trimesh.Trimesh(v,f,process=True),1)

# Conform the torn costume to the new obese body, leaving its stomach exposed.
def garment_point(y,t,center_x=0,center_z=.045):
    radius=np.linspace(.025,1.34,180)
    ray=np.stack([center_x+radius*np.cos(t),np.full_like(radius,y),center_z+radius*np.sin(t)],axis=1)
    values=map_coordinates(field,((ray-ORIGIN)/STEP).T,order=1,mode='nearest')
    crossings=np.flatnonzero((values[:-1]<=0)&(values[1:]>0))
    if len(crossings):
        k=crossings[0];r=radius[k]+(radius[k+1]-radius[k])*(-values[k])/(values[k+1]-values[k])+.026
    else:r=.25
    return [center_x+r*np.cos(t),y,center_z+r*np.sin(t)]
N=96;R=24;v=[];f=[]
for i in range(R+1):
    h=i/R;y=1.35+h*.91
    for j in range(N):
        t=2*np.pi*j/N
        yy=y
        if i==0:yy+=.065*np.sin(j*2.13)+.03*np.sin(j*5.77)
        if i==R:yy-=.07*max(0,np.sin(t))+.025*np.sin(j*1.7)
        v.append(garment_point(yy,t))
for i in range(R):
    for j in range(N):
        t=(j+.5)*2*np.pi/N
        # Broad torn opening across the belly, deep neckline, ragged armholes.
        skip=(np.sin(t)>.52 and i<20)
        skip|=(i>20 and np.sin(t)>.82)
        skip|=(i>16 and abs(np.cos(t))>.92)
        skip|=((i-17)**2/7+(j-10)**2/10<1 or (i-13)**2/6+(j-60)**2/12<1 or (i-5)**2/3+(j-44)**2/5<1)
        if skip: continue
        a=i*N+j;b=i*N+(j+1)%N;c=a+N;d=b+N
        f.extend([[a,b,c],[b,d,c]])
cloth=[trimesh.Trimesh(v,f,process=True)]
# Dangling strips hang off the side seam rather than cutting through the belly.
for side in [-1,1]:
    for j in range(3):
        t=(.34+j*.15) if side==1 else (np.pi-.34-j*.15)
        a=garment_point(1.42,t-.026);b=garment_point(1.42,t+.029)
        c=garment_point(1.18+j*.035,t);c[0]+=side*.02
        cloth.append(trimesh.Trimesh([a,b,c],[[0,1,2]],process=False))
# Short, ragged trouser legs are mostly hidden beneath the hanging stomach.
for side in [-1,1]:
    v=[];f=[];N=32;R=7
    for i in range(R+1):
        h=i/R
        for j in range(N):
            t=j*2*np.pi/N
            y=.54+h*.34+(1-h)*(.033*np.sin(j*2.91)+.018*np.cos(j*1.79))
            v.append([side*.288+(.189+h*.032)*np.cos(t),y,-.07+(.18+h*.045)*np.sin(t)])
    for i in range(R):
        for j in range(N):
            if (i-3)**2+(j-9)**2<3:continue
            a=i*N+j;b=i*N+(j+1)%N;c=a+N;d=b+N;f.extend([[a,b,c],[b,d,c]])
    cloth.append(trimesh.Trimesh(v,f,process=True))
# Waistband is tucked below the abdomen and over the pelvis.
v=[];f=[];N=48;R=5
for i in range(R+1):
    h=i/R
    for j in range(N):
        t=j*2*np.pi/N
        v.append(garment_point(.655+h*.185+(1-h)*.018*np.sin(j*1.9),t))
for i in range(R):
    for j in range(N):
        a=i*N+j;b=i*N+(j+1)%N;c=a+N;d=b+N;f.extend([[a,b,c],[b,d,c]])
cloth.append(trimesh.Trimesh(v,f,process=True))
costume=trimesh.util.concatenate(cloth)
ms=pymeshlab.MeshSet();ms.add_mesh(pymeshlab.Mesh(costume.vertices,costume.faces))
ms.meshing_decimation_quadric_edge_collapse(targetfacenum=1800,preserveboundary=True,preservenormal=True,preservetopology=True,autoclean=True)
result=ms.current_mesh()
part('Torn black top and ragged shorts',trimesh.Trimesh(result.vertex_matrix(),result.face_matrix(),process=True),1)

print('Unwrapping UV atlas',flush=True)
atlas=xatlas.Atlas()
for p in parts:
    atlas.add_mesh(p['mesh'].vertices.astype(np.float32),p['mesh'].faces.astype(np.uint32))
pack=xatlas.PackOptions();pack.resolution=1024;pack.padding=6;pack.bilinear=True
chart=xatlas.ChartOptions();chart.max_iterations=2
atlas.generate(chart,pack)
for i,p in enumerate(parts):
    mapping,indices,uv=atlas[i]
    old=p['mesh']
    p['position']=old.vertices[mapping].astype(np.float32)
    p['normal']=old.vertex_normals[mapping].astype(np.float32)
    p['faces']=indices.astype(np.uint32)
    p['uv']=uv.astype(np.float32)
    # Explicit tangent frame removes reliance on renderer-generated derivatives.
    pos=p['position'];n=p['normal'];uv=p['uv'];idx=p['faces']
    e1=pos[idx[:,1]]-pos[idx[:,0]];e2=pos[idx[:,2]]-pos[idx[:,0]]
    d1=uv[idx[:,1]]-uv[idx[:,0]];d2=uv[idx[:,2]]-uv[idx[:,0]]
    determinant=d1[:,0]*d2[:,1]-d1[:,1]*d2[:,0]
    inverse=np.divide(1.,determinant,out=np.zeros_like(determinant),where=np.abs(determinant)>1e-12)
    t=(e1*d2[:,1,None]-e2*d1[:,1,None])*inverse[:,None]
    b=(e2*d1[:,0,None]-e1*d2[:,0,None])*inverse[:,None]
    tangent=np.zeros_like(pos);bitangent=np.zeros_like(pos)
    for j in range(3):np.add.at(tangent,idx[:,j],t);np.add.at(bitangent,idx[:,j],b)
    tangent-=n*np.sum(n*tangent,axis=1)[:,None]
    length=np.linalg.norm(tangent,axis=1)
    bad=length<1e-8
    tangent[bad]=np.cross(n[bad],np.array([0,0,1.]))
    bad=np.linalg.norm(tangent,axis=1)<1e-8
    tangent[bad]=np.cross(n[bad],np.array([0,1.,0]))
    tangent/=np.linalg.norm(tangent,axis=1)[:,None]
    handedness=np.where(np.sum(np.cross(n,tangent)*bitangent,axis=1)<0,-1.,1.)
    p['tangent']=np.column_stack([tangent,handedness]).astype(np.float32)

# Bake procedural skin colour in world space, so veins and mottling cross seams.
print('Baking 1024px base colour, tangent normal and packed ORM',flush=True)
S=1024
base=np.zeros((S,S,3),np.uint8);height=np.zeros((S,S),np.float32);occupied=np.zeros((S,S),bool)
orm=np.zeros((S,S,3),np.uint8);orm[:]=[255,220,0]
palette={0:[139,140,119],1:[19,23,20],2:[31,9,11],3:[179,166,119],4:[220,158,32],5:[11,9,5],6:[39,31,23]}
def value_noise(x,y,z,frequency):
    coords=np.column_stack([x,y,z])*frequency
    cell=np.floor(coords);f=coords-cell;f=f*f*(3-2*f)
    out=np.zeros(len(x))
    for a in [0,1]:
        for b in [0,1]:
            for c in [0,1]:
                q=cell+np.array([a,b,c])
                hashed=np.mod(np.sin(q[:,0]*127.1+q[:,1]*311.7+q[:,2]*74.7)*43758.5453,1)
                out+=hashed*(f[:,0] if a else 1-f[:,0])*(f[:,1] if b else 1-f[:,1])*(f[:,2] if c else 1-f[:,2])
    return out
for p in parts:
    uv=p['uv'];vs=p['position'];mat=p['mat']
    for tri in p['faces']:
        # glTF UV origin is top-left; the atlas and PNG use the same convention.
        a=uv[tri]*(S-1);lo=np.maximum(0,np.floor(a.min(axis=0)).astype(int));hi=np.minimum(S-1,np.ceil(a.max(axis=0)).astype(int))
        xx,yy=np.meshgrid(np.arange(lo[0],hi[0]+1),np.arange(lo[1],hi[1]+1))
        det=(a[1,1]-a[2,1])*(a[0,0]-a[2,0])+(a[2,0]-a[1,0])*(a[0,1]-a[2,1])
        if abs(det)<1e-9:continue
        w0=((a[1,1]-a[2,1])*(xx-a[2,0])+(a[2,0]-a[1,0])*(yy-a[2,1]))/det
        w1=((a[2,1]-a[0,1])*(xx-a[2,0])+(a[0,0]-a[2,0])*(yy-a[2,1]))/det
        w2=1-w0-w1;inside=(w0>=-.001)&(w1>=-.001)&(w2>=-.001)
        if not inside.any():continue
        px,py=xx[inside],yy[inside]
        xyz=w0[inside,None]*vs[tri[0]]+w1[inside,None]*vs[tri[1]]+w2[inside,None]*vs[tri[2]]
        x,y,z=xyz.T
        mottled=np.sin(x*65+np.sin(y*47))*np.sin(y*73+z*24)+.5*np.sin(x*213+y*135+z*129)
        fine=np.sin(x*713+y*531)*np.sin(z*811-y*319)
        color=np.tile(np.array(palette[mat],float),(len(x),1))
        relief=.07*fine
        if mat==0:
            cloud=value_noise(x,y,z,11)
            detail=value_noise(x,y,z,155)
            stains=value_noise(x,y,z,24)
            color+=((cloud-.5)*43+(detail-.5)*19)[:,None]*np.array([1.,1.,.85])
            # Diseased marbling, reddened fissures and oily skin between the folds.
            flow=np.sin(30*y+8*x+2.4*np.sin(24*x+5*z))
            branch=np.sin(52*x+20*z+3*np.sin(y*14))
            vein=np.exp(-(flow/.102)**2)*(.35+.65*np.maximum(0,branch))*np.clip(cloud*2-.2,0,1)
            scars=np.clip((detail-.61)*5,0,1)*np.clip((stains-.52)*7,0,1)
            bruise=np.clip((cloud-.58)*4,0,.8)*np.clip((stains-.37)*3,0,1)
            color-=vein[:,None]*np.array([76,58,35])
            color-=scars[:,None]*np.array([23,62,55])
            color-=bruise[:,None]*np.array([24,44,17])
            fold=np.exp(-(np.sin((y-.015)*np.pi/.098)/.20)**2)*np.clip((np.abs(x)-.73)*8,0,1)*np.clip((1.68-y)*7,0,1)*np.clip((y-.98)*8,0,1)
            neck=np.exp(-(np.sin((y-2.20)*np.pi/.098)/.23)**2)*np.clip((y-2.18)*20,0,1)*np.clip((2.46-y)*20,0,1)*np.clip((z-.08)*9,0,1)
            color-=np.maximum(fold,neck)[:,None]*np.array([24,41,29])
            # Sockets, temple hollows and folds below the jaw.
            socket=np.maximum(np.exp(-(((x-.125)/.067)**2+((y-2.68)/.048)**2)),np.exp(-(((x+.079)/.067)**2+((y-2.68)/.048)**2))) *np.clip((z-.12)*12,0,1)
            color-=socket[:,None]*np.array([92,90,73])
            relief+=vein*.28-scars*.31+(detail-.5)*.16
        elif mat==1:
            weave=np.sin(x*1200)*np.sin(y*1250)
            color+=(mottled*2+weave*2)[:,None];relief+=weave*.08
        elif mat==2:
            color+=mottled[:,None]*[6,3,2];relief+=mottled*.08
        elif mat==3:
            color+=np.sin(y*210)[:,None]*[7,6,4]
        base[py,px]=np.clip(color,0,255).astype(np.uint8)
        height[py,px]=relief;occupied[py,px]=True
        orm[py,px]=[255,{0:112,1:244,2:81,3:133,4:65,5:175,6:124}[mat],0]
        if mat==0:
            orm[py,px,0]=np.clip(255-socket*65-np.maximum(fold,neck)*36,160,255).astype(np.uint8)
            orm[py,px,1]=np.clip(100+cloud*65-scars*26,70,175).astype(np.uint8)

# Dilate island borders to protect mipmapped texture seams.
dist,nearest=distance_transform_edt(~occupied,return_indices=True)
border=(~occupied)&(dist<=10)
for array in [base,orm,height]:array[border]=array[nearest[0][border],nearest[1][border]]
height=gaussian_filter(height,.65)
dy,dx=np.gradient(height);normal=np.stack([-dx*1.8,-dy*1.8,np.ones_like(dx)],axis=-1)
normal/=np.linalg.norm(normal,axis=-1,keepdims=True)
normal=np.clip((normal*.5+.5)*255,0,255).astype(np.uint8)
images=[]
for name,array in [('creature-basecolor.png',base),('creature-normal.png',normal),('creature-orm.png',orm)]:
    Image.fromarray(array).save(OUT/name,optimize=True);images.append((OUT/name).read_bytes())

# Standard glTF 2.0 only; all geometry and PNGs are embedded in the GLB.
doc={'asset':{'version':'2.0','generator':'LRT procedural creature builder'},'scene':0,'scenes':[{'nodes':[0]}],
     'nodes':[{'name':'LRT Bloated Screamer','children':list(range(1,len(parts)+1)),
               'extras':{'rigged':False,'pose':'Relaxed asymmetric A pose','units':'metres','forward':'+Z','design':'Obese, swollen abdomen and layered flesh folds'}}],
     'meshes':[],'materials':[],'accessors':[],'bufferViews':[], 'buffers':[],
     'images':[],'textures':[{'source':i,'sampler':0} for i in range(3)],
     'samplers':[{'magFilter':9729,'minFilter':9987,'wrapS':33071,'wrapT':33071}]}
binary=bytearray()
def view(data,target=None):
    while len(binary)%4:binary.append(0)
    offset=len(binary);binary.extend(data)
    v={'buffer':0,'byteOffset':offset,'byteLength':len(data)}
    if target:v['target']=target
    doc['bufferViews'].append(v);return len(doc['bufferViews'])-1
def accessor(array,type_,component=5126,target=34962,bounds=False):
    array=np.asarray(array,dtype='<f4' if component==5126 else '<u4')
    a={'bufferView':view(array.tobytes(),target),'componentType':component,'count':len(array),'type':type_}
    if bounds:a.update(min=array.min(axis=0).tolist(),max=array.max(axis=0).tolist())
    doc['accessors'].append(a);return len(doc['accessors'])-1
for name,mat in [('Sickly veined skin',0),('Ragged black fabric and hair',1),('Dark wet mouth',2),('Aged teeth',3),('Amber glowing eyes',4),('Dark pupils',5),('Horn claws',6)]:
    m={'name':name,'pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicFactor':0,'roughnessFactor':1,'metallicRoughnessTexture':{'index':2}},
       'normalTexture':{'index':1,'scale':.65},'occlusionTexture':{'index':2,'strength':.65},'doubleSided':mat==1}
    if mat==4:
        m['emissiveFactor']=[1,.48,.025]
        # Emission is independent of external light and uses no optional extension.
    doc['materials'].append(m)
for i,p in enumerate(parts):
    attributes={'POSITION':accessor(p['position'],'VEC3',bounds=True),'NORMAL':accessor(p['normal'],'VEC3'),'TANGENT':accessor(p['tangent'],'VEC4'),'TEXCOORD_0':accessor(p['uv'],'VEC2')}
    prim={'attributes':attributes,'indices':accessor(p['faces'].reshape(-1),'SCALAR',5125,34963),'material':p['mat'],'mode':4}
    doc['meshes'].append({'name':p['name'],'primitives':[prim]})
    doc['nodes'].append({'name':p['name'],'mesh':i})
for name,data in zip(['BaseColor','Normal','OcclusionRoughnessMetallic'],images):
    doc['images'].append({'name':name,'bufferView':view(data),'mimeType':'image/png'})
doc['buffers']=[{'byteLength':len(binary)}]
js=json.dumps(doc,separators=(',',':')).encode();js+=b' '*((-len(js))%4)
binary.extend(b'\0'*((-len(binary))%4))
glb=struct.pack('<III',0x46546c67,2,12+8+len(js)+8+len(binary))+struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(binary),0x004e4942)+binary
(OUT/'lrt-game-creature.glb').write_bytes(glb)

# Check the pre-UV welded geometry and the exported GLB independently.
report={'asset':'lrt-game-creature.glb','triangles':sum(len(p['faces']) for p in parts),
        'vertices_after_uv_seams':sum(len(p['position']) for p in parts),'body_triangles':len(body.faces),
        'size_bytes':len(glb),'dimensions_metres':body.extents.tolist(),'texture_resolution':[S,S],
        'embedded_textures':3,'texture_channels':'Base color sRGB; tangent normal linear; ORM: R occlusion, G roughness, B metallic',
        'rigged':False,'skeletons':0,'animations':0,'pose':'Relaxed asymmetric A pose; static open-mouth expression',
        'body_watertight':bool(body.is_watertight),'body_winding_consistent':bool(body.is_winding_consistent),
        'body_connected_components':len(body.split(only_watertight=False)), 'body_euler_number':int(body.euler_number), 'parts':[]}
for p in parts:
    mesh=p['mesh'];areas=mesh.area_faces
    report['parts'].append({'name':p['name'],'triangles':len(p['faces']),'watertight':bool(mesh.is_watertight),
         'winding_consistent':bool(mesh.is_winding_consistent),'degenerate_faces':int(np.count_nonzero(areas<1e-12)),
         'finite_vertices':bool(np.isfinite(p['position']).all()),'unit_normals':bool(np.allclose(np.linalg.norm(p['normal'],axis=1),1,atol=1e-4)),
         'unit_tangents':bool(np.allclose(np.linalg.norm(p['tangent'][:,:3],axis=1),1,atol=1e-4)),
         'tangents_orthogonal_to_normals':bool(np.allclose(np.sum(p['tangent'][:,:3]*p['normal'],axis=1),0,atol=1e-4)),
         'uv_in_range':bool(np.all((p['uv']>=0)&(p['uv']<=1)))})
loaded=trimesh.load(io.BytesIO(glb),file_type='glb',force='scene')
report['trimesh_import']={'geometry_count':len(loaded.geometry),'triangles':sum(len(g.faces) for g in loaded.geometry.values())}
(QA/'mesh-validation.json').write_text(json.dumps(report,indent=2))
assert report['body_watertight'] and report['body_connected_components']==1
assert all(p['degenerate_faces']==0 and p['finite_vertices'] and p['unit_normals'] and p['uv_in_range'] for p in report['parts'])
assert all(p['unit_tangents'] and p['tangents_orthogonal_to_normals'] for p in report['parts'])
assert report['triangles']==report['trimesh_import']['triangles']
(QA/'mesh-validation.json').write_text(json.dumps(report,indent=2))
print(json.dumps({k:v for k,v in report.items() if k not in ['parts']},indent=2),flush=True)
