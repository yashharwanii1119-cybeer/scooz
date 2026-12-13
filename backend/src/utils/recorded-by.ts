import { Request } from 'express';

export function resolveRecordedBy(req: Request, requested?: unknown): 'Honey' | 'Akash' | string {
  if (typeof requested === 'string') {
    const trimmed = requested.trim();
    if (trimmed === 'Honey' || trimmed === 'Akash') {
      return trimmed;
    }
  }
  return req.user?.name || 'Honey';
}
