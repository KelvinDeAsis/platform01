import {readFileSync,writeFileSync} from 'node:fs';
const file=readFileSync('assets/audio/supervisor-tape.mp3');
writeFileSync('recorder-asset.js',`// Original formant-synthesized voice and procedural tape static. See assets/audio/README.md.\nexport const SUPERVISOR_TAPE = 'data:audio/mpeg;base64,${file.toString('base64')}';\n`);
console.log(`Embedded supervisor tape: ${file.length} bytes`);
