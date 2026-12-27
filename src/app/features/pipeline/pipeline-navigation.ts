export type PipelineEntry =
  { kind: 'owner'; ownerId: string } | { kind: 'conversion'; opportunityId: string };

export function isPipelineEntry(info: unknown): info is PipelineEntry {
  if (typeof info !== 'object' || info === null || !('kind' in info)) return false;
  return (
    (info.kind === 'owner' && 'ownerId' in info && typeof info.ownerId === 'string') ||
    (info.kind === 'conversion' &&
      'opportunityId' in info &&
      typeof info.opportunityId === 'string')
  );
}
