import {contextBridge,ipcRenderer} from 'electron'
const api={
 getSettings:()=>ipcRenderer.invoke('settings:get'),
 saveSettings:(payload:unknown)=>ipcRenderer.invoke('settings:save',payload),
 listProviders:()=>ipcRenderer.invoke('providers:list'),
 sendMessage:(payload:unknown)=>ipcRenderer.invoke('assistant:send',payload),
 listConversations:()=>ipcRenderer.invoke('conversations:list'),
 getConversation:(id:string)=>ipcRenderer.invoke('conversations:get',id),
 saveConversation:(payload:unknown)=>ipcRenderer.invoke('conversations:save',payload),
 deleteConversation:(id:string)=>ipcRenderer.invoke('conversations:delete',id),
 clearConversations:()=>ipcRenderer.invoke('conversations:clear')
}
contextBridge.exposeInMainWorld('vesper',api)
