import type { ArchiveEntry } from './types';
import { categories, worlds, trailblazeArchive } from './home-catalog.ts';
import simulation from './simulation.json' with { type: 'json' };
import codex from './codex.json' with { type: 'json' };
import books from './books.json' with { type: 'json' };

export { categories, worlds, trailblazeArchive };

const simulationOrder = new Map(
  [
    'simulated-universe',
    'swarm-disaster',
    'gold-and-gears',
    'unknowable-domain',
    'divergent-universe',
    'curios',
  ].map((id, index) => [id, index]),
);

export const archive: ArchiveEntry[] = [
  ...trailblazeArchive,
  ...[...(simulation as ArchiveEntry[])].sort(
    (a, b) =>
      (simulationOrder.get(a.id) ?? Infinity) - (simulationOrder.get(b.id) ?? Infinity) ||
      a.order - b.order,
  ),
  ...(codex as ArchiveEntry[]),
  ...(books as ArchiveEntry[]),
];
