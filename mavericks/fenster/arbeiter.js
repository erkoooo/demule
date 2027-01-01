import {FiltersEngine,Resources} from '@ghostery/adblocker'
const U='https://ublockorigin.github.io/uAssets/',L=[...['filters','badware','privacy','quick-fixes','unbreak'].map(n=>U+'filters/'+n+'.min.txt'),U+'thirdparties/easylist.txt',U+'thirdparties/easyprivacy.txt','https://easylist.to/easylistgermany/easylistgermany.txt']
;(async()=>{try{
 const t=await Promise.all(L.map(async u=>{const r=await fetch(u);if(!r.ok)throw Error(u);return r.text()}));if(t.some(x=>x.length<2000))throw Error('zu kurz')
 const e=FiltersEngine.parse([...t,await (await fetch('eigene.txt')).text()].join('\n'),{enableCompression:false});e.updateResources(await (await fetch('gegenmittel.json')).text(),'1');const b=e.serialize();postMessage(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))
}catch(x){postMessage(new ArrayBuffer(0))}})()
