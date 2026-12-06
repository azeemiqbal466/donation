import mongoose, { Schema, type Document as MongoDoc } from 'mongoose';

export interface IVerificationCode extends MongoDoc {
  email: string;
  codeHash: string;
  purpose: 'signup' | 'password_reset';
  expiresAt: Date;
  used: boolean;
  attempts: number;
  createdAt: Date;
}

const verificationCodeSchema = new Schema<IVerificationCode>(
  {
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    codeHash: { type: String, required: true },
    purpose: { type: String, enum: ['signup', 'password_reset'], required: true },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
    used: { type: Boolean, default: false },
    attempts: { type: Number, default: 0 },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const VerificationCode = mongoose.model<IVerificationCode>(
  'VerificationCode',
  verificationCodeSchema
);
