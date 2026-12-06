import mongoose, { Schema, type Document as MongoDoc } from 'mongoose';

export type DocType =
  | 'cnic'
  | 'proof_of_need'
  | 'ngo_certificate'
  | 'request_attachment'
  | 'request_image'
  | 'payment_proof'
  | 'usage_bill'
  | 'avatar';

export interface IDocumentFile extends MongoDoc {
  ownerId: mongoose.Types.ObjectId;
  relatedRequestId?: mongoose.Types.ObjectId;
  docType: DocType;
  originalName: string;
  storedFilename: string;
  mimeType: string;
  sizeBytes: number;
  isSensitive: boolean;
  status: 'pending' | 'verified' | 'rejected';
  adminNote: string;
  createdAt: Date;
  updatedAt: Date;
}

const documentSchema = new Schema<IDocumentFile>(
  {
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    relatedRequestId: { type: Schema.Types.ObjectId, ref: 'DonationRequest', index: true },
    docType: {
      type: String,
      enum: [
        'cnic',
        'proof_of_need',
        'ngo_certificate',
        'request_attachment',
        'request_image',
        'payment_proof',
        'usage_bill',
        'avatar',
      ],
      required: true,
    },
    originalName: { type: String, required: true, trim: true, maxlength: 200 },
    storedFilename: { type: String, required: true, unique: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number, required: true },
    isSensitive: { type: Boolean, default: true },
    status: {
      type: String,
      enum: ['pending', 'verified', 'rejected'],
      default: 'pending',
    },
    adminNote: { type: String, default: '', trim: true, maxlength: 300 },
  },
  { timestamps: true }
);

export const DocumentFile = mongoose.model<IDocumentFile>('Document', documentSchema);
