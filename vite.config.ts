import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

const design = resolve(__dirname, 'design');

/** Файлы корня сайта: иконки из design/icons (кроме ui и head.html) и og.png. */
function rootFiles(): Map<string, string> {
  const icons = join(design, 'icons');
  const files = new Map<string, string>();
  for (const name of readdirSync(icons)) {
    const path = join(icons, name);
    if (name !== 'head.html' && statSync(path).isFile()) files.set(name, path);
  }
  files.set('og.png', join(design, 'img', 'og.png'));
  return files;
}

/** Иконки и теги <head> берутся из репозитория design, в frontend не копируются. */
function designIcons(): Plugin {
  return {
    name: 'design-icons',
    transformIndexHtml: (html) =>
      html.replace('</head>', `${readFileSync(join(design, 'icons', 'head.html'), 'utf8')}</head>`),
    configureServer(server) {
      const files = rootFiles();
      server.middlewares.use((req, res, next) => {
        const path = files.get((req.url ?? '').split('?')[0]?.slice(1) ?? '');
        if (!path) return next();
        res.end(readFileSync(path));
      });
    },
    generateBundle() {
      for (const [fileName, path] of rootFiles()) {
        this.emitFile({ type: 'asset', fileName, source: readFileSync(path) });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), designIcons()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
  },
});
