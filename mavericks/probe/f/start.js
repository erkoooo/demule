chrome.app.runtime.onLaunched.addListener(()=>{
 const alt=chrome.app.window.get('deMule');if(alt){alt.show(true);return}
 chrome.app.window.create('index.html',{id:'deMule',frame:'none',innerBounds:{width:1024,height:738,minWidth:856,minHeight:440}})
})
