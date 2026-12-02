import { defineConfig, externalizeDepsPlugin } from 'electron-vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'node:path'
export default defineConfig({
 main:{plugins:[externalizeDepsPlugin()],build:{outDir:'out/main',rollupOptions:{input:{index:resolve('electron/main.ts')}}}},
 preload:{plugins:[externalizeDepsPlugin()],build:{outDir:'out/preload',rollupOptions:{input:{index:resolve('electron/preload.ts')}}}},
 renderer:{plugins:[react()],build:{outDir:'out/renderer'}}
})