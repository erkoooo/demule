// Baut den Fensterteil: Oberfläche, eingebauter Browser und fertige Werbelisten.
// Aufruf: node fenster-bauen.mjs <index.html> <uBlock-Ordner> <Ziel> <logo.png>
import fs from 'fs';import path from 'path';import {pathToFileURL,fileURLToPath} from 'url';import {createRequire} from 'module'
const [,,index,ubo,ziel,logo]=process.argv,hier=path.join(path.dirname(fileURLToPath(import.meta.url)),'fenster')
const need=createRequire(path.join(process.env.MODULE||'.','x.js')),esbuild=need('esbuild'),{FiltersEngine,Request}=need('@ghostery/adblocker')
fs.rmSync(ziel,{recursive:true,force:true});fs.mkdirSync(ziel,{recursive:true})
for(const f of ['manifest.json','start.js','bruecke.js','seiten.js','eigene.txt'])fs.copyFileSync(path.join(hier,f),path.join(ziel,f))
fs.copyFileSync(path.join(hier,'../../ui/entfernen.js'),path.join(ziel,'entfernen.js'))
fs.copyFileSync(logo,path.join(ziel,'logo.png'))
for(const f of ['blocker','arbeiter'])esbuild.buildSync({entryPoints:[path.join(hier,f+'.js')],bundle:true,minify:true,target:'chrome120',outfile:path.join(ziel,f+'.js'),nodePaths:[path.join(process.env.MODULE,'node_modules')],logLevel:'warning'})
// Oberfläche: Apps dürfen kein Skript und keine onclick-Angaben in der Seite haben
let html=fs.readFileSync(index,'utf8').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n?/,'')
const a=html.indexOf('<script>\n')+9,b=html.lastIndexOf('</script></html>');let code=html.slice(a,b),knopf=[]
const kopf=html.slice(0,a-9).replace(/ on([a-z]+)="([^"]*)"/g,(m,e,c)=>{knopf.push([e,c.replace(/&quot;/g,'"').replace(/&amp;/g,'&')]);return ` data-tat${e}="${knopf.length-1}"`})
code+='\n'+knopf.map(([e,c],i)=>`document.querySelector('[data-tat${e}="${i}"]').addEventListener('${e}',function(event){${c}});`).join('\n')
fs.writeFileSync(path.join(ziel,'app.js'),code)
const css='webview.seite{position:fixed;display:flex;background:white}'
fs.writeFileSync(path.join(ziel,'index.html'),kopf.replace('</style>','\n'+css+'</style>')+['config','bruecke','app','blocker','seiten'].map(f=>`<script src="${f}.js"></script>`).join('')+'</html>')
// Gegenmittel und Ersatzdateien von uBlock Origin in die Form des Blockers bringen
const {builtinScriptlets}=await import(pathToFileURL(path.join(ubo,'js/resources/scriptlets.js'))),red=(await import(pathToFileURL(path.join(ubo,'js/redirect-resources.js')))).default
const liste=x=>x===undefined?[]:[].concat(x),typ={'.js':'application/javascript','.gif':'image/gif;base64','.png':'image/png;base64','.mp3':'audio/mpeg;base64','.mp4':'video/mp4;base64','.html':'text/html','.txt':'text/plain','.css':'text/css','.json':'application/json','.xml':'text/xml'}
const gegen={redirects:[],scriptlets:builtinScriptlets.map(s=>({name:s.name,aliases:liste(s.aliases),body:s.fn.toString(),dependencies:liste(s.dependencies),executionWorld:s.world==='ISOLATED'?'ISOLATED':'MAIN',requiresTrust:!!s.requiresTrust}))}
for(const [n,o] of red){const f=path.join(ubo,'web_accessible_resources',n),t=typ[path.extname(n)];if(!fs.existsSync(f)||!t||/click2load/.test(n))continue
 const bin=t.endsWith(';base64'),body=fs.readFileSync(f).toString(bin?'base64':'utf8');if(body)gegen.redirects.push({name:n,aliases:liste(o.alias),body,contentType:t})}
fs.writeFileSync(path.join(ziel,'gegenmittel.json'),JSON.stringify(gegen))
const texte=[];(function such(d){for(const f of fs.readdirSync(d)){const p=path.join(d,f);fs.statSync(p).isDirectory()?such(p):/\.txt$/.test(f)&&!/badlists|public_suffix|eigene/.test(f)&&texte.push(fs.readFileSync(p,'utf8'))}})(path.join(ubo,'assets'))
const e=FiltersEngine.parse([...texte,fs.readFileSync(path.join(hier,'eigene.txt'),'utf8')].join('\n'));if(!e.updateResources(JSON.stringify(gegen),'1'))throw Error('Gegenmittel')
fs.writeFileSync(path.join(ziel,'listen.bin'),e.serialize())
const c=e.getCosmeticsFilters({url:'https://filecrypt.cc/Container/X.html',hostname:'filecrypt.cc',domain:'filecrypt.cc'})
console.log('Listen',texte.length,'Gegenmittel',gegen.scriptlets.length,gegen.redirects.length,'Filecrypt-Skripte',c.scripts.length,'Größe',fs.statSync(path.join(ziel,'listen.bin')).size>>10,'KB')
for(const s of c.scripts)new Function(s)
