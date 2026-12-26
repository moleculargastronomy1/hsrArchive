import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { encodeCompactSearchIndex } from './src/lib/curated-search';
import { slimChapterPayload } from './src/lib/slim-chapter';

function isSlimmableChapterFile(name: string): boolean {
  return (
    /^[A-Za-z0-9_-]+\.json$/.test(name) &&
    name !== 'search-index.json' &&
    !name.startsWith('codex-') &&
    !name.startsWith('books-')
  );
}

function hashSource(source: string): string {
  return createHash('sha256').update(source).digest('hex').slice(0, 16);
}

function compactCuratedSearchPlugin(): Plugin {
  const contentDir = path.resolve(process.cwd(), 'public/content');
  const sourcePath = path.join(contentDir, 'search-index.json');
  let cachedMtimeMs = -1;
  let cachedPayload = '';
  const chapterCache = new Map<string, { mtimeMs: number; payload: string }>();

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

  const getSlimChapter = (name: string): string | undefined => {
    if (!isSlimmableChapterFile(name)) return undefined;
    const filePath = path.join(contentDir, name);
    if (!fs.existsSync(filePath)) return undefined;
    const stat = fs.statSync(filePath);
    const cached = chapterCache.get(name);
    if (cached && cached.mtimeMs === stat.mtimeMs) return cached.payload;
    const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (data?.schema !== 'hsr-dialogue.v1' || !Array.isArray(data.rows)) return undefined;
    const payload = JSON.stringify(slimChapterPayload(data, hashSource));
    chapterCache.set(name, { mtimeMs: stat.mtimeMs, payload });
    return payload;
  };

  return {
    name: 'hsr-compact-curated-search',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const pathname = req.url?.split('?')[0] ?? '';
        if (
          pathname === '/assets/curated-search.json' ||
          pathname.endsWith('/assets/curated-search.json')
        ) {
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
        const chapterMatch = pathname.match(/(?:^|\/)assets\/chapters\/([A-Za-z0-9_-]+\.json)$/);
        if (chapterMatch) {
          try {
            const payload = getSlimChapter(chapterMatch[1]);
            if (payload !== undefined) {
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.setHeader('Cache-Control', 'no-cache');
              res.end(payload);
              return;
            }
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
      for (const name of fs.readdirSync(contentDir).sort()) {
        const payload = getSlimChapter(name);
        if (payload === undefined) continue;
        this.emitFile({
          type: 'asset',
          fileName: `assets/chapters/${name}`,
          source: payload,
        });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), compactCuratedSearchPlugin()],
  base: './',
});
