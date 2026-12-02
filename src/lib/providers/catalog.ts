import type {ProviderConfig} from '../../types/vesper'
export const providerCatalog:ProviderConfig[]=[
{id:'openai',name:'OpenAI',kind:'openai-compatible',baseUrl:'https://api.openai.com/v1',model:'gpt-4o-mini',apiKey:'',enabled:true},
{id:'groq',name:'Groq',kind:'openai-compatible',baseUrl:'https://api.groq.com/openai/v1',model:'llama-3.3-70b-versatile',apiKey:'',enabled:true},
{id:'xai',name:'xAI',kind:'openai-compatible',baseUrl:'https://api.x.ai/v1',model:'grok-2-latest',apiKey:'',enabled:true},
{id:'deepseek',name:'DeepSeek',kind:'openai-compatible',baseUrl:'https://api.deepseek.com/v1',model:'deepseek-chat',apiKey:'',enabled:true},
{id:'mistral',name:'Mistral',kind:'openai-compatible',baseUrl:'https://api.mistral.ai/v1',model:'mistral-small-latest',apiKey:'',enabled:true},
{id:'openrouter',name:'OpenRouter',kind:'openai-compatible',baseUrl:'https://openrouter.ai/api/v1',model:'openai/gpt-4o-mini',apiKey:'',enabled:true},
{id:'anthropic',name:'Anthropic',kind:'anthropic',baseUrl:'https://api.anthropic.com',model:'claude-3-5-sonnet-latest',apiKey:'',enabled:true},
{id:'gemini',name:'Google Gemini',kind:'gemini',baseUrl:'https://generativelanguage.googleapis.com',model:'gemini-2.0-flash',apiKey:'',enabled:true}
]
export function mergeProviderSettings(saved:ProviderConfig[]){const base=providerCatalog.map(d=>{const old=saved.find(p=>p.id===d.id);return old?{...d,...old,apiKey:''}:d});return base.concat(saved.filter(p=>!providerCatalog.some(d=>d.id===p.id)).map(p=>({...p,apiKey:''})))}
