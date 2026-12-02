/// <reference types="vite/client" />
interface Window{vesper:{listProviders:()=>Promise<any[]>;saveProviders:(rows:any[])=>Promise<any[]>;sendMessage:(payload:any)=>Promise<{answer:string}>}}