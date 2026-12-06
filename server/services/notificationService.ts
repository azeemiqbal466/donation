import type mongoose from 'mongoose';
import { Notification, type INotification } from '../models/Notification.ts';
import { User } from '../models/User.ts';
import { sendNotificationEmail } from './emailService.ts';

interface CreateNotificationInput {
  userId: mongoose.Types.ObjectId | string;
  type: INotification['type'];
  title: string;
  message: string;
  relatedEntityType?: string;
  relatedEntityId?: string;
  sendEmail?: boolean;
}

export async function createNotification(input: CreateNotificationInput): Promise<void> {
  try {
    await Notification.create({
      userId: input.userId,
      type: input.type,
      title: input.title,
      message: input.message,
      relatedEntityType: input.relatedEntityType || '',
      relatedEntityId: input.relatedEntityId || '',
    });

    if (input.sendEmail !== false) {
      const user = await User.findById(input.userId).select('email').lean();
      if (user?.email) {
        await sendNotificationEmail(user.email, input.title, input.message);
      }
    }
  } catch (err) {
    console.error('[Notification] Failed to create notification:', (err as Error).message);
  }
}
