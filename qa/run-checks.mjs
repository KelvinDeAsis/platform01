import { spawnSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const steps = [
  ...['camera.js','interiors.js','world.js','simulation.js','torch-asset.js','creature-asset.js','recorder-asset.js','renderer.js','main.js','audio.js','build.mjs'].map(file => ({name:`Syntax: ${file}`,args:['--check',file]})),
  {name:'Regression tests',args:['--test']},
  {name:'Independent reporter checks',args:['qa/reporter-checks.mjs']},
  {name:'Standalone build',args:['build.mjs']},
];
const results = [];
for (const step of steps) {
  const result = spawnSync(process.execPath,step.args,{cwd:root,encoding:'utf8',windowsHide:true});
  const output = (result.stdout || '') + (result.stderr || '');
  results.push({name:step.name,passed:result.status === 0,exitCode:result.status,output});
  process.stdout.write(`${step.name}: ${result.status === 0?'PASS':'FAIL'}\n`);
  if (result.status !== 0) {
    process.stdout.write(output);
    break;
  }
}
const tests = results.find(result=>result.name === 'Regression tests');
const review = results.find(result=>result.name === 'Independent reporter checks');
const report = {
  generatedAt:new Date().toISOString(),
  scope:'Syntax, deterministic regression checks, and standalone HTML build. Browser play and visual review are reported separately.',
  passed:results.length === steps.length && results.every(result=>result.passed),
  testCount:tests ? Number(tests.output.match(/(?:#|ℹ)\s*tests\s+(\d+)/)?.[1] || 0) : null,
  reporterCheckCount:review ? Number(review.output.match(/(\d+) independent reporter checks passed/)?.[1] || 0) : null,
  results,
};
await writeFile(new URL('checks.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
await writeFile(new URL('checks.log',import.meta.url),results.map(result=>`${result.name}\n${result.output}`).join('\n'));
process.exitCode = report.passed?0:1;
