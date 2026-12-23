import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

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
    },
  };
}

export default defineConfig({
  root: resolve(import.meta.dirname, 'src'),
  publicDir: false,
  plugins: [react(), viteSingleFile({ removeViteModuleLoader: true }), webRootFiles()],
  server: { proxy: { '/api': { target: stackOrigin, changeOrigin: false } } },
  preview: { proxy: {} },
  build: {
    outDir: resolve(import.meta.dirname, '../dist'),
    emptyOutDir: true,
    target: 'es2020',
    minify: true,
    rolldownOptions: {
      output: {
        banner: reactLicenseBanner,
        comments: { legal: true },
      },
    },
  },
});
