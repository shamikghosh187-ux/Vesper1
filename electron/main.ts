import {app,BrowserWindow,ipcMain,safeStorage} from 'electron'
import {join} from 'node:path'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
let win:BrowserWindow|null=null
type Provider={id:string;name:string;kind:'openai'|'anthropic'|'gemini';baseUrl:string;model:string;apiKey:string}
const file=()=>join(app.getPath('userData'),'secure','providers.json')
async function readProviders():Promise<Provider[]>{try{const rows=JSON.parse(await readFile(file(),'utf8'));return rows.map((p:any)=>({...p,apiKey:safeStorage.decryptString(Buffer.from(p.key,'base64'))}))}catch{return []}}
async function saveProviders(rows:Provider[]){if(!safeStorage.isEncryptionAvailable())throw Error('OS secure storage is unavailable; Vesper will not save keys as plain text.');await mkdir(join(app.getPath('userData'),'secure'),{recursive:true});await writeFile(file(),JSON.stringify(rows.map(({apiKey,...p})=>({...p,key:safeStorage.encryptString(apiKey).toString('base64')})),null,2),{mode:0o600})}
const publicRows=(rows:Provider[])=>rows.map(({apiKey,...p})=>({...p,hasKey:!!apiKey}))
async function ask(input:{providerId:string;messages:{role:'user'|'assistant';content:string}[];system:string}){
 const p=(await readProviders()).find(x=>x.id===input.providerId);if(!p)throw Error('Choose a provider in Settings.');if(!p.apiKey)throw Error('Add an API key in Settings.')
 let res:Response;const base=p.baseUrl.replace(/\/$/,'')
 if(p.kind==='anthropic')res=await fetch(base+'/v1/messages',{method:'POST',headers:{'content-type':'application/json','x-api-key':p.apiKey,'anthropic-version':'2023-06-01'},body:JSON.stringify({model:p.model,max_tokens:1400,system:input.system,messages:input.messages})})
 else if(p.kind==='gemini'){const prompt=[{role:'system',content:input.system},...input.messages].map(m=>m.role+': '+m.content).join('\n\n');res=await fetch(base+'/v1beta/models/'+p.model+':generateContent?key='+encodeURIComponent(p.apiKey),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({contents:[{parts:[{text:prompt}]}]})})}
 else res=await fetch(base+'/chat/completions',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+p.apiKey},body:JSON.stringify({model:p.model,messages:[{role:'system',content:input.system},...input.messages],temperature:.7})})
 const data:any=await res.json().catch(()=>({}));if(!res.ok)throw Error(data?.error?.message||data?.message||'Provider request failed ('+res.status+').')
 const answer=p.kind==='anthropic'?data.content?.filter((x:any)=>x.type==='text').map((x:any)=>x.text).join('\n'):p.kind==='gemini'?data.candidates?.[0]?.content?.parts?.map((x:any)=>x.text).join('\n'):data.choices?.[0]?.message?.content
 if(!answer)throw Error('The provider returned an empty response.');return {answer:String(answer)}
}
function createWindow(){win=new BrowserWindow({width:1420,height:900,minWidth:900,minHeight:620,backgroundColor:'#090b10',title:'Vesper',webPreferences:{preload:join(__dirname,'../preload/index.js'),contextIsolation:true,nodeIntegration:false,sandbox:true}});if(!app.isPackaged)win.loadURL('http://localhost:5173');else win.loadFile(join(__dirname,'../renderer/index.html'))}
app.whenReady().then(()=>{ipcMain.handle('providers:list',async()=>publicRows(await readProviders()));ipcMain.handle('providers:save',async(_e,rows:Provider[])=>{const old=await readProviders();const merged=rows.map(p=>({...p,apiKey:p.apiKey||old.find(x=>x.id===p.id)?.apiKey||''}));await saveProviders(merged);return publicRows(merged)});ipcMain.handle('assistant:send',(_e,payload)=>ask(payload));createWindow();app.on('activate',()=>{if(!BrowserWindow.getAllWindows().length)createWindow()})})
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit()})