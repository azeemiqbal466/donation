import mongoose, { Schema, type Document as MongoDoc } from 'mongoose';

export type DonationStatus = 'pending_verification' | 'completed' | 'rejected';

export interface IDonation extends MongoDoc {
  transactionId: string;
  donorId: mongoose.Types.ObjectId;
  requestId: mongoose.Types.ObjectId;
  beneficiaryId: mongoose.Types.ObjectId;
  amount: number;
  currency: 'PKR';
  paymentMethod: 'bank_transfer' | 'jazzcash' | 'easypaisa';
  paymentReference: string;
  paymentProofDocId?: mongoose.Types.ObjectId;
  isAnonymous: boolean;
  status: DonationStatus;
  verifiedBy?: mongoose.Types.ObjectId;
  verifiedAt?: Date;
  rejectionReason: string;
  createdAt: Date;
  updatedAt: Date;
}

const donationSchema = new Schema<IDonation>(
  {
    transactionId: { type: String, required: true, unique: true, index: true },
    donorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    requestId: { type: Schema.Types.ObjectId, ref: 'DonationRequest', required: true, index: true },
    beneficiaryId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amount: { type: Number, required: true, min: 100 },
    currency: { type: String, default: 'PKR', enum: ['PKR'] },
    paymentMethod: {
      type: String,
      enum: ['bank_transfer', 'jazzcash', 'easypaisa'],
      required: true,
    },
    paymentReference: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 120,
      unique: true,
    },
    paymentProofDocId: { type: Schema.Types.ObjectId, ref: 'Document' },
    isAnonymous: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['pending_verification', 'completed', 'rejected'],
      default: 'pending_verification',
      index: true,
    },
    verifiedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: { type: Date },
    rejectionReason: { type: String, default: '', trim: true, maxlength: 400 },
  },
  { timestamps: true }
);

donationSchema.index({ createdAt: -1 });

export const Donation = mongoose.model<IDonation>('Donation', donationSchema);
