import type { DialogueRow } from './dialogue.ts';

export interface FlowSummary {
  verified: number;
  review: number;
  wiki: number;
  cached: number;
  hasBwikiStatus: boolean;
}

export type CompactSearchTuple =
  | [
      shortId: string,
      entryIdx: number,
      chapterIdx: number,
      missionIdx: number,
      bwikiMissionIdx: number,
      sceneIdx: number,
      speakerIdx: number,
      typeCode: 0 | 1 | 2,
      text: string,
    ]
  | [
      shortId: string,
      entryIdx: number,
      chapterIdx: number,
      missionIdx: number,
      bwikiMissionIdx: number,
      sceneIdx: number,
      speakerIdx: number,
      typeCode: 0 | 1 | 2,
      text: string,
      displayTitle: string,
    ];

export interface CompactCuratedSearch {
  schema: 'hsr-curated-search-compact.v1';
  corpusSha256: string;
  flowSummary: FlowSummary;
  entries: string[];
  chapters: string[];
  missions: string[];
  scenes: string[];
  speakers: string[];
  rows: CompactSearchTuple[];
}

const TYPE_LIST: readonly DialogueRow['type'][] = ['dialogue', 'choice', 'narration'];
const TYPE_TO_CODE: Record<DialogueRow['type'], 0 | 1 | 2> = {
  dialogue: 0,
  choice: 1,
  narration: 2,
};
const HASH_PATTERN = /^[a-f0-9]{64}$/;

function intern(map: Map<string, number>, list: string[], value: string): number {
  const existing = map.get(value);
  if (existing !== undefined) return existing;
  const index = list.length;
  map.set(value, index);
  list.push(value);
  return index;
}

function encodeRowId(id: string, entryId: string, chapterId: string): string {
  const stdPrefix = `${entryId}-${chapterId}-`;
  if (id.startsWith(stdPrefix)) return `~${id.slice(stdPrefix.length)}`;
  const offPrefix = `official-${entryId}-${chapterId}-`;
  if (id.startsWith(offPrefix)) return `@${id.slice(offPrefix.length)}`;
  if (id.startsWith('~') || id.startsWith('@') || id.startsWith('!')) return `!${id}`;
  return id;
}

function decodeRowId(shortId: string, entryId: string, chapterId: string): string {
  if (shortId.startsWith('~')) return `${entryId}-${chapterId}-${shortId.slice(1)}`;
  if (shortId.startsWith('@')) return `official-${entryId}-${chapterId}-${shortId.slice(1)}`;
  if (shortId.startsWith('!')) return shortId.slice(1);
  return shortId;
}

