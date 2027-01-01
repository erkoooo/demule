// Filterlisten (EasyList-Format) in Regeln für den eingebauten WebKit-Blocker umwandeln.
// Läuft beim Bauen in Node und später in der App, wenn die Listen aufgefrischt werden.
function blockRules(text){
 const TYPES={script:'script',image:'image',stylesheet:'style-sheet',font:'font',media:'media',xmlhttprequest:'raw',websocket:'raw',other:'raw',ping:'raw',object:'raw',popup:'popup'}
 const ALL=['image','style-sheet','script','font','raw','svg-document','media','popup']
 const css=[],show=[],net=[],allow=[],generic=new Map(),except=new Map()
 const ascii=s=>/^[\x21-\x7e]+$/.test(s),host=s=>/^[a-z0-9.-]+$/.test(s)
 const pattern=f=>{
  let a='',z='';if(f.startsWith('||')){a='^[^:]+:(//)?([^/?#]+\\.)?';f=f.slice(2)}else if(f.startsWith('|')){a='^';f=f.slice(1)}
  if(f.endsWith('|')){z='$';f=f.slice(0,-1)}
  f=f.replace(/^\*+|\*+$/g,'');if(f.endsWith('^')){f=f.slice(0,-1);z='[^a-zA-Z0-9_.%-]'}
  if(f.length<3)return null
  return a+f.replace(/[.+?${}()|[\]\\]/g,'\\$&').replace(/\^/g,'[^a-zA-Z0-9_.%-]').replace(/\*+/g,'.*')+z
 }
 for(let line of text.split('\n')){
  line=line.trim();if(!line||line[0]==='!'||line[0]==='[')continue
  const hide=line.match(/^([^#]*?)(#@?#)(.+)$/)
  if(hide){
   const [,doms,op,sel]=hide
   if(/:-abp-|:has-text|:contains|:matches|:xpath|:upward|:style\(|:remove\(|:nth-ancestor|^\+js/.test(sel)||/[^\x20-\x7e]/.test(sel))continue
   const list=doms?doms.toLowerCase().split(','):[],yes=list.filter(d=>d&&d[0]!=='~'&&host(d)),no=list.filter(d=>d[0]==='~').map(d=>d.slice(1)).filter(host)
   if(op==='#@#'){if(yes.length)except.set(sel,[...(except.get(sel)||[]),...yes]);continue}
   if(list.length&&!yes.length&&!no.length)continue
   if(yes.length)css.push([sel,yes]);else generic.set(sel,[...(generic.get(sel)||[]),...no])
   continue
  }
  if(/#[?$%]/.test(line)||line.startsWith('/')&&/\/(\$|$)/.test(line))continue
  const ok=line.startsWith('@@');let f=ok?line.slice(2):line,opts=''
  const at=f.lastIndexOf('$');if(at>=0&&/^[~a-z0-9=,|._*-]+$/i.test(f.slice(at+1))){opts=f.slice(at+1);f=f.slice(0,at)}
  const t={},types=[],not=[];let skip=false,page=false,frames=false
  for(const o of opts?opts.split(','):[]){
   if(o==='third-party'||o==='3p')t['load-type']=['third-party'];else if(o==='~third-party'||o==='1p')t['load-type']=['first-party']
   else if(o.startsWith('domain=')){
    const d=o.slice(7).toLowerCase().split('|'),y=d.filter(x=>x[0]!=='~'&&host(x)),n=d.filter(x=>x[0]==='~').map(x=>x.slice(1)).filter(host)
    if(y.length)t['if-domain']=y.map(x=>'*'+x);else if(n.length)t['unless-domain']=n.map(x=>'*'+x);else skip=true
   }
   else if(o==='subdocument')frames=true
   else if(TYPES[o])types.push(TYPES[o]);else if(o[0]==='~'&&TYPES[o.slice(1)])not.push(TYPES[o.slice(1)])
   else if(o==='match-case')t['url-filter-is-case-sensitive']=true
   else if(ok&&['elemhide','generichide','document'].includes(o))page=true
   else if(o!=='~subdocument')skip=true
  }
  if(skip||f&&!ascii(f))continue
  if(page){
   const m=f.match(/^\|\|([a-z0-9.-]+)\^?$/);const d=m?['*'+m[1]]:t['if-domain'];if(d)show.push({trigger:{'url-filter':'.*','if-domain':d},action:{type:'ignore-previous-rules'}})
   continue
  }
  const p=f.replace(/^\*+$/,'')?pattern(f):t['if-domain']?'.*':null;if(!p)continue
  const action={type:ok?'ignore-previous-rules':'block'},to=ok?allow:net,base={'url-filter':p,...t}
  if(types.length||!frames)to.push({trigger:{...base,'resource-type':[...new Set(types.length?types:ALL.filter(x=>!not.includes(x)))]},action})
  if(frames||!types.length&&!/~subdocument/.test(opts))to.push({trigger:{...base,'resource-type':['document'],'load-context':['child-frame']},action})
 }
 const none=sel=>({type:'css-display-none',selector:sel}),looks=[]
 for(const [sel,no] of generic){const n=[...new Set([...no,...(except.get(sel)||[])])];looks.push({trigger:{'url-filter':'.*',...(n.length?{'unless-domain':n.map(d=>'*'+d)}:{})},action:none(sel)})}
 for(const [sel,d] of css)looks.push({trigger:{'url-filter':'.*','if-domain':d.map(x=>'*'+x)},action:none(sel)})
 return {optik:[...looks,...show],netz:[...net,...allow]}
}
// Je Liste höchstens 140000 Regeln; Ausnahmen müssen in derselben Liste wie ihre Sperren stehen.
function blockLists(texts){
 const out={}
 texts.forEach((t,n)=>{const r=blockRules(t);for(const k in r){const good=r[k].filter(x=>x.action.type!=='ignore-previous-rules'),free=r[k].filter(x=>x.action.type==='ignore-previous-rules');if(good.length)out[k+n]=JSON.stringify([...good.slice(0,145000-free.length),...free])}})
 return out
}
if(typeof module!=='undefined')module.exports={blockRules,blockLists}
