import { useEffect, useState } from 'react';
import type { SearchText, SearchTextSource, OtherTextFilter } from '../lib/search-text';

interface WorkerResponse {
  token: number;
  count?: number;
  rows?: SearchText[];
  sources?: SearchTextSource[];
  commit?: string;
  error?: string;
  chineseError?: string;
}

// Keep a single persistent worker across route/tab switches so the 400k-row corpus
// and pre-indexed "기타" buckets stay warm in memory instead of reloading on every tab change.
let sharedWorker: Worker | undefined;
let globalToken = 0;
let activeHandler: ((data: WorkerResponse) => void) | undefined;
let activeErrorHandler: (() => void) | undefined;

function ensureWorker(): Worker {
  if (!sharedWorker) {
    const worker = new Worker(new URL('../lib/search-text.worker.ts', import.meta.url), {
      type: 'module',
    });
    worker.onmessage = ({ data }) => {
      activeHandler?.(data);
    };
    worker.onerror = () => {
      const errHandler = activeErrorHandler;
      worker.terminate();
      if (sharedWorker === worker) sharedWorker = undefined;
      errHandler?.();
    };
    sharedWorker = worker;
  }
  return sharedWorker;
}

export function useSearchText(
  enabled: boolean,
  query: string,
  offset: number,
  limit: number,
  filter?: OtherTextFilter,
  chinese = false,
) {
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState<{
    query: string;
    offset: number;
    limit: number;
    count: number;
    rows: SearchText[];
    sources?: SearchTextSource[];
    commit?: string;
    error?: string;
    filter?: OtherTextFilter;
    chinese: boolean;
    chineseError?: string;
  }>();
  useEffect(() => {
    if (!enabled) return;
    const token = ++globalToken;
    const onMessage = (data: WorkerResponse) => {
      if (data.token === token)
        setResult({
          query,
          offset,
          limit,
          count: data.count ?? 0,
          rows: data.rows ?? [],
          sources: data.sources,
          commit: data.commit,
          error: data.error,
          filter,
          chinese,
          chineseError: data.chineseError,
        });
    };
    const onError = () => {
      if (token === globalToken)
        setResult({
          query,
          offset,
          limit,
          count: 0,
          rows: [],
          error: '기타 텍스트 검색을 시작하지 못했습니다.',
          filter,
          chinese,
        });
    };
    activeHandler = onMessage;
    activeErrorHandler = onError;
    try {
      const worker = ensureWorker();
      worker.postMessage({
        token,
        base: new URL(import.meta.env.BASE_URL, location.href).href,
        query,
        offset,
        limit,
        filter,
        chinese,
      });
    } catch {
      onError();
    }
    return () => {
      if (activeHandler === onMessage) activeHandler = undefined;
      if (activeErrorHandler === onError) activeErrorHandler = undefined;
    };
  }, [enabled, query, offset, limit, filter, chinese, retry]);
  const sameQuery =
    enabled && result?.query === query && result.filter === filter && result.chinese === chinese;
  const ready = sameQuery && result.offset === offset && result.limit === limit;
  return {
    count: sameQuery ? result.count : 0,
    rows: ready ? result.rows : [],
    sources: sameQuery ? (result.sources ?? []) : [],
    commit: sameQuery ? result.commit : undefined,
    loading: enabled && !ready,
    error: sameQuery ? result.error : undefined,
    chineseError: sameQuery ? result.chineseError : undefined,
    retry: () => {
      setResult(undefined);
      setRetry((value) => value + 1);
    },
  };
}
