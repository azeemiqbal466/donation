import mongoose, { Schema, type Document as MongoDoc } from 'mongoose';

export type UserRole = 'donor' | 'beneficiary' | 'ngo' | 'admin';
export type AccountStatus = 'active' | 'pending_verification' | 'rejected' | 'suspended';

export interface IUser extends MongoDoc {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  role: UserRole;
  status: AccountStatus;
  emailVerified: boolean;
  passwordHash: string;
  avatarUrl: string;
  organizationName: string;
  registrationNumber: string;
  missionStatement: string;
  verificationNotes: string;
  rejectionReason: string;
  verifiedBy?: mongoose.Types.ObjectId;
  verifiedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 160 },
    phone: { type: String, required: true, trim: true, maxlength: 30 },
    address: { type: String, required: true, trim: true, maxlength: 300 },
    city: { type: String, default: 'Sheikhupura', trim: true, maxlength: 80 },
    role: {
      type: String,
      enum: ['donor', 'beneficiary', 'ngo', 'admin'],
      required: true,
    },
    status: {
      type: String,
      enum: ['active', 'pending_verification', 'rejected', 'suspended'],
      default: 'active',
    },
    emailVerified: { type: Boolean, default: false },
    passwordHash: { type: String, required: true, select: false },
    avatarUrl: { type: String, default: '' },
    organizationName: { type: String, default: '', trim: true, maxlength: 160 },
    registrationNumber: { type: String, default: '', trim: true, maxlength: 100 },
    missionStatement: { type: String, default: '', trim: true, maxlength: 600 },
    verificationNotes: { type: String, default: '', trim: true, maxlength: 500 },
    rejectionReason: { type: String, default: '', trim: true, maxlength: 500 },
    verifiedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: { type: Date },
  },
  { timestamps: true }
);

userSchema.index({ role: 1, status: 1 });

export const User = mongoose.model<IUser>('User', userSchema);
