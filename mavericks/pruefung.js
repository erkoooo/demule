// Nur beim Selbsttest dabei: gibt den gemeinsamen Test in die Oberfläche
module.exports=({win})=>{const {ipcMain}=require('electron');ipcMain.on('app',(e,d)=>{if(d.action==='testlog')process.stdout.write(d.text+'\n')})
win.webContents.executeJavaScript(process.env.DEMULE_TEST+';0').catch(e=>console.log('FEHLER',e.message))}
