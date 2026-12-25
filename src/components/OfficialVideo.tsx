import { useEffect, useState } from 'react';
import { ArrowUpRight, Play, Youtube } from 'lucide-react';

interface VideoSnapshot {
  checkedAt: string;
  channelUrl: string;
  video: { id: string; title: string; published: string; url: string; isShort: boolean };
}

let cachedSnapshot: VideoSnapshot | undefined;
let snapshotPromise: Promise<VideoSnapshot | undefined> | undefined;

function loadOfficialVideo(): Promise<VideoSnapshot | undefined> {
  if (cachedSnapshot) return Promise.resolve(cachedSnapshot);
  if (!snapshotPromise) {
    const pending = fetch(`${import.meta.env.BASE_URL}official-videos.json`)
      .then((response) => {
        if (!response.ok) throw new Error('Video unavailable');
        return response.json();
      })
      .then((data) => {
        if (/^[\w-]{11}$/.test(data.video?.id) && data.channelId === 'UCH33CJMcI0XZUpIhWRHiUuw') {
          cachedSnapshot = data as VideoSnapshot;
          return cachedSnapshot;
        }
        return undefined;
      })
      .catch(() => {
        if (snapshotPromise === pending) snapshotPromise = undefined;
        return undefined;
      });
    snapshotPromise = pending;
  }
  return snapshotPromise;
}

export default function OfficialVideo({ className = '' }: { className?: string }) {
  const [snapshot, setSnapshot] = useState<VideoSnapshot | undefined>(cachedSnapshot);
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    if (cachedSnapshot) {
      setSnapshot(cachedSnapshot);
      return;
    }
    let active = true;
    loadOfficialVideo().then((data) => {
      if (active && data) setSnapshot(data);
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section className={`official-video ${className}`} aria-label="스타레일 공식 최신 영상">
      <div className="video-heading">
        <Youtube size={17} />
        <span>공식 최신 영상</span>
        <a
          href="https://www.youtube.com/@Honkaistarrail_kr/videos"
          target="_blank"
          rel="noreferrer"
          aria-label="스타레일 공식 유튜브 채널 열기"
        >
          <ArrowUpRight size={15} />
        </a>
      </div>
      {snapshot ? (
        <>
          {playing ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${snapshot.video.id}?autoplay=1`}
              title={snapshot.video.title}
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <button
              className="video-thumbnail"
              onClick={() => setPlaying(true)}
              aria-label={`${snapshot.video.title} 재생`}
            >
              <img
                src={`https://i.ytimg.com/vi/${snapshot.video.id}/hqdefault.jpg`}
                alt=""
                loading="lazy"
              />
              <span>
                <Play size={19} fill="currentColor" />
              </span>
            </button>
          )}
          <a className="video-title" href={snapshot.video.url} target="_blank" rel="noreferrer">
            {snapshot.video.title}
          </a>
        </>
      ) : (
        <a
          className="video-fallback"
          href="https://www.youtube.com/@Honkaistarrail_kr/videos"
          target="_blank"
          rel="noreferrer"
        >
          공식 채널에서 최신 영상 보기 <ArrowUpRight size={14} />
        </a>
      )}
    </section>
  );
}
