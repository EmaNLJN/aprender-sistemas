import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { KERNEL_KIT_FILE, kernelKitArchive } from '../tools/content/kernel-kit.ts';

const reactLicense = readFileSync(
  resolve(import.meta.dirname, '../node_modules/react/LICENSE'),
  'utf8',
);
const reactLicenseBanner = `/*! React, ReactDOM and Scheduler\n${reactLicense.trim()}\n*/`;

const stackOrigin = `http://127.0.0.1:${process.env.TALLER_PORT ?? '8080'}`;
const NOTICES = ['EDITOR-LICENSES.txt', 'THIRD-PARTY-NOTICES.txt'];

function webRootFiles(): Plugin {
  return {
    name: 'taller-web-root-files',
    generateBundle() {
      for (const notice of NOTICES) {
        const source = readFileSync(resolve(import.meta.dirname, notice));
        this.emitFile({ type: 'asset', fileName: notice, source });
      }
      this.emitFile({ type: 'asset', fileName: KERNEL_KIT_FILE, source: kernelKitArchive() });
    },
  };
}

export default defineConfig({
  root: resolve(import.meta.dirname, 'src'),
  publicDir: false,
  plugins: [react(), webRootFiles()],
  html: { cspNonce: '__CSP_NONCE__' },
  server: { proxy: { '/api': { target: stackOrigin, changeOrigin: false } } },
  preview: { proxy: {} },
  build: {
    outDir: resolve(import.meta.dirname, '../dist'),
    emptyOutDir: true,
    target: 'es2020',
    minify: true,
    cssCodeSplit: false,
    rolldownOptions: {
      output: {
        banner: (chunk) => (chunk.isEntry ? reactLicenseBanner : ''),
        comments: { legal: true },
      },
    },
  },
});
