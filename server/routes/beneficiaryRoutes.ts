import { Router, type Response } from 'express';
import { authenticate, requireRole, type AuthenticatedRequest } from '../middleware/auth.ts';
import { isValidObjectId } from '../middleware/sanitize.ts';
import { uploadMiddleware } from '../middleware/upload.ts';
import { Category } from '../models/Category.ts';
import { DocumentFile } from '../models/Document.ts';
import { Donation } from '../models/Donation.ts';
import { DonationRequest } from '../models/DonationRequest.ts';
import { UsageRecord } from '../models/UsageRecord.ts';
import { User } from '../models/User.ts';
import { logActivity } from '../services/activityService.ts';
import { createNotification } from '../services/notificationService.ts';

const router = Router();

router.use(authenticate, requireRole('beneficiary', 'ngo'));

router.get('/dashboard', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!._id;
    const [requests, verificationDocs] = await Promise.all([
      DonationRequest.find({ beneficiaryId: userId }).lean(),
      DocumentFile.find({
        ownerId: userId,
        docType: { $in: ['cnic', 'proof_of_need', 'ngo_certificate'] },
      })
        .select('docType originalName status adminNote createdAt')
        .lean(),
    ]);

    const totalCollectedPKR = requests.reduce((sum, r) => sum + (r.collectedAmount || 0), 0);
    const totalSpentPKR = requests.reduce((sum, r) => sum + (r.spentAmount || 0), 0);

    res.json({
      accountStatus: req.user!.status,
      rejectionReason: req.user!.rejectionReason,
      verificationDocs,
      stats: {
        totalRequests: requests.length,
        approvedRequests: requests.filter((r) => r.status === 'approved').length,
        pendingRequests: requests.filter((r) => r.status === 'pending' || r.status === 'changes_requested').length,
        completedRequests: requests.filter((r) => r.status === 'completed').length,
        totalCollectedPKR,
        totalSpentPKR,
      },
    });
  } catch (err) {
    console.error('[Beneficiary] Dashboard error:', err);
    res.status(500).json({ error: 'Unable to load dashboard.' });
  }
});

router.get('/requests', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const requests = await DonationRequest.find({ beneficiaryId: req.user!._id })
      .sort({ createdAt: -1 })
      .populate('categoryId', 'name slug')
      .populate('supportingDocIds', 'docType originalName status adminNote')
      .lean();

    const usageByRequest = await UsageRecord.find({ beneficiaryId: req.user!._id })
      .sort({ createdAt: -1 })
      .lean();

    res.json({ requests, usageRecords: usageByRequest });
  } catch (err) {
    console.error('[Beneficiary] List requests error:', err);
    res.status(500).json({ error: 'Unable to fetch your donation requests.' });
  }
});

