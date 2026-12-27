import { mkdir, readFile, writeFile } from 'node:fs/promises';

const root = new URL('.', import.meta.url);
const read = name => readFile(new URL(name, root), 'utf8');
const moduleBody = source => source.replace(/^import .*?;\r?\n/gm, '').replace(/^export /gm, '');
const wrap = (names, source) => `const { ${names} } = (() => {\n${moduleBody(source)}\nreturn { ${names} };\n})();`;
const [html,css,camera,interiors,world,simulation,torch,creature,renderer,audio,main] = await Promise.all([
  'index.html','styles.css','camera.js','interiors.js','world.js','simulation.js','torch-asset.js','creature-asset.js','renderer.js','audio.js','main.js'
].map(read));
// Every './assets/...' path in the code or styles becomes a data URI, so the
// standalone file never requests anything.
const MIME={webp:'image/webp',png:'image/png',mp3:'audio/mpeg',ttf:'font/ttf'};
async function embed(source){
  const paths=[...new Set(source.match(/\.\/assets\/[\w./-]+\.(?:webp|png|mp3|ttf)/g)||[])];
  for(const path of paths){
    const data=(await readFile(new URL(path,root))).toString('base64');
    source=source.replaceAll(path,`data:${MIME[path.split('.').pop()]};base64,${data}`);
  }
  return source;
}
const [embeddedAudio,embeddedRenderer,embeddedStyles]=await Promise.all([audio,renderer,css].map(embed));
const script = [
  wrap('PITCH_LIMIT, wrapYaw, applyLook, cameraBasis, projectPoint',camera),
  wrap('createInteriors',interiors),
  wrap('WORLD, isWall, isSolid, canOccupy, bodyClearPath, raycastGeometry, clearSight, findPath',world),
  wrap('createGame, updateGame, interact, reloadBattery, getTarget, drainEvents',simulation),
  wrap('TORCH_ASSET',torch),
  wrap('CREATURE_META, CREATURE_ATLAS, CREATURE_FACE',creature),
  wrap('StationRenderer, getEnemyFrame, getEnemyView, traceGeometryRay, projectGeometrySpan, geometryMaterialFace, orientTextureU',embeddedRenderer),
  wrap('HorrorAudio',embeddedAudio),
  moduleBody(main)
].join('\n\n');
const result = html
  .replace('<link rel="stylesheet" href="./styles.css" />', `<style>\n${embeddedStyles}\n</style>`)
  .replace('<script type="module" src="./main.js"></script>', `<script type="module">\n${script.replace(/<\/script/gi,'<\\/script')}\n</script>`)
  .replace('href="./"','href="#"');
const bundle = result+'\n<!-- Bundled Caveat font license:\n'+await read('assets/fonts/OFL.txt')+'\n-->';
await mkdir(new URL('github-public/',root),{recursive:true});
await Promise.all([
  writeFile(new URL('Platform01.html',root),bundle,'utf8'),
  writeFile(new URL('github-public/index.html',root),bundle,'utf8'),
]);
console.log('Created Platform01.html and github-public/index.html — complete game, no downloads or server required.');
