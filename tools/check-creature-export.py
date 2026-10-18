"""Independent integrity check of the bytes in the delivered GLB."""
from pathlib import Path
import sys,struct,json,io,hashlib
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'.tools/python'))
import numpy as np
import trimesh
from PIL import Image
path=ROOT/'assets/creature/lrt-game-creature.glb'
data=path.read_bytes()
magic,version,length=struct.unpack_from('<III',data)
assert magic==0x46546c67 and version==2 and length==len(data)
json_size,json_type=struct.unpack_from('<II',data,12)
assert json_type==0x4e4f534a
doc=json.loads(data[20:20+json_size]);binary_start=20+json_size+8
binary_size,binary_type=struct.unpack_from('<II',data,20+json_size)
assert binary_type==0x004e4942 and binary_start+binary_size==len(data)
blob=data[binary_start:]
def array(index):
    a=doc['accessors'][index];v=doc['bufferViews'][a['bufferView']]
    components={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
    dtype={5126:'<f4',5125:'<u4',5123:'<u2'}[a['componentType']]
    return np.frombuffer(blob,dtype=dtype,count=a['count']*components,offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,components)
meshes=[];uv_degenerates=0;triangles=0
for item in doc['meshes']:
    for prim in item['primitives']:
        attributes=prim['attributes']
        pos=array(attributes['POSITION']);n=array(attributes['NORMAL']);t=array(attributes['TANGENT']);uv=array(attributes['TEXCOORD_0'])
        indices=array(prim['indices']).reshape(-1,3)
        assert np.isfinite(pos).all() and np.isfinite(n).all() and np.isfinite(t).all() and np.isfinite(uv).all()
        assert indices.max()<len(pos) and len(indices)>0
        assert np.allclose(np.linalg.norm(n,axis=1),1,atol=1e-4)
        assert np.allclose(np.linalg.norm(t[:,:3],axis=1),1,atol=1e-4)
        assert np.allclose(np.sum(n*t[:,:3],axis=1),0,atol=1e-4)
        assert np.all(np.isin(t[:,3],[-1,1])) and np.all((uv>=0)&(uv<=1))
        du=uv[indices[:,1]]-uv[indices[:,0]];dv=uv[indices[:,2]]-uv[indices[:,0]]
        uv_degenerates+=int(np.count_nonzero(np.abs(du[:,0]*dv[:,1]-du[:,1]*dv[:,0])<1e-14))
        mesh=trimesh.Trimesh(pos,indices,process=True)
        assert mesh.is_winding_consistent and np.all(mesh.area_faces>1e-12)
        meshes.append(mesh);triangles+=len(indices)
body=trimesh.util.concatenate(meshes[:2]);body.merge_vertices();body.remove_unreferenced_vertices()
edges,counts=np.unique(body.edges_sorted,axis=0,return_counts=True)
assert body.is_watertight and body.is_winding_consistent and np.all(counts==2)
assert len(body.split(only_watertight=False))==1
textures=[]
for im in doc['images']:
    assert 'uri' not in im and im['mimeType']=='image/png'
    v=doc['bufferViews'][im['bufferView']];img=Image.open(io.BytesIO(blob[v['byteOffset']:v['byteOffset']+v['byteLength']]))
    img.load();assert img.size==(1024,1024)
    textures.append({'name':im['name'],'resolution':list(img.size),'format':img.format})
assert len(doc['skins'])==1 and len(doc['skins'][0]['joints'])==23
assert {a['name'] for a in doc['animations']}=={'Walk','Idle'}
assert not doc.get('cameras') and not doc.get('extensionsUsed')
for mesh in doc['meshes']:
    for prim in mesh['primitives']:
        j=array(prim['attributes']['JOINTS_0']);w=array(prim['attributes']['WEIGHTS_0'])
        assert j.max()<23 and np.isfinite(w).all() and np.all(w>=0) and np.allclose(w.sum(axis=1),1,atol=1e-5)
ibm=array(doc['skins'][0]['inverseBindMatrices']);assert ibm.shape==(23,16) and np.isfinite(ibm).all()
for anim in doc['animations']:
    for channel in anim['channels']:
        assert channel['target']['node'] in doc['skins'][0]['joints']
        sampler=anim['samplers'][channel['sampler']];times=array(sampler['input']).ravel();values=array(sampler['output'])
        assert len(times)==len(values) and times[0]==0 and np.all(np.diff(times)>0) and np.isfinite(values).all()
        if channel['target']['path']=='rotation':assert np.allclose(np.linalg.norm(values,axis=1),1,atol=1e-5)
assert all('uri' not in b for b in doc['buffers'])
assert uv_degenerates==0
report={'sha256':hashlib.sha256(data).hexdigest(),'glb_version':2,'triangles':triangles,'embedded_pngs':textures,
        'exported_body_connected_components':1,'exported_body_watertight':True,'exported_body_boundary_edges':int(np.count_nonzero(counts==1)),
        'exported_body_nonmanifold_edges':int(np.count_nonzero(counts>2)),'degenerate_uv_triangles':uv_degenerates,
        'geometry_normals_tangents_and_uvs_checked_from_glb':True,'external_texture_or_buffer_references':0,
        'skeletons':1,'verified_joint_count':23,'animation_clips':2,'exported_cameras':0,'exported_lights':0,'optional_extensions':[]}
(ROOT/'artifacts/creature/export-validation.json').write_text(json.dumps(report,indent=2))
print(json.dumps(report,indent=2))
