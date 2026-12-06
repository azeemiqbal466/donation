import mongoose, { Schema, type Document as MongoDoc } from 'mongoose';

export interface IUsageRecord extends MongoDoc {
  requestId: mongoose.Types.ObjectId;
  beneficiaryId: mongoose.Types.ObjectId;
  amountSpent: number;
  purpose: string;
  description: string;
  billReference: string;
  billDocId?: mongoose.Types.ObjectId;
  status: 'submitted' | 'verified' | 'flagged';
  flagReason: string;
  reviewedBy?: mongoose.Types.ObjectId;
  reviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const usageRecordSchema = new Schema<IUsageRecord>(
  {
    requestId: { type: Schema.Types.ObjectId, ref: 'DonationRequest', required: true, index: true },
    beneficiaryId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amountSpent: { type: Number, required: true, min: 1 },
    purpose: { type: String, required: true, trim: true, maxlength: 160 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    billReference: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 120,
      unique: true,
    },
    billDocId: { type: Schema.Types.ObjectId, ref: 'Document' },
    status: {
      type: String,
      enum: ['submitted', 'verified', 'flagged'],
      default: 'submitted',
      index: true,
    },
    flagReason: { type: String, default: '', trim: true, maxlength: 400 },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
  },
  { timestamps: true }
);

export const UsageRecord = mongoose.model<IUsageRecord>('UsageRecord', usageRecordSchema);
