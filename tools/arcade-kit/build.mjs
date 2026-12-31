import {build} from 'esbuild'; import fs from 'fs'; import zlib from 'zlib';
const O='../../games/kit/';
await build({entryPoints:['src/kit.js'],bundle:true,minify:true,format:'iife',target:'es2020',outfile:O+'arcade-kit.js',legalComments:'none',banner:{js:'/* Arklon Arcade kit. Includes three.js, MIT, (c) three.js authors; meshoptimizer, MIT, (c) Arseny Kapoulkine */'}});
await build({entryPoints:['src/kit.css'],minify:true,outfile:O+'arcade-kit.css'});
const b=fs.readFileSync(O+'arcade-kit.js'); console.log(b.length,zlib.gzipSync(b).length);
