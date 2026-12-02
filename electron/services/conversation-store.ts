import { app } from 'electron'
import { mkdir,readFile,rename,writeFile } from 'node:fs/promises'
import { dirname,join } from 'node:path'
export interface ConversationMessage{id:string;role:'user'|'assistant';content:string;createdAt:number}
export interface Conversation{id:string;title:string;messages:ConversationMessage[];createdAt:number;updatedAt:number}
const file=()=>join(app.getPath('userData'),'conversations-v1.json')
async function readAll():Promise<Conversation[]>{try{const data=JSON.parse(await readFile(file(),'utf8'));return Array.isArray(data)?data:[]}catch{return[]}}
async function writeAll(items:Conversation[]){const path=file();await mkdir(dirname(path),{recursive:true});const temp=path+'.tmp';await writeFile(temp,JSON.stringify(items,null,2),{encoding:'utf8',mode:0o600});await rename(temp,path)}
const text=(v:unknown,max=30000)=>String(v??'').trim().slice(0,max)
export async function listConversations(){return(await readAll()).sort((a,b)=>b.updatedAt-a.updatedAt)}
export async function getConversation(id:string){return(await readAll()).find(c=>c.id===id)||null}
export async function saveConversation(input:Partial<Conversation>&{id:string}){const items=await readAll(),now=Date.now(),index=items.findIndex(c=>c.id===input.id),old=index>=0?items[index]:null;const messages=Array.isArray(input.messages)?input.messages.slice(-250).map(m=>({id:text(m.id,100)||crypto.randomUUID(),role:m.role==='assistant'?'assistant' as const:'user' as const,content:text(m.content),createdAt:Number(m.createdAt)||now})):old?.messages||[];const first=messages.find(m=>m.role==='user')?.content||'New conversation';const item:Conversation={id:text(input.id,100),title:text(input.title,90)||first.slice(0,64),messages,createdAt:old?.createdAt||Number(input.createdAt)||now,updatedAt:now};if(index>=0)items[index]=item;else items.push(item);await writeAll(items);return item}
export async function deleteConversation(id:string){await writeAll((await readAll()).filter(c=>c.id!==id));return true}
export async function clearConversations(){await writeAll([]);return true}
