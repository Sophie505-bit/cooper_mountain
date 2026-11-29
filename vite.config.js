import {projectChat} from './scripts/project-chat.mjs';
import tailwind from '@tailwindcss/vite';
import {defineConfig} from 'vite';
export default defineConfig({plugins:[tailwind(),projectChat()],build:{rollupOptions:{output:{inlineDynamicImports:true}}}});

