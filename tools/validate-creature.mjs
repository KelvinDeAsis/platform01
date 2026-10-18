import {readFileSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const validator=require('../.tools/web/node_modules/gltf-validator');
const report=await validator.validateBytes(new Uint8Array(readFileSync('assets/creature/lrt-game-creature.glb')),{uri:'lrt-game-creature.glb',maxIssues:1000});
writeFileSync('artifacts/creature/gltf-validation.json',JSON.stringify(report,null,2));
console.log(JSON.stringify(report.issues,null,2));
if(report.issues.numErrors)process.exitCode=1;
