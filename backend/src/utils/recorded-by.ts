import { Request } from 'express';

export function resolveRecordedBy(req: Request, _requested?: unknown): string {
  return req.user?.name || 'Admin';
}
