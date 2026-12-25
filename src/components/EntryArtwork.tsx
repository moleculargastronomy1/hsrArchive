import station from '../assets/covers/space-station.jpg';
import jarilo from '../assets/covers/jarilo.jpg';
import luofu from '../assets/covers/luofu.jpg';
import penacony from '../assets/covers/penacony.jpg';
import amphoreus from '../assets/covers/amphoreus.jpg';
import paradise from '../assets/covers/paradise.jpg';
import astropolis from '../assets/covers/astropolis.jpg';
import aeons from '../../docs/reference-images/아카이브 이미지 에이언즈.webp';
import terms from '../../docs/reference-images/아카이브 이미지 고유명사.webp';
import simulation from '../assets/covers/simulation.jpg';
import swarm from '../assets/covers/swarm-disaster.jpg';
import gears from '../assets/covers/gold-and-gears.jpg';
import divergent from '../assets/covers/divergent-universe.jpg';
import unknowable from '../../docs/reference-images/시뮬레이션 우주 인지 불가 영역 메인 일러.webp';
import type { World } from '../data/types';
import WorldArt from './WorldArt';

const covers: Partial<Record<World, string[]>> = {
  'space-station': [station],
  jarilo: [jarilo],
  luofu: [luofu],
  penacony: [penacony],
  amphoreus: [amphoreus],
  'paradise-astropolis': [paradise, astropolis],
  'simulated-universe': [simulation],
};

const entryCovers: Record<string, string[]> = {
  'codex-aeons': [aeons],
  'codex-terms': [terms],
  'swarm-disaster': [swarm],
  'gold-and-gears': [gears],
  'divergent-universe': [divergent],
  'unknowable-domain': [unknowable],
};

const imagesFor = (world: World, entryId?: string) =>
  (entryId && entryCovers[entryId]) || covers[world];

export const hasCover = (world: World, entryId?: string) => Boolean(imagesFor(world, entryId));

export default function EntryArtwork({ world, entryId }: { world: World; entryId?: string }) {
  const images = imagesFor(world, entryId);
  if (!images) return <WorldArt world={world} />;
  return (
    <div className="entry-artwork" aria-hidden="true">
      {images.map((src) => (
        <img key={src} src={src} alt="" width={640} height={364} loading="lazy" decoding="async" />
      ))}
    </div>
  );
}
