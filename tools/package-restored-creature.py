from pathlib import Path
import zipfile,json,hashlib
root=Path.cwd();asset=root/'assets/creature';path=root/'artifacts/LRT-restored-creature-game.zip'
files=['Platform01.html','README.md','qa/restored-monster.md','assets/creature/lrt-game-creature.glb','assets/creature/README.md','assets/creature/inspect.html','assets/creature/preview.png','assets/creature/creature-basecolor.png','assets/creature/creature-normal.png','assets/creature/creature-orm.png','assets/creature/game-sprite-atlas.png','assets/creature/game-face.png','assets/creature/game-sprite-metadata.json','qa/evidence/guard-front.png','qa/evidence/guard-pool.png','qa/evidence/monster-ground-shadow.png']
files += [str(p.relative_to(root)).replace('\\','/') for folder in ['viewer','validation'] for p in (asset/folder).rglob('*') if p.is_file()]
with zipfile.ZipFile(path,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
 for name in files:z.write(root/name,name)
with zipfile.ZipFile(path) as z:
 assert z.testzip() is None
 assert z.read('Platform01.html')==(root/'Platform01.html').read_bytes()
 glb=z.read('assets/creature/lrt-game-creature.glb');report=json.loads(z.read('assets/creature/validation/export-validation.json'))
 assert hashlib.sha256(glb).hexdigest()==report['sha256']
 assert all('face-reference' not in n and 'face-texture-prompt' not in n for n in z.namelist())
 assert b'__creatureQA' not in z.read('Platform01.html')
print(json.dumps({'package':str(path),'bytes':path.stat().st_size,'files':len(files),'crc':'passed','standalone_matches':True,'glb_hash_matches_report':True},indent=2))
