import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { encodeCompactSearchIndex } from './src/lib/curated-search';

function compactCuratedSearchPlugin(): Plugin {
  const sourcePath = path.resolve(process.cwd(), 'public/content/search-index.json');
  let cachedMtimeMs = -1;
  let cachedPayload = '';

  const getEncoded = (): string => {
    const stat = fs.statSync(sourcePath);
    if (stat.mtimeMs !== cachedMtimeMs || !cachedPayload) {
      const rawBytes = fs.readFileSync(sourcePath);
      const sha256 = createHash('sha256').update(rawBytes).digest('hex');
      const corpus = JSON.parse(rawBytes.toString('utf8'));
      cachedPayload = JSON.stringify(encodeCompactSearchIndex(corpus, sha256));
      cachedMtimeMs = stat.mtimeMs;
    }
    return cachedPayload;
  };

  return {
    name: 'hsr-compact-curated-search',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = req.url?.split('?')[0] ?? '';
        if (pathname === '/assets/curated-search.json' || pathname.endsWith('/assets/curated-search.json')) {
          try {
            const payload = getEncoded();
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
            res.end(payload);
            return;
          } catch (error) {
            next(error);
            return;
          }
        }
        next();
      });
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'assets/curated-search.json',
        source: getEncoded(),
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), compactCuratedSearchPlugin()],
  base: './',
});
