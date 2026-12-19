import { build } from 'esbuild';
import { mkdir, copyFile, cp, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
const out=resolve(process.argv[2]||'.review-preview/dist');
const snapshot=resolve(process.argv[3]||'.review-preview/snapshots.json');
await mkdir(out,{recursive:true});
await copyFile(snapshot,resolve(out,'snapshots.json'));
for(const f of ['index.html','menu.html','review.css','review.js','services.js']) await copyFile(resolve('scripts/review-preview',f),resolve(out,f));
await build({entryPoints:['scripts/review-preview/menu.tsx'],bundle:true,format:'esm',jsx:'automatic',target:'es2022',minify:true,outfile:resolve(out,'menu.js'),define:{'process.env.NODE_ENV':'"production"'},alias:{'@':resolve('src'),'next/link':resolve('scripts/review-preview/next-link.tsx'),'next/navigation':resolve('scripts/review-preview/next-navigation.ts')},loader:{'.png':'dataurl','.svg':'dataurl'}});
await mkdir(resolve(out,'_next/static/chunks'),{recursive:true});
for(const f of await readdir('.next/static/chunks')) if(f.endsWith('.css')) await copyFile('.next/static/chunks/'+f,resolve(out,'_next/static/chunks',f));
try { await cp('.next/static/media',resolve(out,'_next/static/media'),{recursive:true}); } catch {}
await cp('public/fonts',resolve(out,'fonts'),{recursive:true});
const styles=(await readdir(resolve(out,'_next/static/chunks'))).map(f=>'<link rel="stylesheet" href="/_next/static/chunks/'+f+'">').join('');
const {readFile,writeFile}=await import('node:fs/promises');
const menu=resolve(out,'menu.html');await writeFile(menu,(await readFile(menu,'utf8')).replace('<!--STYLES-->',styles));
