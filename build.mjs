import { mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('.', import.meta.url);
const read = name => readFile(new URL(name, root), 'utf8');
const moduleBody = source => source.replace(/^import .*?;\r?\n/gm, '').replace(/^export /gm, '');
const wrap = (names, source) => `const { ${names} } = (() => {\n${moduleBody(source)}\nreturn { ${names} };\n})();`;
const [html,css,camera,interiors,world,simulation,torch,creature,renderer,audio,main] = await Promise.all([
  'index.html','styles.css','camera.js','interiors.js','world.js','simulation.js','torch-asset.js','creature-asset.js','renderer.js','audio.js','main.js'
].map(read));
let embeddedAudio=audio;
for(const name of ['dragon-studio-beast-growling-463211.mp3','fuzzy-jumpscare-80560.mp3']){
  const path=`assets/audio/${name}`;
  const data=(await readFile(new URL(path,root))).toString('base64');
  embeddedAudio=embeddedAudio.replace(`'./${path}'`,`'data:audio/mpeg;base64,${data}'`);
}
const stationTile = 'data:image/png;base64,' + (await readFile(new URL('assets/station-tile.png', root))).toString('base64');
const script = [
  wrap('PITCH_LIMIT, wrapYaw, applyLook, cameraBasis, projectPoint',camera),
  wrap('createInteriors',interiors),
  wrap('WORLD, isWall, isSolid, canOccupy, bodyClearPath, raycastGeometry, clearSight, findPath',world),
  wrap('createGame, updateGame, interact, reloadBattery, getTarget, drainEvents',simulation),
  wrap('TORCH_ASSET',torch),
  wrap('CREATURE_META, CREATURE_ATLAS, CREATURE_FACE',creature),
  wrap('StationRenderer, getEnemyFrame, getEnemyView, traceGeometryRay, projectGeometrySpan, geometryMaterialFace, orientTextureU',renderer.replace('./assets/station-tile.png', stationTile)),
  wrap('HorrorAudio',embeddedAudio),
  moduleBody(main)
].join('\n\n');
const result = html
  .replace('<link rel="stylesheet" href="./styles.css" />', `<style>\n${css.replace('./assets/fonts/Caveat.ttf',`data:font/ttf;base64,${(await readFile(new URL('assets/fonts/Caveat.ttf',root))).toString('base64')}`)}\n</style>`)
  .replace('<script type="module" src="./main.js"></script>', `<script type="module">\n${script.replace(/<\/script/gi,'<\\/script')}\n</script>`)
  .replace('href="./"','href="#"');
const bundle = result+'\n<!-- Bundled Caveat font license:\n'+await read('assets/fonts/OFL.txt')+'\n-->';
await mkdir(new URL('github-public/',root),{recursive:true});
await Promise.all([
  writeFile(new URL('Platform01.html',root),bundle,'utf8'),
  writeFile(new URL('github-public/index.html',root),bundle,'utf8'),
]);
console.log('Created Platform01.html and github-public/index.html — complete game, no downloads or server required.');
