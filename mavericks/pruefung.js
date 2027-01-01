// Nur beim Selbsttest dabei: gibt den gemeinsamen Test in die Oberfläche
module.exports=({win,app})=>{
 const {ipcMain}=require('electron'),say=(...a)=>process.stdout.write(a.join(' ')+'\n'),w=win.webContents
 w.on('crashed',()=>say('FEHLER Oberfläche abgestürzt'));w.on('did-fail-load',(e,c,t)=>say('FEHLER lädt nicht',c,t));w.on('console-message',(e,l,m,n)=>say('Konsole',l,m,n));app.on('gpu-process-crashed',()=>say('GPU-Prozess abgestürzt'))
 ipcMain.on('app',(e,d)=>{if(d.action==='testlog')say(d.text);if(d.action==='load'){say('geladen');if(process.env.DEMULE_TEST)setTimeout(()=>w.executeJavaScript(process.env.DEMULE_TEST+';0').catch(x=>say('FEHLER',x.message)),300)}})
}
