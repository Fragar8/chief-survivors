import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/** Genera dist/sw.js con l'elenco dei file da salvare offline e una versione legata al loro contenuto. */
function serviceWorker(): Plugin {
  return {
    name: 'chief-service-worker',
    apply: 'build',
    writeBundle({ dir }) {
      const root = dir ?? 'dist';
      const files = readdirSync(root, { recursive: true, withFileTypes: true })
        .filter((e) => e.isFile() && e.name !== 'sw.js' && e.name !== 'index.html')
        .map((e) => relative(root, join(e.parentPath, e.name)).replaceAll('\\', '/'))
        .sort();
      const template = readFileSync('pwa/sw.js', 'utf8');
      const hash = createHash('sha256').update(template);
      for (const f of ['index.html', ...files]) hash.update(f).update(readFileSync(join(root, f)));
      writeFileSync(
        join(root, 'sw.js'),
        template
          .replace('__VERSION__', hash.digest('hex').slice(0, 12))
          .replace('__FILES__', JSON.stringify(['./', ...files])),
      );
    },
  };
}

export default defineConfig({
  base: './',
  server: { port: 5173, strictPort: true },
  build: { chunkSizeWarningLimit: 1600 },
  plugins: [serviceWorker()],
});
