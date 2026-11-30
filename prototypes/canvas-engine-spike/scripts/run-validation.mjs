import { spawn } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { platform, release, arch } from 'node:os';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const output = resolve(root, 'artifacts');
await mkdir(output, { recursive: true });
const started = new Date().toISOString();
const commands = [['typecheck',['exec','tsc','--noEmit']],['lint',['exec','oxlint','src','tests','e2e','scripts']],['unit',['exec','vitest','run']],['build',['exec','vite','build']],['e2e',['exec','playwright','test']]];
const results = [];
for (const [name,args] of commands) {
  const child = spawn(process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm', args, { cwd: root, shell: process.platform === 'win32', stdio: 'inherit' });
  const code = await new Promise((done) => child.on('close', done));
  results.push({name,exitCode:code,status:code === 0 ? 'PASS' : 'FAIL'});
  if (code !== 0) break;
}
const report = {suite:'UI-04-TECH',startedAt:started,finishedAt:new Date().toISOString(),environment:{platform:platform(),release:release(),arch:arch(),node:process.version},results,note:'Runner/本机自动化结果；不代表 R1 GPU 性能结论。'};
await writeFile(resolve(output,'ui04-tech-run.json'),JSON.stringify(report,null,2),'utf8');
const feedback = ['[UI-04-TECH 本机测试反馈]','开始时间：'+started,'结束时间：'+report.finishedAt,'系统：'+platform()+' '+release()+' '+arch(),'Node：'+process.version,...results.map((item)=>item.name+'：'+item.status+' (exit '+item.exitCode+')'),'R1 GPU / 真实交互性能：NOT VERIFIED（需负责人真实机器验证）','原始 JSON：artifacts/ui04-tech-run.json','[反馈结束]'].join('\r\n');
await writeFile(resolve(root,'UI-04-TECH-本机测试反馈.txt'),feedback,'utf8');
process.exitCode = results.some((item)=>item.status==='FAIL') ? 1 : 0;
