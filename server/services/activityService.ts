import type { Request } from 'express';
import type mongoose from 'mongoose';
import { ActivityLog } from '../models/ActivityLog.ts';

interface LogActivityInput {
  actorId?: mongoose.Types.ObjectId | string;
  actorRole: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId?: string;
  details: string;
  req?: Request;
}

export async function logActivity(input: LogActivityInput): Promise<void> {
  try {
    const ip =
      (input.req?.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
      input.req?.socket?.remoteAddress ||
      '';

    await ActivityLog.create({
      actorId: input.actorId,
      actorRole: input.actorRole,
      actorEmail: input.actorEmail,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId || '',
      details: input.details,
      ipAddress: ip,
    });
  } catch (err) {
    console.error('[ActivityLog] Failed to record activity:', (err as Error).message);
  }
}
