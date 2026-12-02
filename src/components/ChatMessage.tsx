import {useState} from 'react'
import {AudioLines,Check,Copy,Volume2} from 'lucide-react'
import type {ChatMessage as Message} from '../types/vesper'
export default function ChatMessage({message,onSpeak}:{message:Message;onSpeak(text:string):void}){
 const[copied,setCopied]=useState(false),assistant=message.role==='assistant'
 async function copy(){try{await navigator.clipboard.writeText(message.content);setCopied(true);window.setTimeout(()=>setCopied(false),1400)}catch{setCopied(false)}}
 return <article className={'message '+message.role}><div className="msg-icon">{assistant?<AudioLines size={16}/>: 'Y'}</div><div className="message-content"><b>{assistant?'Vesper':'You'}</b><p>{message.content}</p><div className="message-actions"><button onClick={copy}>{copied?<Check size={13}/>:<Copy size={13}/>} {copied?'Copied':'Copy'}</button>{assistant&&<button onClick={()=>onSpeak(message.content)}><Volume2 size={13}/> Read aloud</button>}</div></div></article>
}
