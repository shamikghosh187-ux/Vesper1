export interface VoiceCallbacks{onTranscript(text:string):void;onState(state:'idle'|'listening'|'error'):void;onError(message:string):void}
type RecognitionResult={transcript:string}
type RecognitionEvent={resultIndex:number;results:ArrayLike<ArrayLike<RecognitionResult>&{isFinal?:boolean}>}
type RecognitionInstance={lang:string;interimResults:boolean;continuous:boolean;onstart:(()=>void)|null;onresult:((event:RecognitionEvent)=>void)|null;onerror:((event:{error?:string})=>void)|null;onend:(()=>void)|null;start():void;stop():void;abort():void}
type RecognitionConstructor=new()=>RecognitionInstance
export class VoiceController{
 private recognition:RecognitionInstance|null=null;private callbacks:VoiceCallbacks;private listening=false;private generation=0
 constructor(callbacks:VoiceCallbacks){this.callbacks=callbacks}
 get isListening(){return this.listening}
 startRecognition(language='en-US'){
  const api=window as Window&{SpeechRecognition?:RecognitionConstructor;webkitSpeechRecognition?:RecognitionConstructor},Constructor=api.SpeechRecognition||api.webkitSpeechRecognition
  if(!Constructor){this.callbacks.onError('Speech recognition is unavailable in this runtime. You can type instead.');this.callbacks.onState('error');return false}
  this.stopRecognition();const instance=new Constructor();instance.lang=language;instance.interimResults=true;instance.continuous=false;const generation=++this.generation
  instance.onstart=()=>{if(generation!==this.generation)return;this.listening=true;this.callbacks.onState('listening')}
  instance.onresult=event=>{if(generation!==this.generation)return;let value='';for(let i=event.resultIndex;i<event.results.length;i++)value+=event.results[i][0]?.transcript||'';if(value.trim())this.callbacks.onTranscript(value.trim())}
  instance.onerror=event=>{if(generation!==this.generation)return;this.listening=false;this.callbacks.onState('error');this.callbacks.onError(this.errorMessage(event.error))}
  instance.onend=()=>{if(generation!==this.generation)return;this.listening=false;this.callbacks.onState('idle');this.recognition=null}
  this.recognition=instance;try{instance.start();return true}catch{this.callbacks.onError('Microphone could not start. Check system permissions.');this.callbacks.onState('error');return false}
 }
 stopRecognition(){this.generation++;if(this.recognition){try{this.recognition.stop()}catch{this.recognition.abort()}}this.recognition=null;this.listening=false;this.callbacks.onState('idle')}
 speak(text:string,options:{rate?:number;pitch?:number;language?:string}={}){if(!('speechSynthesis'in window))return false;this.cancelSpeech();const utterance=new SpeechSynthesisUtterance(text);utterance.rate=options.rate??1;utterance.pitch=options.pitch??1;utterance.lang=options.language??'en-US';utterance.onerror=()=>this.callbacks.onError('Speech playback was interrupted.');window.speechSynthesis.speak(utterance);return true}
 cancelSpeech(){if('speechSynthesis'in window)window.speechSynthesis.cancel()}
 dispose(){this.stopRecognition();this.cancelSpeech()}
 private errorMessage(code?:string){const map:Record<string,string>={'not-allowed':'Microphone permission was denied.','no-speech':'No speech was detected.','audio-capture':'No microphone was detected.',network:'Speech recognition needs a network connection.'};return map[code||'']||'Speech recognition stopped unexpectedly.'}
}
