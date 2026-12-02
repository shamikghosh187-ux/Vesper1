export type ProviderKind='openai-compatible'|'anthropic'|'gemini'
export interface ProviderConfig{id:string;name:string;kind:ProviderKind;baseUrl:string;model:string;apiKey:string;enabled:boolean;hasKey?:boolean}
export interface SpeechSettings{enabled:boolean;rate:number;pitch:number;language:string}
export interface VesperSettings{providers:ProviderConfig[];activeProviderId:string|null;systemPrompt:string;speech:SpeechSettings}
export interface ChatMessage{id:string;role:'user'|'assistant';content:string;createdAt:number}
export interface Conversation{id:string;title:string;messages:ChatMessage[];createdAt:number;updatedAt:number}
export interface VesperBridge{
 getSettings():Promise<VesperSettings>;saveSettings(settings:VesperSettings):Promise<unknown>
 listProviders():Promise<Array<Omit<ProviderConfig,'apiKey'>&{hasKey:boolean}>>
 sendMessage(payload:{providerId:string;messages:Array<Pick<ChatMessage,'role'|'content'>>;systemPrompt:string}):Promise<{answer:string;providerId:string;model:string;createdAt:number}>
 listConversations():Promise<Conversation[]>;getConversation(id:string):Promise<Conversation|null>
 saveConversation(conversation:Partial<Conversation>&{id:string}):Promise<Conversation>
 deleteConversation(id:string):Promise<boolean>;clearConversations():Promise<boolean>
}
declare global{interface Window{vesper?:VesperBridge}}
