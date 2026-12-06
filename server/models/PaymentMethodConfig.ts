import mongoose, { Schema, type Document as MongoDoc } from 'mongoose';

export type PaymentMethodKey = 'bank_transfer' | 'jazzcash' | 'easypaisa';

export interface IPaymentMethodConfig extends MongoDoc {
  method: PaymentMethodKey;
  displayName: string;
  accountTitle: string;
  accountNumber: string;
  ibanOrBranch: string;
  instructions: string;
  isActive: boolean;
  updatedBy?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const paymentMethodConfigSchema = new Schema<IPaymentMethodConfig>(
  {
    method: {
      type: String,
      enum: ['bank_transfer', 'jazzcash', 'easypaisa'],
      required: true,
      unique: true,
    },
    displayName: { type: String, required: true, trim: true, maxlength: 80 },
    accountTitle: { type: String, required: true, trim: true, maxlength: 120 },
    accountNumber: { type: String, required: true, trim: true, maxlength: 80 },
    ibanOrBranch: { type: String, default: '', trim: true, maxlength: 120 },
    instructions: { type: String, default: '', trim: true, maxlength: 400 },
    isActive: { type: Boolean, default: true },
    updatedBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

export const PaymentMethodConfig = mongoose.model<IPaymentMethodConfig>(
  'PaymentMethodConfig',
  paymentMethodConfigSchema
);
