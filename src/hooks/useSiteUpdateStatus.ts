import { useEffect, useState } from 'react';
import bundledStatus from '../../public/site-update.json';
import { parseSiteUpdateStatus, type SiteUpdateStatus } from '../lib/content-update';

let cachedStatus: SiteUpdateStatus | undefined;
let statusPromise: Promise<SiteUpdateStatus | undefined> | undefined;

function loadSiteUpdateStatus(): Promise<SiteUpdateStatus | undefined> {
  if (cachedStatus) return Promise.resolve(cachedStatus);
  if (!statusPromise) {
    const pending = fetch(`${import.meta.env.BASE_URL}site-update.json`, {
      cache: 'no-cache',
    })
      .then((response) => {
        if (!response.ok) throw new Error('Site update status unavailable');
        return response.json();
      })
      .then((data: unknown) => {
        const next = parseSiteUpdateStatus(data);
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

export default function useSiteUpdateStatus() {
  const [status, setStatus] = useState(() => cachedStatus ?? parseSiteUpdateStatus(bundledStatus));
  useEffect(() => {
    if (cachedStatus) {
      setStatus(cachedStatus);
      return;
    }
    let active = true;
    loadSiteUpdateStatus().then((next) => {
      if (active && next) setStatus(next);
    });
    return () => {
      active = false;
    };
  }, []);
  return status;
}
