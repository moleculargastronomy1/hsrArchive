import { useEffect, useState } from 'react';
import bundledStatus from '../../public/content-update.json';
import { parseContentUpdateStatus, type ContentUpdateStatus } from '../lib/content-update';

let cachedStatus: ContentUpdateStatus | undefined;
let statusPromise: Promise<ContentUpdateStatus | undefined> | undefined;

function loadContentUpdateStatus(): Promise<ContentUpdateStatus | undefined> {
  if (cachedStatus) return Promise.resolve(cachedStatus);
  if (!statusPromise) {
    const pending = fetch(`${import.meta.env.BASE_URL}content-update.json`, {
      cache: 'no-cache',
    })
      .then((response) => {
        if (!response.ok) throw new Error('Update status unavailable');
        return response.json();
      })
      .then((data: unknown) => {
        const next = parseContentUpdateStatus(data);
        if (next) cachedStatus = next;
        return next;
      })
      .catch(() => {
        if (statusPromise === pending) statusPromise = undefined;
        return undefined;
      });
    statusPromise = pending;
  }
  return statusPromise;
}

export default function useContentUpdateStatus() {
  const [status, setStatus] = useState(
    () => cachedStatus ?? parseContentUpdateStatus(bundledStatus),
  );
  useEffect(() => {
    if (cachedStatus) {
      setStatus(cachedStatus);
      return;
    }
    let active = true;
    loadContentUpdateStatus().then((next) => {
      if (active && next) setStatus(next);
    });
    return () => {
      active = false;
    };
  }, []);
  return status;
}
