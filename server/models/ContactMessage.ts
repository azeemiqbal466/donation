import mongoose, { Schema, type Document as MongoDoc } from 'mongoose';

export interface IContactMessage extends MongoDoc {
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'new' | 'reviewed';
  createdAt: Date;
}

const contactMessageSchema = new Schema<IContactMessage>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 160 },
    subject: { type: String, required: true, trim: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    status: { type: String, enum: ['new', 'reviewed'], default: 'new' },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export const ContactMessage = mongoose.model<IContactMessage>('ContactMessage', contactMessageSchema);
