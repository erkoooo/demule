// Dieselbe Oberfläche, übersetzt für das Chromium 66 in Electron 3
const fs=require('fs'),path=require('path'),esbuild=require('esbuild'),postcss=require('postcss')
const [,,from,to]=process.argv;let html=fs.readFileSync(from,'utf8')
const cut=(a,b)=>{const i=html.indexOf(a)+a.length,j=html.lastIndexOf(b);return [i,j,html.slice(i,j)]}
let [i,j,code]=cut('<script>\n','</script></html>')
code=esbuild.transformSync(code,{target:'chrome66',charset:'utf8',loader:'js'}).code
html=html.slice(0,i)+code+html.slice(j)
;[i,j]=[html.indexOf('<style>')+7,html.indexOf('</style>')]
let css=html.slice(i,j).replace(/#titlebar:has\(button:hover\)/g,'#titlebar.heiss').replace(/label:has\(:checked\)/g,'label.gewaehlt').replace(/,?[^,{}]*:has\(:focus-visible\)[^,{]*/g,'').replace(/:focus-visible/g,':focus')
css=css.replace(/:not\(\.mini button\)/g,'').replace(/#top button\{min-width:80px\}/,'#top>button{min-width:80px}').replace(/#top button\{height:20px/,'#top>button{height:20px')
css=esbuild.transformSync(css,{target:'chrome66',loader:'css',charset:'utf8'}).code
const root=postcss.parse(css)
// :is(a,b) ausschreiben
const wide=s=>{const a=s.indexOf(':is(');if(a<0)return [s];let n=1,e=a+4;while(n){if(s[e]==='(')n++;else if(s[e]===')')n--;e++}
 return postcss.list.comma(s.slice(a+4,e-1)).flatMap(x=>wide(s.slice(0,a)+x+s.slice(e)))}
root.walkRules(r=>{if(r.selector.includes(':is('))r.selectors=r.selectors.flatMap(wide)})
let flex=new Set()
root.walkRules(r=>r.walkDecls('display',d=>{if(/flex/.test(d.value))r.selectors.forEach(s=>flex.add(s))}))
root.walkRules(r=>{ // Abstand in flexiblen Zeilen gibt es dort noch nicht
 const g=r.nodes.find(d=>d.prop==='gap');if(!g)return
 const s=r.selectors.filter(x=>flex.has(x));if(!s.length||r.nodes.some(d=>d.prop==='display'&&/grid/.test(d.value)))return
 const col=r.nodes.some(d=>d.prop==='flex-direction'&&/column/.test(d.value)),n=g.value.split(' ').pop()
 r.after(postcss.rule({selector:s.map(x=>x+'>*+*').join(',')}).append({prop:col?'margin-top':'margin-left',value:n}));g.remove()
})
css=root.toString();for(const k of [':is(',':has(',':where(','inset:'])if(css.includes(k))console.log('übrig:',k,css.split(k).length-1)
// Oben ziehen, Knöpfe bleiben Knöpfe
// „Farbe 10% 20%“ kennt es auch nicht: in zwei Haltepunkte teilen
css=css.replace(/([(,]\s*)(#[0-9a-f]{3,8}|transparent|white|black|var\([^)]*\))\s+(-?[\d.]+(?:%|px)?)\s+(-?[\d.]+(?:%|px)?)(?=\s*[,)])/gi,(m,a,c,x,y)=>a+c+' '+x+','+c+' '+y)
css+='\n#bottom:before{margin-right:5px}#titlebar{-webkit-app-region:drag}#titlebar button{-webkit-app-region:no-drag}'
html=html.slice(0,i)+css+html.slice(j)
fs.writeFileSync(to,html)
