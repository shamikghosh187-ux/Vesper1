import type {ChatMessage} from '../../types/vesper'
const filler=new Set(['hi','hey','hello','okay','ok','thanks','thank you'])
export function createConversationTitle(messages:ChatMessage[]){const first=messages.find(m=>m.role==='user')?.content||'New conversation';const clean=first.replace(/[\n\r\t]+/g,' ').replace(/\s+/g,' ').trim();if(!clean||filler.has(clean.toLowerCase()))return'New conversation';return clean.length>58?clean.slice(0,55).trimEnd()+'…':clean}
export function makeMessage(role:ChatMessage['role'],content:string):ChatMessage{return{id:crypto.randomUUID(),role,content,createdAt:Date.now()}}
