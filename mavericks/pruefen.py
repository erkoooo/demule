# Prüft jedes Programm im Ordner gegen das echte 10.9-SDK: Mindestversion, fehlende Bibliotheken, fehlende Funktionen
import os,re,subprocess,sys
sdk,root=sys.argv[1],sys.argv[2]
def sh(*a):return subprocess.run(a,capture_output=True,text=True,errors='replace').stdout
def macho(d):
    for p,_,fs in os.walk(d):
        for f in fs:
            q=os.path.join(p,f)
            if os.path.islink(q) or not os.path.isfile(q):continue
            with open(q,'rb') as h:m=h.read(4)
            if m in(b'\xcf\xfa\xed\xfe',b'\xca\xfe\xba\xbe') and not f.endswith('.class'):yield q
def exports(files):
    s=set()
    for n in range(0,len(files),40):
        for l in sh('nm','-arch','x86_64','-gUj',*files[n:n+40]).splitlines():s.add(l.strip())
    return s
cache='/tmp/sdk109.txt'
if not os.path.exists(cache):open(cache,'w').write('\n'.join(exports(list(macho(sdk)))))
known=set(open(cache).read().split('\n'))
# nm zeigt $ld$-Hinweise nicht als echte Namen
files=list(macho(root));own=exports(files);bad=0
print('SDK',len(known),'Programme',len(files))
for f in files:
    short=os.path.relpath(f,root)
    if 'x86_64' not in sh('lipo','-archs',f):print('  kein x86_64',short);continue
    v=re.findall(r'(?:minos|version) ([\d.]+)',re.sub(r'cmd LC_BUILD_VERSION[\s\S]*?ntools','' ,'') or sh('vtool','-arch','x86_64','-show-build',f))
    libs=[]
    t=sh('otool','-arch','x86_64','-l',f)
    for c,n in re.findall(r'cmd (LC_LOAD_DYLIB|LC_LOAD_WEAK_DYLIB)\n.*\n\s+name (\S+)',t):
        if c=='LC_LOAD_DYLIB' and n.startswith(('/usr/lib','/System')) and not os.path.exists(sdk+n):libs.append(n)
        if n.startswith(('/Library','/opt','/usr/local')):libs.append(n)
    miss=[]
    for l in sh('xcrun','dyld_info','-arch','x86_64','-imports',f).splitlines():
        m=re.match(r'\s+0x[0-9A-Fa-f]+\s+(\S+)(.*)',l)
        if m and 'weak-import' not in m[2] and 'weak-def' not in m[2] and m[1] not in known and m[1] not in own:miss.append(m[1])
    if libs or miss or (v and tuple(map(int,(v[0]+'.0').split('.')[:2]))>(10,9)):
        bad+=1;print('  !',short,'ab',v[:1],'Bibliotheken',libs,'Funktionen',len(miss),miss[:14])
print('in Ordnung' if not bad else str(bad)+' auffällig')
