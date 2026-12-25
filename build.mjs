import {build} from 'esbuild';
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs';
const r=await build({entryPoints:['src/app.ts'],bundle:true,format:'iife',platform:'browser',target:'es2022',write:false,minify:true,legalComments:'inline'});
const js=r.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const notices=['src/vendor/LICENSE',...readdirSync('licenses').sort().map(f=>'licenses/'+f)].map(f=>f+'\n'+readFileSync(f,'utf8')).join('\n\n').replace(/--/g,'—');
const html=readFileSync('index.template.html','utf8').replace('/* BUNDLE */',()=>js).replace('</body>',()=>'<\!--\n'+notices+'\n--></body>');
mkdirSync('dist',{recursive:true});writeFileSync('dist/GIWA-Launchpad-Studio.html',html);