export function encodeCompactSearchIndex(
  corpus: { schema: string; rows: DialogueRow[] },
  corpusSha256: string,
): CompactCuratedSearch {
  if (corpus?.schema !== 'hsr-dialogue.v1' || !Array.isArray(corpus.rows)) {
    throw new Error('Invalid search-index schema for compact encoding');
  }
  if (!HASH_PATTERN.test(corpusSha256)) {
    throw new Error('Invalid corpus SHA-256 hash');
  }
  const entryMap = new Map<string, number>();
  const chapterMap = new Map<string, number>();
  const missionMap = new Map<string, number>();
  const sceneMap = new Map<string, number>();
  const speakerMap = new Map<string, number>();
  const entries: string[] = [];
  const chapters: string[] = [];
  const missions: string[] = [];
  const scenes: string[] = [];
  const speakers: string[] = [];
  const flowSummary: FlowSummary = {
    verified: 0,
    review: 0,
    wiki: 0,
    cached: 0,
    hasBwikiStatus: false,
  };
  const rows: CompactSearchTuple[] = new Array(corpus.rows.length);

  for (let i = 0; i < corpus.rows.length; i++) {
    const row = corpus.rows[i];
    if (row.flowStatus === 'verified') flowSummary.verified++;
    else if (row.flowStatus === 'review') flowSummary.review++;
    if (row.bwikiStatus) {
      flowSummary.hasBwikiStatus = true;
      if (row.bwikiStatus === 'matched') flowSummary.wiki++;
      else if (row.bwikiStatus === 'cached') flowSummary.cached++;
    }
    const entryIdx = intern(entryMap, entries, row.entryId);
    const chapterIdx = intern(chapterMap, chapters, row.chapterId);
    const missionIdx = intern(missionMap, missions, row.mission);
    const bwikiMissionIdx =
      row.bwikiMission !== undefined ? intern(missionMap, missions, row.bwikiMission) : -1;
    const sceneIdx = intern(sceneMap, scenes, row.scene);
    const speakerIdx = intern(speakerMap, speakers, row.speaker);
    const typeCode = TYPE_TO_CODE[row.type];
    const shortId = encodeRowId(row.id, row.entryId, row.chapterId);
    rows[i] =
      row.displayTitle !== undefined
        ? [
            shortId,
            entryIdx,
            chapterIdx,
            missionIdx,
            bwikiMissionIdx,
            sceneIdx,
            speakerIdx,
            typeCode,
            row.text,
            row.displayTitle,
          ]
        : [
            shortId,
            entryIdx,
            chapterIdx,
            missionIdx,
            bwikiMissionIdx,
            sceneIdx,
            speakerIdx,
            typeCode,
            row.text,
          ];
  }

  return {
    schema: 'hsr-curated-search-compact.v1',
    corpusSha256,
    flowSummary,
    entries,
    chapters,
    missions,
    scenes,
    speakers,
    rows,
  };
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

export function decodeCompactSearchIndex(value: unknown): {
  rows: DialogueRow[];
  sha256: string;
  flowSummary: FlowSummary;
} {
  if (!value || typeof value !== 'object') {
    throw new Error('Invalid compact search index');
  }
  const data = value as Partial<CompactCuratedSearch>;
  if (
    data.schema !== 'hsr-curated-search-compact.v1' ||
    typeof data.corpusSha256 !== 'string' ||
    !HASH_PATTERN.test(data.corpusSha256) ||
    !data.flowSummary ||
    !isStringArray(data.entries) ||
    !isStringArray(data.chapters) ||
    !isStringArray(data.missions) ||
    !isStringArray(data.scenes) ||
    !isStringArray(data.speakers) ||
    !Array.isArray(data.rows)
  ) {
    throw new Error('Invalid compact search index format');
  }
  const { entries, chapters, missions, scenes, speakers, flowSummary } = data;
  if (
    ![flowSummary.verified, flowSummary.review, flowSummary.wiki, flowSummary.cached].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    ) ||
    typeof flowSummary.hasBwikiStatus !== 'boolean'
  ) {
    throw new Error('Invalid compact search flow summary');
  }
  const rows: DialogueRow[] = new Array(data.rows.length);
  for (let i = 0; i < data.rows.length; i++) {
    const tuple = data.rows[i];
    if (!Array.isArray(tuple) || (tuple.length !== 9 && tuple.length !== 10)) {
      throw new Error('Invalid compact search row');
    }
    const [
      shortId,
      entryIdx,
      chapterIdx,
      missionIdx,
      bwikiMissionIdx,
      sceneIdx,
      speakerIdx,
      typeCode,
      text,
      displayTitle,
    ] = tuple;
    if (
      typeof shortId !== 'string' ||
      typeof text !== 'string' ||
      (displayTitle !== undefined && typeof displayTitle !== 'string') ||
      (typeCode !== 0 && typeCode !== 1 && typeCode !== 2)
    ) {
      throw new Error('Invalid compact search row fields');
    }
    const entryId = entries[entryIdx];
    const chapterId = chapters[chapterIdx];
    const mission = missions[missionIdx];
    const scene = scenes[sceneIdx];
    const speaker = speakers[speakerIdx];
    const bwikiMission = bwikiMissionIdx === -1 ? undefined : missions[bwikiMissionIdx];
    if (
      entryId === undefined ||
      chapterId === undefined ||
      mission === undefined ||
      scene === undefined ||
      speaker === undefined ||
      (bwikiMissionIdx !== -1 && bwikiMission === undefined)
    ) {
      throw new Error('Out-of-bounds compact search dictionary index');
    }
    const row: DialogueRow = {
      id: decodeRowId(shortId, entryId, chapterId),
      entryId,
      chapterId,
      mission,
      scene,
      speaker,
      type: TYPE_LIST[typeCode],
      text,
    };
    if (bwikiMission !== undefined) row.bwikiMission = bwikiMission;
    if (displayTitle !== undefined) row.displayTitle = displayTitle;
    rows[i] = row;
  }
  return { rows, sha256: data.corpusSha256, flowSummary };
}
