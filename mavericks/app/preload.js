// Verbindet die Oberfläche mit der App. Sie ruft genau so wie in der großen Version.
const {ipcRenderer}=require('electron')
window.webkit={messageHandlers:{app:{postMessage:d=>ipcRenderer.send('app',d)}}}
window.externBrowser=true
// Was Chromium 66 noch nicht kann
const add=(o,k,f)=>{if(!o[k])Object.defineProperty(o,k,{value:f,writable:true,configurable:true})}
for(const P of [Array.prototype,String.prototype])add(P,'at',function(n){n=Math.trunc(n)||0;return this[n<0?this.length+n:n]})
add(Array.prototype,'flat',function(d){d=d===undefined?1:d;return d<1?this.slice():this.reduce((a,x)=>a.concat(Array.isArray(x)?x.flat(d-1):[x]),[])})
add(Array.prototype,'flatMap',function(f,t){return this.map(f,t).flat()})
add(Object,'fromEntries',l=>{const o={};for(const [k,v] of l)o[k]=v;return o})
add(Object,'hasOwn',(o,k)=>Object.prototype.hasOwnProperty.call(o,k))
add(String.prototype,'replaceAll',function(a,b){return a instanceof RegExp?this.replace(a,b):this.split(a).join(typeof b==='function'?b(a):b)})
add(String.prototype,'matchAll',function(r){const s=String(this),o=[];let m;r=new RegExp(r.source,r.flags);while((m=r.exec(s))){o.push(m);if(m[0]==='')r.lastIndex++}return o[Symbol.iterator]()})
add(Promise,'allSettled',l=>Promise.all([...l].map(p=>Promise.resolve(p).then(value=>({status:'fulfilled',value}),reason=>({status:'rejected',reason})))))
for(const P of [Element.prototype,Document.prototype,DocumentFragment.prototype])add(P,'replaceChildren',function(...n){while(this.firstChild)this.removeChild(this.firstChild);this.append(...n)})
addEventListener('DOMContentLoaded',()=>{
 document.body.dataset.style=new URLSearchParams(location.search).get('style')||'xp'
 const t=document.getElementById('titlebar');for(const k of ['mouseover','mouseout'])t.addEventListener(k,e=>t.classList.toggle('heiss',k==='mouseover'&&!!e.target.closest('button')))
 const mark=()=>{for(const l of document.querySelectorAll('#page .styles label'))l.classList.toggle('gewaehlt',!!l.querySelector(':checked'))}
 document.addEventListener('change',mark);new MutationObserver(mark).observe(document.getElementById('page'),{childList:true,subtree:true})
})
