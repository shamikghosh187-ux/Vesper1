import type {KeyboardEvent} from 'react'
import {Mic,MicOff,Send,Square} from 'lucide-react'
interface Props{value:string;onChange(value:string):void;onSend():void;onMic():void;onStop():void;listening:boolean;busy:boolean}
export default function Composer({value,onChange,onSend,onMic,onStop,listening,busy}:Props){
 function keyDown(event:KeyboardEvent<HTMLTextAreaElement>){if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();onSend()}}
 return <div className="composer"><button className={'mic '+(listening?'listening':'')} onClick={onMic} title={listening?'Stop listening':'Start voice input'}>{listening?<MicOff/>:<Mic/>}</button><textarea rows={1} value={value} placeholder={listening?'Listening…':'Message Vesper…'} onChange={e=>onChange(e.target.value)} onKeyDown={keyDown}/>{busy?<button className="send stop" onClick={onStop}><Square size={15}/></button>:<button className="send" disabled={!value.trim()} onClick={onSend}><Send size={17}/></button>}</div>
}
