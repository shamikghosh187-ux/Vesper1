import { app, BrowserWindow, ipcMain, shell } from 'electron'
import { join } from 'node:path'
import { getSettings, listPublicProviders, saveSettings } from './services/config-store'
import { sendToProvider } from './services/provider-service'
import { clearConversations, deleteConversation, getConversation, listConversations, saveConversation } from './services/conversation-store'
let mainWindow:BrowserWindow|null=null
const development=!app.isPackaged
function createWindow(){
 mainWindow=new BrowserWindow({width:1440,height:920,minWidth:980,minHeight:680,backgroundColor:'#090b10',title:'Vesper',show:false,webPreferences:{preload:join(__dirname,'../preload/index.js'),contextIsolation:true,nodeIntegration:false,sandbox:true}})
 mainWindow.once('ready-to-show',()=>mainWindow?.show())
 mainWindow.webContents.setWindowOpenHandler(({url})=>{if(url.startsWith('https://'))void shell.openExternal(url);return{action:'deny'}})
 if(development)void mainWindow.loadURL('http://localhost:5173');else void mainWindow.loadFile(join(__dirname,'../renderer/index.html'))
 mainWindow.on('closed',()=>{mainWindow=null})
}
function registerHandlers(){
 ipcMain.handle('settings:get',async()=>{const settings=await getSettings();return{...settings,providers:settings.providers.map(({apiKey,...provider})=>({...provider,hasKey:Boolean(apiKey)}))}})
 ipcMain.handle('settings:save',(_event,payload)=>saveSettings(payload))
 ipcMain.handle('providers:list',()=>listPublicProviders())
 ipcMain.handle('assistant:send',(_event,payload)=>sendToProvider(payload))
 ipcMain.handle('conversations:list',()=>listConversations())
 ipcMain.handle('conversations:get',(_event,id:string)=>getConversation(String(id)))
 ipcMain.handle('conversations:save',(_event,payload)=>saveConversation(payload))
 ipcMain.handle('conversations:delete',(_event,id:string)=>deleteConversation(String(id)))
 ipcMain.handle('conversations:clear',()=>clearConversations())
}
app.whenReady().then(()=>{registerHandlers();createWindow();app.on('activate',()=>{if(BrowserWindow.getAllWindows().length===0)createWindow()})})
app.on('window-all-closed',()=>{if(process.platform!=='darwin')app.quit()})
app.on('before-quit',()=>{mainWindow=null})
