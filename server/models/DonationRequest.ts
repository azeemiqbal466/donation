import mongoose, { Schema, type Document as MongoDoc } from 'mongoose';

export type RequestStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'changes_requested'
  | 'completed'
  | 'suspended';

export type UrgencyLevel = 'normal' | 'urgent' | 'critical';

export interface IDonationRequest extends MongoDoc {
  beneficiaryId: mongoose.Types.ObjectId;
  title: string;
  categoryId: mongoose.Types.ObjectId;
  description: string;
  city: string;
  urgency: UrgencyLevel;
  requiredAmount: number;
  collectedAmount: number;
  spentAmount: number;
  deadline: Date;
  coverImageDocId?: mongoose.Types.ObjectId;
  supportingDocIds: mongoose.Types.ObjectId[];
  status: RequestStatus;
  isSuspicious: boolean;
  suspiciousReason: string;
  duplicateOfRequestId?: mongoose.Types.ObjectId;
  adminNotes: string;
  rejectionReason: string;
  verifiedBy?: mongoose.Types.ObjectId;
  verifiedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const donationRequestSchema = new Schema<IDonationRequest>(
  {
    beneficiaryId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    categoryId: { type: Schema.Types.ObjectId, ref: 'Category', required: true, index: true },
    description: { type: String, required: true, trim: true, maxlength: 4000 },
    city: { type: String, required: true, trim: true, maxlength: 80, index: true },
    urgency: {
      type: String,
      enum: ['normal', 'urgent', 'critical'],
      default: 'normal',
      index: true,
    },
    requiredAmount: { type: Number, required: true, min: 500 },
    collectedAmount: { type: Number, default: 0, min: 0 },
    spentAmount: { type: Number, default: 0, min: 0 },
    deadline: { type: Date, required: true },
    coverImageDocId: { type: Schema.Types.ObjectId, ref: 'Document' },
    supportingDocIds: [{ type: Schema.Types.ObjectId, ref: 'Document' }],
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected', 'changes_requested', 'completed', 'suspended'],
      default: 'pending',
      index: true,
    },
    isSuspicious: { type: Boolean, default: false, index: true },
    suspiciousReason: { type: String, default: '', trim: true, maxlength: 500 },
    duplicateOfRequestId: { type: Schema.Types.ObjectId, ref: 'DonationRequest' },
    adminNotes: { type: String, default: '', trim: true, maxlength: 600 },
    rejectionReason: { type: String, default: '', trim: true, maxlength: 500 },
    verifiedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: { type: Date },
  },
  { timestamps: true }
);

donationRequestSchema.index({ status: 1, categoryId: 1, city: 1 });
donationRequestSchema.index({ title: 'text', description: 'text', city: 'text' });

export const DonationRequest = mongoose.model<IDonationRequest>('DonationRequest', donationRequestSchema);
