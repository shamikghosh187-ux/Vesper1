import {useCallback,useEffect,useMemo,useRef,useState} from 'react'
import {Settings2} from 'lucide-react'
import SettingsDialog from './components/SettingsDialog'
import Sidebar from './components/Sidebar'
import VoiceStage,{type VoicePhase} from './components/VoiceStage'
import {makeMessage} from './lib/chat/title'
import {mergeProviderSettings} from './lib/providers/catalog'
import {runLocalCommand} from './lib/assistant/local-commands'
import {VoiceController} from './lib/voice/voice-controller'
import {getVesperBridge,isDesktopRuntime} from './lib/platform/web-bridge'
import type {ChatMessage as Message,Conversation,VesperSettings} from './types/vesper'

const bridge=getVesperBridge()
const desktopRuntime=isDesktopRuntime()

const defaults:VesperSettings={
 providers:mergeProviderSettings([]),
 activeProviderId:'openai',
 systemPrompt:'You are Vesper, a natural, clear and capable voice-first AI assistant. Speak in a conversational way. Keep simple replies brief, avoid markdown formatting, and explain complex topics clearly.',
 speech:{enabled:true,rate:1,pitch:1,language:'en-IN'}
}

export default function App(){
 const[settings,setSettings]=useState(defaults)
 const[conversations,setConversations]=useState<Conversation[]>([])
 const[activeId,setActiveId]=useState<string|null>(null)
 const[messages,setMessages]=useState<Message[]>([])
 const[settingsOpen,setSettingsOpen]=useState(false)
 const[phase,setPhase]=useState<VoicePhase>('ready')
 const[status,setStatus]=useState('Tap the microphone and speak')
 const voice=useRef<VoiceController|null>(null)
 const processing=useRef(false)
 const sendVoiceRef=useRef<(spokenText:string)=>void>(()=>{})
 const provider=useMemo(()=>settings.providers.find(p=>p.id===settings.activeProviderId),[settings])

 const speak=useCallback((text:string)=>{
  voice.current?.speak(text,settings.speech)
 },[settings.speech])

 useEffect(()=>{
  const controller=new VoiceController({
   onTranscript:(text,isFinal)=>{
    if(isFinal&&text.trim())queueMicrotask(()=>sendVoiceRef.current(text))
   },
   onState:state=>{
    if(state==='listening'){
     setPhase('listening')
     setStatus('Microphone is active')
    }else if(state==='error'){
     setPhase('error')
    }else if(!processing.current){
     setPhase('ready')
     setStatus('Tap the microphone and speak')
    }
   },
   onError:message=>{
    setStatus(message)
    setPhase('error')
   },
   onSpeechState:speaking=>{
    if(speaking){
     setPhase('speaking')
     setStatus('Vesper is speaking')
    }else if(!processing.current){
     setPhase('ready')
     setStatus('Ready for your next request')
    }
   }
  })
  voice.current=controller
  return()=>{controller.dispose();voice.current=null}
 },[])

 useEffect(()=>{
  let cancelled=false
  Promise.all([bridge.getSettings(),bridge.listConversations()])
   .then(([stored,history])=>{
    if(cancelled)return
    setSettings({...defaults,...stored,speech:{...defaults.speech,...stored.speech,enabled:true},providers:mergeProviderSettings(stored.providers||[])})
    setConversations(history)
    if(history[0]){
     setActiveId(history[0].id)
     setMessages(history[0].messages||[])
     setStatus('Ready to continue your last conversation')
    }
   })
   .catch(error=>setStatus(error instanceof Error?error.message:'Could not load local settings'))
  return()=>{cancelled=true}
 },[])

 const persist=useCallback(async(next:Message[],id:string)=>{
  const existing=conversations.find(conversation=>conversation.id===id)
  const title=existing?.title||'Voice conversation · '+new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(new Date())
  const item=await bridge.saveConversation({id,title,messages:next})
  setActiveId(id)
  setConversations(old=>[item,...old.filter(c=>c.id!==id)].sort((a,b)=>b.updatedAt-a.updatedAt))
 },[])

 async function sendVoice(spokenText:string){
  const content=spokenText.trim()
  if(!content||processing.current)return
  processing.current=true
  setPhase('thinking')
  setStatus('Thinking through your request')

  const local=runLocalCommand(content)
  if(local.handled){
   const conversationId=activeId||crypto.randomUUID()
   const next=[...messages,makeMessage('user',content)]
   const answer=local.answer||'Done.'
   const complete=[...next,makeMessage('assistant',answer)]
   setMessages(complete)
   try{
    await persist(complete,conversationId)
   }catch(error){
    setStatus(error instanceof Error?error.message:'Conversation could not be saved')
   }
   if(settings.speech.enabled){
    speak(answer)
   }else{
    setPhase('ready')
    setStatus('Ready for your next request')
   }
   processing.current=false
   return
  }

  if(!provider||(!provider.hasKey&&!provider.apiKey)){
   setSettingsOpen(true)
   setStatus('Choose an AI provider and add its API key in Settings')
   speak('Before we begin, please choose an AI provider and add its API key in Settings.')
   processing.current=false
   return
  }

  const conversationId=activeId||crypto.randomUUID()
  const next=[...messages,makeMessage('user',content)]
  setMessages(next)

  try{
   const result=await bridge.sendMessage({
    providerId:provider.id,
    systemPrompt:settings.systemPrompt,
    messages:next.slice(-30).map(message=>({role:message.role,content:message.content}))
   })
   const complete=[...next,makeMessage('assistant',result.answer)]
   setMessages(complete)
   try{
    await persist(complete,conversationId)
   }catch(error){
    setStatus(error instanceof Error?error.message:'Conversation could not be saved')
   }
   if(settings.speech.enabled){
    speak(result.answer)
   }else{
    setPhase('ready')
    setStatus('Ready for your next request')
   }
  }catch(error){
   const detail=error instanceof Error?error.message:'The request could not be completed.'
   setPhase('error')
   setStatus(detail)
   speak('I could not reach your AI provider. Please check the provider settings and your internet connection.')
  }finally{
   processing.current=false
  }
 }

 sendVoiceRef.current=(spokenText:string)=>{void sendVoice(spokenText)}

 function handleVoiceAction(){
  if(phase==='listening'){
   voice.current?.stopRecognition()
   setPhase('ready')
   setStatus('Listening stopped')
   return
  }
  if(phase==='speaking'){
   voice.current?.cancelSpeech()
   setPhase('ready')
   setStatus('Voice response stopped')
   return
  }
  if(phase==='thinking')return

  const started=voice.current?.startRecognition(settings.speech.language)
  if(started){
   setPhase('listening')
   setStatus('Microphone is active')
  }
 }

 function newConversation(){
  voice.current?.stopRecognition()
  voice.current?.cancelSpeech()
  setActiveId(null)
  setMessages([])
  setPhase('ready')
  setStatus('New conversation · tap the microphone to begin')
 }

 async function selectConversation(id:string){
  try{
   const item=await bridge.getConversation(id)
   if(item){
    setActiveId(id)
    setMessages(item.messages||[])
    setPhase('ready')
    setStatus('Conversation context restored · speak to continue')
   }
  }catch(error){
   setStatus(error instanceof Error?error.message:'Could not open conversation')
   setPhase('error')
  }
 }

 async function deleteConversation(id:string){
  try{
   await bridge.deleteConversation(id)
   setConversations(old=>old.filter(item=>item.id!==id))
   if(activeId===id)newConversation()
  }catch(error){
   setStatus(error instanceof Error?error.message:'Could not delete conversation')
   setPhase('error')
  }
 }

 async function saveSettings(next:VesperSettings){
  try{
   const voiceEnabled={...next,speech:{...next.speech,enabled:true}}
   await bridge.saveSettings(voiceEnabled)
   const stored=await bridge.getSettings()
   setSettings({...defaults,...stored,speech:{...stored.speech,enabled:true},providers:mergeProviderSettings(stored.providers||[])})
   setSettingsOpen(false)
   setStatus(desktopRuntime?'Voice settings saved securely':'Voice settings saved in this browser')
   setPhase('ready')
  }catch(error){
   setStatus(error instanceof Error?error.message:'Settings could not be saved')
   setPhase('error')
  }
 }

 return <div className="shell">
  <Sidebar isDesktop={desktopRuntime} conversations={conversations} activeId={activeId} onNew={newConversation} onSelect={id=>void selectConversation(id)} onDelete={id=>void deleteConversation(id)} onSettings={()=>setSettingsOpen(true)}/>
  <main>
   <header>
    <span>Workspace <i>/</i> <b>Voice assistant</b></span>
    <div className="local"><i/> {desktopRuntime?'DESKTOP VOICE':'WEB VOICE'} <button onClick={()=>setSettingsOpen(true)} aria-label="Open settings"><Settings2 size={18}/></button></div>
   </header>
   <section className="voice-workspace">
    <VoiceStage
     phase={phase}
     status={status}
     providerName={provider?.name||''}
     modelName={provider?.model||''}
     onAction={handleVoiceAction}
    />
   </section>
   <footer className="voice-footer">
    <span><i/> {phase==='listening'?'MICROPHONE ACTIVE':phase==='thinking'?'PROCESSING':phase==='speaking'?'SPEAKING':phase==='error'?'CHECK VOICE STATUS':'VOICE SYSTEM READY'}</span>
    <span>VOICE IN <b>·</b> VOICE OUT <b>·</b> NO TEXT INPUT</span>
   </footer>
  </main>
  <SettingsDialog isDesktop={desktopRuntime} open={settingsOpen} settings={settings} onClose={()=>setSettingsOpen(false)} onSave={saveSettings}/>
 </div>
}
