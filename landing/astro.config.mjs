import {defineConfig} from 'astro/config';
export default defineConfig({output:'static',base:'/landing',outDir:'../public/landing',publicDir:'./public',build:{format:'file'},vite:{build:{target:'es2022'}}});
