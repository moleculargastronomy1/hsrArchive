import type { DialogueRow } from './dialogue.ts';
import type { WikiReading } from './wiki-reading.ts';

interface ChapterDocumentPayload {
  schema: string;
  rows: DialogueRow[];
  wikiReading?: WikiReading;
  [key: string]: unknown;
}

const LINK_KEYS = [
  'nextIds',
  'replyToIds',
  'bwikiNextIds',
  'bwikiReplyToIds',
  'videoNextIds',
  'videoReplyToIds',
] as const;

/**
 * Produces a display-only lightweight copy of a chapter dialogue JSON payload
 * for emission under dist/assets/chapters/. Original public/content/ files
 * remain byte-identical and are used for provenance and verification checks.
 */
export function slimChapterPayload(
  data: ChapterDocumentPayload,
  hashSource?: (source: string) => string,
): { schema: string; rows: DialogueRow[]; wikiReading?: WikiReading } {
  const rows: DialogueRow[] = data.rows.map((row) => {
    const out: Record<string, unknown> = {
      id: row.id,
      entryId: row.entryId,
      chapterId: row.chapterId,
      mission: row.mission,
      scene: row.scene,
      speaker: row.speaker,
      text: row.text,
      type: row.type,
    };
    if (row.displayTitle !== undefined) out.displayTitle = row.displayTitle;
    if (row.variant !== undefined) out.variant = row.variant;
    if (row.source !== undefined) {
      out.source =
        row.source.length > 16 && hashSource ? hashSource(row.source) : row.source;
    }
    if (row.flowStatus !== undefined) out.flowStatus = row.flowStatus;
    if (row.flowScene !== undefined) out.flowScene = row.flowScene;
    if (row.flowBoundary !== undefined) out.flowBoundary = row.flowBoundary;
    if (row.bwikiStatus !== undefined) out.bwikiStatus = row.bwikiStatus;
    if (row.bwikiScene !== undefined) out.bwikiScene = row.bwikiScene;
    if (row.bwikiPage !== undefined) out.bwikiPage = row.bwikiPage;
    if (row.bwikiMissionId !== undefined) out.bwikiMissionId = row.bwikiMissionId;
    if (row.bwikiMission !== undefined) out.bwikiMission = row.bwikiMission;
    if (row.videoStatus !== undefined) out.videoStatus = row.videoStatus;
    if (row.videoScene !== undefined) out.videoScene = row.videoScene;
    for (const key of LINK_KEYS) {
      const links = row[key];
      if (Array.isArray(links) && links.length > 0) out[key] = links;
    }
    return out as unknown as DialogueRow;
  });

  const result: { schema: string; rows: DialogueRow[]; wikiReading?: WikiReading } = {
    schema: data.schema,
    rows,
  };

  if (data.wikiReading) {
    result.wikiReading = {
      schema: data.wikiReading.schema,
      missions: data.wikiReading.missions,
      occurrences: data.wikiReading.occurrences.map((occ) => {
        const slimOcc: Record<string, unknown> = {
          id: occ.id,
          rowId: occ.rowId,
          missionId: occ.missionId,
          mission: occ.mission,
          sceneId: occ.sceneId,
          scene: occ.scene,
          page: occ.page,
          revision: occ.revision,
          location: [],
          conditions: occ.conditions,
          branch: occ.branch,
          nextIds: occ.nextIds,
          replyToIds: occ.replyToIds,
          status: occ.status,
        };
        if (occ.contextId !== undefined) slimOcc.contextId = occ.contextId;
        return slimOcc as unknown as WikiReading['occurrences'][number];
      }),
      unplaced: data.wikiReading.unplaced,
    };
  }

  return result;
}
