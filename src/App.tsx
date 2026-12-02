import {useCallback,useEffect,useMemo,useRef,useState} from 'react'
import {AudioLines,Settings2,Sparkles,Volume2} from 'lucide-react'
import ChatMessage from './components/ChatMessage'
import Composer from './components/Composer'
import SettingsDialog from './components/SettingsDialog'
import Sidebar from './components/Sidebar'
import {createConversationTitle,makeMessage} from './lib/chat/title'
import {mergeProviderSettings} from './lib/providers/catalog'
import {runLocalCommand} from './lib/assistant/local-commands'
import {VoiceController} from './lib/voice/voice-controller'
import type {ChatMessage as Message,Conversation,VesperSettings} from './types/vesper'

const defaults:VesperSettings={
 providers:mergeProviderSettings([]),
 activeProviderId:'openai',
 systemPrompt:'You are Vesper, a clear, capable, friendly desktop voice assistant. Be concise by default and explain complex topics carefully.',
 speech:{enabled:true,rate:1,pitch:1,language:'en-US'}
}

export default function App(){
 const[settings,setSettings]=useState(defaults)
 const[conversations,setConversations]=useState<Conversation[]>([])
 const[activeId,setActiveId]=useState<string|null>(null)
 const[messages,setMessages]=useState<Message[]>([])
 const[draft,setDraft]=useState('')
 const[settingsOpen,setSettingsOpen]=useState(false)
 const[busy,setBusy]=useState(false)
 const[listening,setListening]=useState(false)
 const[status,setStatus]=useState('Ready when you are')
 const voice=useRef<VoiceController|null>(null)
 const scroll=useRef<HTMLElement|null>(null)
 const provider=useMemo(()=>settings.providers.find(p=>p.id===settings.activeProviderId),[settings])

 useEffect(()=>{
  const controller=new VoiceController({
   onTranscript:setDraft,
   onState:s=>setListening(s==='listening'),
   onError:setStatus
  })
  voice.current=controller
  return()=>{controller.dispose();voice.current=null}
 },[])

 useEffect(()=>{
  let cancelled=false
  Promise.all([window.vesper.getSettings(),window.vesper.listConversations()])
   .then(([stored,history])=>{
    if(cancelled)return
    setSettings({...defaults,...stored,providers:mergeProviderSettings(stored.providers||[])})
    setConversations(history)
    if(history[0]){setActiveId(history[0].id);setMessages(history[0].messages||[])}
   })
   .catch(error=>setStatus(error instanceof Error?error.message:'Could not load local data'))
  return()=>{cancelled=true}
 },[])

 useEffect(()=>{
  scroll.current?.scrollTo({top:scroll.current.scrollHeight,behavior:'smooth'})
 },[messages,busy])

 const persist=useCallback(async(next:Message[],id:string)=>{
  const item=await window.vesper.saveConversation({
   id,
   title:createConversationTitle(next),
   messages:next
  })
  setActiveId(id)
  setConversations(old=>[item,...old.filter(c=>c.id!==id)].sort((a,b)=>b.updatedAt-a.updatedAt))
 },[])

 async function send(text=draft){
  const content=text.trim()
  if(!content||busy)return

  // Handle lightweight commands locally so basic desktop utilities work
  // even when the user has not configured an AI provider or has no network.
  const local=runLocalCommand(content)
  if(local.handled){
   const conversationId=activeId||crypto.randomUUID()
   const next=[...messages,makeMessage('user',content)]
   const complete=[...next,makeMessage('assistant',local.answer||'Command completed.')]
   setMessages(complete)
   setDraft('')
   try{
    await persist(complete,conversationId)
    setStatus('Handled locally · no API request')
    if(settings.speech.enabled)voice.current?.speak(local.answer||'Command completed.',settings.speech)
   }catch(error){
    setStatus(error instanceof Error?error.message:'Could not save this conversation')
   }
   return
  }

  if(!provider||(!provider.hasKey&&!provider.apiKey)){
   setSettingsOpen(true)
   setStatus('Add an API key for your selected provider')
   return
  }

  const conversationId=activeId||crypto.randomUUID()
  const next=[...messages,makeMessage('user',content)]
  setMessages(next)
  setDraft('')
  setBusy(true)
  setStatus('Vesper is thinking…')

  try{
   const result=await window.vesper.sendMessage({
    providerId:provider.id,
    systemPrompt:settings.systemPrompt,
    messages:next.slice(-30).map(m=>({role:m.role,content:m.content}))
   })
   const complete=[...next,makeMessage('assistant',result.answer)]
   setMessages(complete)
   await persist(complete,conversationId)
   if(settings.speech.enabled)voice.current?.speak(result.answer,settings.speech)
   setStatus(provider.name+' · '+result.model)
  }catch(error){
   const detail=error instanceof Error?error.message:'Please try again.'
   const complete=[...next,makeMessage('assistant','I could not complete that request. '+detail)]
   setMessages(complete)
   try{await persist(complete,conversationId)}catch{/* Keep the visible error even if local storage is unavailable. */}
   setStatus('Connection issue')
  }finally{
   setBusy(false)
  }
 }

 function newConversation(){
  voice.current?.cancelSpeech()
  setActiveId(null)
  setMessages([])
  setDraft('')
  setStatus('New conversation')
 }

 async function selectConversation(id:string){
  try{
   const item=await window.vesper.getConversation(id)
   if(item){
    setActiveId(id)
    setMessages(item.messages||[])
    setStatus('Conversation opened')
   }
  }catch(error){
   setStatus(error instanceof Error?error.message:'Could not open conversation')
  }
 }

 async function deleteConversation(id:string){
  try{
   await window.vesper.deleteConversation(id)
   setConversations(old=>old.filter(c=>c.id!==id))
   if(activeId===id)newConversation()
  }catch(error){
   setStatus(error instanceof Error?error.message:'Could not delete conversation')
  }
 }

 async function saveSettings(next:VesperSettings){
  try{
   await window.vesper.saveSettings(next)
   const stored=await window.vesper.getSettings()
   setSettings({...defaults,...stored,providers:mergeProviderSettings(stored.providers||[])})
   setSettingsOpen(false)
   setStatus('Settings saved securely')
  }catch(error){
   setStatus(error instanceof Error?error.message:'Settings could not be saved')
  }
 }

 function microphone(){
  if(listening)voice.current?.stopRecognition()
  else voice.current?.startRecognition(settings.speech.language)
 }

 return <div className="shell">
  <Sidebar
   conversations={conversations}
   activeId={activeId}
   onNew={newConversation}
   onSelect={id=>void selectConversation(id)}
   onDelete={id=>void deleteConversation(id)}
   onSettings={()=>setSettingsOpen(true)}
  />
  <main>
   <header>
    <span>Workspace <i>/</i> <b>Assistant</b></span>
    <div className="local"><i/> LOCAL SESSION <button onClick={()=>setSettingsOpen(true)}><Settings2 size={18}/></button></div>
   </header>
   <section className="chat" ref={scroll}>
    {messages.length===0
     ?<div className="welcome">
       <div className="orb"><AudioLines size={38}/></div>
       <label>● &nbsp; YOUR DESKTOP, IN CONVERSATION</label>
       <h1>What can I help<br/><em>you think through?</em></h1>
       <p>Talk naturally. Ask anything. Vesper is ready to listen, reason and respond.</p>
       <div className="ideas">
        <button onClick={()=>void send('Help me plan my day and prioritise my tasks.')}><Sparkles size={16}/><span><b>Plan my day</b><small>Turn a busy day into a clear plan</small></span></button>
        <button onClick={()=>void send('Explain a difficult concept step by step.')}><AudioLines size={16}/><span><b>Explain something</b><small>Break down a complex idea</small></span></button>
       </div>
       <div className="local-hints"><span>/help</span><span>/time</span><span>/date</span><span>/calc 12 * (4 + 3)</span></div>
      </div>
     :<div className="messages">
       {messages.map(message=><ChatMessage key={message.id} message={message} onSpeak={speak}/>)}
       {busy&&<div className="thinking">● &nbsp; Vesper is thinking…</div>}
      </div>}
   </section>
   <footer>
    <Composer
     value={draft}
     onChange={setDraft}
     onSend={()=>void send()}
     onMic={microphone}
     onStop={()=>voice.current?.cancelSpeech()}
     listening={listening}
     busy={busy}
    />
    <div className="foot-meta">
     <span>● &nbsp;{status}</span>
     <span>{provider?.name||'No provider'} · {provider?.model||'Select a model'} <button onClick={()=>setSettings(old=>({...old,speech:{...old.speech,enabled:!old.speech.enabled}}))}><Volume2 size={14}/> Voice {settings.speech.enabled?'on':'off'}</button></span>
    </div>
   </footer>
  </main>
  <SettingsDialog open={settingsOpen} settings={settings} onClose={()=>setSettingsOpen(false)} onSave={saveSettings}/>
 </div>
}
