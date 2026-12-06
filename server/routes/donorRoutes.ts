import crypto from 'crypto';
import { Router, type Response } from 'express';
import { authenticate, requireRole, type AuthenticatedRequest } from '../middleware/auth.ts';
import { isValidObjectId } from '../middleware/sanitize.ts';
import { uploadMiddleware } from '../middleware/upload.ts';
import { DocumentFile } from '../models/Document.ts';
import { Donation } from '../models/Donation.ts';
import { DonationRequest } from '../models/DonationRequest.ts';
import { PaymentMethodConfig } from '../models/PaymentMethodConfig.ts';
import { UsageRecord } from '../models/UsageRecord.ts';
import { User } from '../models/User.ts';
import { logActivity } from '../services/activityService.ts';
import { createNotification } from '../services/notificationService.ts';

const router = Router();

router.use(authenticate, requireRole('donor'));

function generateTransactionId(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `TDS-${y}${m}${d}-${suffix}`;
}

router.get('/dashboard', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const donorId = req.user!._id;
    const [completedAgg, pendingCount, distinctRequests] = await Promise.all([
      Donation.aggregate([
        { $match: { donorId, status: 'completed' } },
        { $group: { _id: null, totalAmount: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
      Donation.countDocuments({ donorId, status: 'pending_verification' }),
      Donation.distinct('requestId', { donorId, status: 'completed' }),
    ]);

    res.json({
      stats: {
        totalDonatedPKR: completedAgg[0]?.totalAmount || 0,
        completedCount: completedAgg[0]?.count || 0,
        pendingCount,
        supportedRequestsCount: distinctRequests.length,
      },
    });
  } catch (err) {
    console.error('[Donor] Dashboard error:', err);
    res.status(500).json({ error: 'Unable to load donor dashboard.' });
  }
});

router.post(
  '/donations',
  uploadMiddleware.single('paymentProof'),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { requestId, amount, paymentMethod, paymentReference, isAnonymous } = req.body as Record<
        string,
        string
      >;

      if (!isValidObjectId(requestId)) {
        res.status(400).json({ error: 'Invalid donation request ID.' });
        return;
      }

      const numAmount = Number(amount);
      if (Number.isNaN(numAmount) || numAmount < 100) {
        res.status(400).json({ error: 'Minimum donation amount is PKR 100.' });
        return;
      }

      if (
        paymentMethod !== 'bank_transfer' &&
        paymentMethod !== 'jazzcash' &&
        paymentMethod !== 'easypaisa'
      ) {
        res.status(400).json({ error: 'Please select a valid payment method.' });
        return;
      }
      const validMethod: 'bank_transfer' | 'jazzcash' | 'easypaisa' = paymentMethod;

      if (!paymentReference || paymentReference.trim().length < 4) {
        res.status(400).json({
          error: 'Please enter your bank/wallet transaction reference ID (at least 4 characters).',
        });
        return;
      }

      const pmConfig = await PaymentMethodConfig.findOne({ method: validMethod, isActive: true }).lean();
      if (!pmConfig) {
        res.status(400).json({ error: 'Selected payment method is currently disabled by administrator.' });
        return;
      }

      const request = await DonationRequest.findById(requestId);
      if (!request) {
        res.status(404).json({ error: 'Donation request not found.' });
        return;
      }

      if (request.status !== 'approved' || request.isSuspicious) {
        res.status(400).json({
          error: 'Donations can only be submitted for active, verified, non-suspended requests.',
        });
        return;
      }

      const remaining = Math.max(0, request.requiredAmount - request.collectedAmount);
      if (remaining <= 0) {
        res.status(400).json({ error: 'This donation request has already reached its target amount.' });
        return;
      }
      if (numAmount > remaining) {
        res.status(400).json({
          error: `Donation exceeds remaining required amount (PKR ${remaining.toLocaleString()}).`,
        });
        return;
      }

      const normalizedRef = paymentReference.trim().toUpperCase();
      const duplicateRef = await Donation.findOne({ paymentReference: normalizedRef }).lean();
      if (duplicateRef) {
        res.status(409).json({
          error: 'This payment reference ID has already been submitted. Duplicate references are not allowed.',
        });
        return;
      }

      let proofDocId;
      if (req.file) {
        const doc = await DocumentFile.create({
          ownerId: req.user!._id,
          relatedRequestId: request._id,
          docType: 'payment_proof',
          originalName: req.file.originalname,
          storedFilename: req.file.filename,
          mimeType: req.file.mimetype,
          sizeBytes: req.file.size,
          isSensitive: true,
        });
        proofDocId = doc._id;
      }

      const transactionId = generateTransactionId();
      const donation = await Donation.create({
        transactionId,
        donorId: req.user!._id,
        requestId: request._id,
        beneficiaryId: request.beneficiaryId,
        amount: numAmount,
        currency: 'PKR',
        paymentMethod: validMethod,
        paymentReference: normalizedRef,
        paymentProofDocId: proofDocId,
        isAnonymous: isAnonymous === 'true',
        status: 'pending_verification',
      });

      // Notify admins of new pending payment proof
      const admins = await User.find({ role: 'admin', status: 'active' }).select('_id').lean();
      await Promise.all(
        admins.map((admin) =>
          createNotification({
            userId: admin._id,
            type: 'donation_received',
            title: 'New Donation Pending Verification',
            message: `Donation ${transactionId} of PKR ${numAmount.toLocaleString()} submitted for "${request.title}".`,
            relatedEntityType: 'Donation',
            relatedEntityId: String(donation._id),
            sendEmail: false,
          })
        )
      );

      await logActivity({
        actorId: req.user!._id,
        actorRole: req.user!.role,
        actorEmail: req.user!.email,
        action: 'DONATION_SUBMITTED',
        entityType: 'Donation',
        entityId: String(donation._id),
        details: `Submitted PKR ${numAmount} (${paymentMethod}) Ref: ${normalizedRef} -> TxID: ${transactionId}`,
        req,
      });

      res.status(201).json({
        message: 'Donation recorded and queued for payment verification.',
        donation,
      });
    } catch (err) {
      console.error('[Donor] Make donation error:', err);
      res.status(500).json({ error: 'Unable to submit donation.' });
    }
  }
);

router.get('/donations', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const donations = await Donation.find({ donorId: req.user!._id })
      .sort({ createdAt: -1 })
      .populate({
        path: 'requestId',
        select: 'title city status requiredAmount collectedAmount spentAmount categoryId',
        populate: { path: 'categoryId', select: 'name' },
      })
      .populate('beneficiaryId', 'name role organizationName city')
      .lean();

    res.json({ donations });
  } catch (err) {
    console.error('[Donor] History error:', err);
    res.status(500).json({ error: 'Unable to fetch donation history.' });
  }
});

router.get('/usage/:requestId', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { requestId } = req.params;
    if (!isValidObjectId(requestId)) {
      res.status(400).json({ error: 'Invalid request ID.' });
      return;
    }

    const request = await DonationRequest.findById(requestId)
      .select('title city requiredAmount collectedAmount spentAmount status categoryId beneficiaryId')
      .populate('categoryId', 'name')
      .populate('beneficiaryId', 'name organizationName role city')
      .lean();

    if (!request) {
      res.status(404).json({ error: 'Donation request not found.' });
      return;
    }

    const usageRecords = await UsageRecord.find({ requestId }).sort({ createdAt: -1 }).lean();

    res.json({ request, usageRecords });
  } catch (err) {
    console.error('[Donor] Usage tracking error:', err);
    res.status(500).json({ error: 'Unable to fetch fund usage records.' });
  }
});

export default router;
