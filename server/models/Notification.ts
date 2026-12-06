import mongoose, { Schema, type Document as MongoDoc } from 'mongoose';

export interface INotification extends MongoDoc {
  userId: mongoose.Types.ObjectId;
  type:
    | 'account_verified'
    | 'account_rejected'
    | 'account_status'
    | 'request_approved'
    | 'request_rejected'
    | 'request_changes'
    | 'request_completed'
    | 'donation_received'
    | 'donation_confirmed'
    | 'donation_rejected'
    | 'usage_update';
  title: string;
  message: string;
  relatedEntityType: string;
  relatedEntityId: string;
  isRead: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    type: {
      type: String,
      enum: [
        'account_verified',
        'account_rejected',
        'account_status',
        'request_approved',
        'request_rejected',
        'request_changes',
        'request_completed',
        'donation_received',
        'donation_confirmed',
        'donation_rejected',
        'usage_update',
      ],
      required: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    relatedEntityType: { type: String, default: '' },
    relatedEntityId: { type: String, default: '' },
    isRead: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, createdAt: -1 });

export const Notification = mongoose.model<INotification>('Notification', notificationSchema);
