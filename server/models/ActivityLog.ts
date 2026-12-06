import mongoose, { Schema, type Document as MongoDoc } from 'mongoose';

export interface IActivityLog extends MongoDoc {
  actorId?: mongoose.Types.ObjectId;
  actorRole: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  ipAddress: string;
  createdAt: Date;
}

const activityLogSchema = new Schema<IActivityLog>(
  {
    actorId: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    actorRole: { type: String, required: true, trim: true },
    actorEmail: { type: String, required: true, trim: true },
    action: { type: String, required: true, trim: true, maxlength: 120, index: true },
    entityType: { type: String, required: true, trim: true, maxlength: 60 },
    entityId: { type: String, default: '', trim: true },
    details: { type: String, default: '', trim: true, maxlength: 600 },
    ipAddress: { type: String, default: '' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

activityLogSchema.index({ createdAt: -1 });

export const ActivityLog = mongoose.model<IActivityLog>('ActivityLog', activityLogSchema);