router.post(
  '/requests',
  uploadMiddleware.fields([
    { name: 'coverImage', maxCount: 1 },
    { name: 'supportingDocs', maxCount: 4 },
  ]),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      if (req.user!.status !== 'active') {
        res.status(403).json({
          error: 'Your account must be verified by an administrator before submitting donation requests.',
        });
        return;
      }

      const { title, categoryId, description, requiredAmount, deadline, city, urgency } = req.body as Record<
        string,
        string
      >;

      if (!title || !categoryId || !description || !requiredAmount || !deadline || !city) {
        res.status(400).json({ error: 'All required request fields must be provided.' });
        return;
      }

      if (!isValidObjectId(categoryId)) {
        res.status(400).json({ error: 'Invalid category selected.' });
        return;
      }

      const category = await Category.findOne({ _id: categoryId, isActive: true }).lean();
      if (!category) {
        res.status(400).json({ error: 'Selected category does not exist or is inactive.' });
        return;
      }

      const amountNum = Number(requiredAmount);
      if (Number.isNaN(amountNum) || amountNum < 500) {
        res.status(400).json({ error: 'Required amount must be at least PKR 500.' });
        return;
      }

      const deadlineDate = new Date(deadline);
      if (Number.isNaN(deadlineDate.getTime()) || deadlineDate <= new Date()) {
        res.status(400).json({ error: 'Deadline must be a valid future date.' });
        return;
      }

      const validUrgency: 'normal' | 'urgent' | 'critical' =
        urgency === 'urgent' || urgency === 'critical' ? urgency : 'normal';

      const request = await DonationRequest.create({
        beneficiaryId: req.user!._id,
        title,
        categoryId,
        description,
        city,
        urgency: validUrgency,
        requiredAmount: amountNum,
        deadline: deadlineDate,
        status: 'pending',
      });

      const files = req.files as Record<string, Express.Multer.File[]> | undefined;
      const coverFile = files?.coverImage?.[0];
      const supportFiles = files?.supportingDocs || [];

      if (coverFile) {
        const coverDoc = await DocumentFile.create({
          ownerId: req.user!._id,
          relatedRequestId: request._id,
          docType: 'request_image',
          originalName: coverFile.originalname,
          storedFilename: coverFile.filename,
          mimeType: coverFile.mimetype,
          sizeBytes: coverFile.size,
          isSensitive: false,
        });
        request.coverImageDocId = coverDoc._id;
      }

      if (supportFiles.length > 0) {
        const createdDocs = await DocumentFile.insertMany(
          supportFiles.map((file) => ({
            ownerId: req.user!._id,
            relatedRequestId: request._id,
            docType: 'request_attachment' as const,
            originalName: file.originalname,
            storedFilename: file.filename,
            mimeType: file.mimetype,
            sizeBytes: file.size,
            isSensitive: true,
          }))
        );
        request.supportingDocIds = createdDocs.map((d) => d._id);
      }

      await request.save();

      // Notify admins
      const admins = await User.find({ role: 'admin', status: 'active' }).select('_id').lean();
      await Promise.all(
        admins.map((admin) =>
          createNotification({
            userId: admin._id,
            type: 'request_changes',
            title: 'New Donation Request Submitted',
            message: `"${request.title}" (PKR ${amountNum.toLocaleString()}) submitted by ${req.user!.name}.`,
            relatedEntityType: 'DonationRequest',
            relatedEntityId: String(request._id),
            sendEmail: false,
          })
        )
      );

      await logActivity({
        actorId: req.user!._id,
        actorRole: req.user!.role,
        actorEmail: req.user!.email,
        action: 'REQUEST_CREATED',
        entityType: 'DonationRequest',
        entityId: String(request._id),
        details: `Created request "${request.title}" for PKR ${amountNum}`,
        req,
      });

      res.status(201).json({
        message: 'Donation request submitted and awaiting administrator verification.',
        request,
      });
    } catch (err) {
      console.error('[Beneficiary] Create request error:', err);
      res.status(500).json({ error: 'Unable to submit donation request.' });
    }
  }
);

router.put('/requests/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      res.status(400).json({ error: 'Invalid request ID.' });
      return;
    }

    const request = await DonationRequest.findOne({ _id: id, beneficiaryId: req.user!._id });
    if (!request) {
      res.status(404).json({ error: 'Donation request not found.' });
      return;
    }

    if (!['pending', 'changes_requested'].includes(request.status)) {
      res.status(400).json({
        error: 'Only pending requests or requests marked for changes can be edited.',
      });
      return;
    }

    const { title, categoryId, description, requiredAmount, deadline, city, urgency } = req.body as Record<
      string,
      string
    >;

    if (title) request.title = title;
    if (description) request.description = description;
    if (city) request.city = city;
    if (urgency && ['normal', 'urgent', 'critical'].includes(urgency)) {
      request.urgency = urgency as 'normal' | 'urgent' | 'critical';
    }
    if (categoryId && isValidObjectId(categoryId)) {
      const cat = await Category.findOne({ _id: categoryId, isActive: true }).lean();
      if (cat) request.categoryId = cat._id;
    }
    if (requiredAmount) {
      const num = Number(requiredAmount);
      if (!Number.isNaN(num) && num >= 500) request.requiredAmount = num;
    }
    if (deadline) {
      const d = new Date(deadline);
      if (!Number.isNaN(d.getTime()) && d > new Date()) request.deadline = d;
    }

    request.status = 'pending';
    await request.save();

    await logActivity({
      actorId: req.user!._id,
      actorRole: req.user!.role,
      actorEmail: req.user!.email,
      action: 'REQUEST_UPDATED',
      entityType: 'DonationRequest',
      entityId: String(request._id),
      details: `Updated request "${request.title}" and resubmitted for review`,
      req,
    });

    res.json({ message: 'Request updated and resubmitted for review.', request });
  } catch (err) {
    console.error('[Beneficiary] Update request error:', err);
    res.status(500).json({ error: 'Failed to update request.' });
  }
});

router.delete('/requests/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      res.status(400).json({ error: 'Invalid request ID.' });
      return;
    }

    const request = await DonationRequest.findOne({ _id: id, beneficiaryId: req.user!._id });
    if (!request) {
      res.status(404).json({ error: 'Donation request not found.' });
      return;
    }

    if (request.collectedAmount > 0 || request.status === 'completed') {
      res.status(400).json({
        error: 'Cannot delete a request that has already received verified donations.',
      });
      return;
    }

    await request.deleteOne();

    await logActivity({
      actorId: req.user!._id,
      actorRole: req.user!.role,
      actorEmail: req.user!.email,
      action: 'REQUEST_WITHDRAWN',
      entityType: 'DonationRequest',
      entityId: id,
      details: `Withdrew request "${request.title}"`,
      req,
    });

    res.json({ message: 'Donation request withdrawn.' });
  } catch (err) {
    console.error('[Beneficiary] Delete request error:', err);
    res.status(500).json({ error: 'Failed to withdraw request.' });
  }
});

