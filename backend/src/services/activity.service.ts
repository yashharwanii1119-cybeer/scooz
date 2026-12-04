import prisma from '../db/prisma';

export class ActivityService {
  static async log(params: {
    userId?: string | null;
    action: string;
    entityType: string;
    entityId?: string | null;
    details?: string | null;
  }) {
    try {
      await prisma.activityLog.create({
        data: {
          userId: params.userId || null,
          action: params.action,
          entityType: params.entityType,
          entityId: params.entityId || null,
          details: params.details || null,
        },
      });
    } catch (err) {
      console.error('[ActivityService] Failed to record activity:', err);
    }
  }
}
