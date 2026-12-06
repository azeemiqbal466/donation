import { Router, type Response } from 'express';
import { authenticate, type AuthenticatedRequest } from '../middleware/auth.ts';
import { isValidObjectId } from '../middleware/sanitize.ts';
import { Notification } from '../models/Notification.ts';

const router = Router();

router.use(authenticate);

router.get('/', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ userId: req.user!._id }).sort({ createdAt: -1 }).limit(60).lean(),
      Notification.countDocuments({ userId: req.user!._id, isRead: false }),
    ]);

    res.json({ notifications, unreadCount });
  } catch (err) {
    console.error('[Notifications] Fetch error:', err);
    res.status(500).json({ error: 'Unable to fetch notifications.' });
  }
});

router.patch('/:id/read', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      res.status(400).json({ error: 'Invalid notification ID.' });
      return;
    }

    const updated = await Notification.findOneAndUpdate(
      { _id: id, userId: req.user!._id },
      { $set: { isRead: true } },
      { new: true }
    ).lean();

    if (!updated) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }

    res.json({ notification: updated });
  } catch (err) {
    console.error('[Notifications] Mark read error:', err);
    res.status(500).json({ error: 'Unable to update notification.' });
  }
});

router.post('/read-all', async (req: AuthenticatedRequest, res: Response) => {
  try {
    await Notification.updateMany({ userId: req.user!._id, isRead: false }, { $set: { isRead: true } });
    res.json({ message: 'All notifications marked as read.' });
  } catch (err) {
    console.error('[Notifications] Mark all read error:', err);
    res.status(500).json({ error: 'Unable to mark notifications read.' });
  }
});

export default router;