router.get('/donations', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const donations = await Donation.find({ beneficiaryId: req.user!._id })
      .sort({ createdAt: -1 })
      .populate('requestId', 'title city')
      .populate('donorId', 'name city')
      .lean();

    const sanitized = donations.map((d) => ({
      _id: d._id,
      transactionId: d.transactionId,
      request: d.requestId,
      amount: d.amount,
      paymentMethod: d.paymentMethod,
      status: d.status,
      isAnonymous: d.isAnonymous,
      donorName: d.isAnonymous ? 'Anonymous Donor' : (d.donorId as { name?: string })?.name || 'Donor',
      createdAt: d.createdAt,
      verifiedAt: d.verifiedAt,
    }));

    res.json({ donations: sanitized });
  } catch (err) {
    console.error('[Beneficiary] Received donations error:', err);
    res.status(500).json({ error: 'Unable to fetch donations received.' });
  }
});

router.post(
  '/requests/:id/usage',
  uploadMiddleware.single('billFile'),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params;
      if (!isValidObjectId(id)) {
        res.status(400).json({ error: 'Invalid request ID.' });
        return;
      }

      const { amountSpent, purpose, description, billReference } = req.body as Record<string, string>;
      const spentNum = Number(amountSpent);
      if (Number.isNaN(spentNum) || spentNum <= 0) {
        res.status(400).json({ error: 'Amount spent must be greater than PKR 0.' });
        return;
      }
      if (!purpose || !description || !billReference) {
        res.status(400).json({ error: 'Purpose, description, and bill/invoice reference are required.' });
        return;
      }

      const request = await DonationRequest.findOne({ _id: id, beneficiaryId: req.user!._id });
      if (!request) {
        res.status(404).json({ error: 'Donation request not found.' });
        return;
      }

      if (!['approved', 'completed'].includes(request.status)) {
        res.status(400).json({ error: 'Usage updates can only be posted for approved or completed requests.' });
        return;
      }

      if (request.spentAmount + spentNum > request.collectedAmount) {
        const available = Math.max(0, request.collectedAmount - request.spentAmount);
        res.status(400).json({
          error: `Expense exceeds available collected funds (PKR ${available.toLocaleString()} remaining unspent).`,
        });
        return;
      }

      const normalizedBillRef = billReference.trim().toUpperCase();
      const dupBill = await UsageRecord.findOne({ billReference: normalizedBillRef }).lean();
      if (dupBill) {
        res.status(409).json({
          error: 'This bill/receipt reference has already been recorded. Duplicate bills are not allowed.',
        });
        return;
      }

      let billDocId;
      if (req.file) {
        const billDoc = await DocumentFile.create({
          ownerId: req.user!._id,
          relatedRequestId: request._id,
          docType: 'usage_bill',
          originalName: req.file.originalname,
          storedFilename: req.file.filename,
          mimeType: req.file.mimetype,
          sizeBytes: req.file.size,
          isSensitive: false,
        });
        billDocId = billDoc._id;
      }

      const usage = await UsageRecord.create({
        requestId: request._id,
        beneficiaryId: req.user!._id,
        amountSpent: spentNum,
        purpose,
        description,
        billReference: normalizedBillRef,
        billDocId,
        status: 'submitted',
      });

      request.spentAmount += spentNum;
      await request.save();

      // Notify all donors who completed donations to this request
      const donorIds = await Donation.distinct('donorId', {
        requestId: request._id,
        status: 'completed',
      });
      await Promise.all(
        donorIds.map((donorId) =>
          createNotification({
            userId: donorId,
            type: 'usage_update',
            title: 'Fund Usage Update Posted',
            message: `PKR ${spentNum.toLocaleString()} spent on "${purpose}" for "${request.title}".`,
            relatedEntityType: 'DonationRequest',
            relatedEntityId: String(request._id),
          })
        )
      );

      await logActivity({
        actorId: req.user!._id,
        actorRole: req.user!.role,
        actorEmail: req.user!.email,
        action: 'USAGE_RECORD_POSTED',
        entityType: 'UsageRecord',
        entityId: String(usage._id),
        details: `Posted PKR ${spentNum} usage (${purpose}) Ref: ${normalizedBillRef}`,
        req,
      });

      res.status(201).json({
        message: 'Fund usage update recorded and shared with donors.',
        usage,
      });
    } catch (err) {
      console.error('[Beneficiary] Usage post error:', err);
      res.status(500).json({ error: 'Unable to record fund usage update.' });
    }
  }
);

export default router;
