import { Router, type Request, type Response } from 'express';
import validator from 'validator';
import { Category } from '../models/Category.ts';
import { ContactMessage } from '../models/ContactMessage.ts';
import { Donation } from '../models/Donation.ts';
import { DonationRequest } from '../models/DonationRequest.ts';
import { PaymentMethodConfig } from '../models/PaymentMethodConfig.ts';
import { UsageRecord } from '../models/UsageRecord.ts';
import { User } from '../models/User.ts';
import { escapeRegex, isValidObjectId } from '../middleware/sanitize.ts';
import { logActivity } from '../services/activityService.ts';

const router = Router();

router.get('/overview', async (_req: Request, res: Response) => {
  try {
    const [
      donationAgg,
      verifiedRequestsCount,
      completedRequestsCount,
      donorsCount,
      verifiedRecipientsCount,
      categories,
      featuredRequests,
      ngoPartners,
      paymentMethods,
    ] = await Promise.all([
      Donation.aggregate([
        { $match: { status: 'completed' } },
        { $group: { _id: null, totalAmount: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
      DonationRequest.countDocuments({ status: 'approved' }),
      DonationRequest.countDocuments({ status: 'completed' }),
      User.countDocuments({ role: 'donor', status: 'active' }),
      User.countDocuments({ role: { $in: ['beneficiary', 'ngo'] }, status: 'active' }),
      Category.find({ isActive: true }).sort({ name: 1 }).lean(),
      DonationRequest.find({ status: { $in: ['approved', 'completed'] }, isSuspicious: false })
        .sort({ urgency: -1, createdAt: -1 })
        .limit(6)
        .populate('categoryId', 'name slug')
        .populate('beneficiaryId', 'name role city organizationName status')
        .lean(),
      User.find({ role: 'ngo', status: 'active' })
        .select('name organizationName city missionStatement registrationNumber createdAt')
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
      PaymentMethodConfig.find({ isActive: true }).sort({ method: 1 }).lean(),
    ]);

    const totalDonationsPKR = donationAgg[0]?.totalAmount || 0;
    const totalDonationTransactions = donationAgg[0]?.count || 0;

    res.json({
      stats: {
        totalDonationsPKR,
        totalDonationTransactions,
        verifiedRequestsCount,
        completedRequestsCount,
        donorsCount,
        verifiedRecipientsCount,
      },
      categories,
      featuredRequests,
      ngoPartners,
      paymentMethods,
    });
  } catch (err) {
    console.error('[Public] Overview error:', err);
    res.status(500).json({ error: 'Unable to load platform overview.' });
  }
});

router.get('/requests', async (req: Request, res: Response) => {
  try {
    const {
      search = '',
      categoryId = '',
      city = '',
      urgency = '',
      minAmount = '',
      maxAmount = '',
      includeCompleted = 'true',
    } = req.query as Record<string, string>;

    const filter: Record<string, unknown> = {
      status: includeCompleted === 'false' ? 'approved' : { $in: ['approved', 'completed'] },
      isSuspicious: false,
    };

    if (categoryId && isValidObjectId(categoryId)) {
      filter.categoryId = categoryId;
    }
    if (city && city.trim()) {
      filter.city = new RegExp(escapeRegex(city.trim()), 'i');
    }
    if (urgency && ['normal', 'urgent', 'critical'].includes(urgency)) {
      filter.urgency = urgency;
    }
    const minVal = Number(minAmount);
    const maxVal = Number(maxAmount);
    if (!Number.isNaN(minVal) && minVal > 0) {
      filter.requiredAmount = { ...(filter.requiredAmount as object), $gte: minVal };
    }
    if (!Number.isNaN(maxVal) && maxVal > 0) {
      filter.requiredAmount = { ...(filter.requiredAmount as object), $lte: maxVal };
    }
    if (search && search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ title: rx }, { description: rx }, { city: rx }];
    }

    const requests = await DonationRequest.find(filter)
      .sort({ status: 1, createdAt: -1 })
      .populate('categoryId', 'name slug')
      .populate('beneficiaryId', 'name role city organizationName status')
      .lean();

    res.json({ requests });
  } catch (err) {
    console.error('[Public] Requests error:', err);
    res.status(500).json({ error: 'Unable to fetch verified donation requests.' });
  }
});

router.get('/requests/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      res.status(400).json({ error: 'Invalid request ID.' });
      return;
    }

    const request = await DonationRequest.findOne({
      _id: id,
      status: { $in: ['approved', 'completed'] },
    })
      .populate('categoryId', 'name slug')
      .populate('beneficiaryId', 'name role city organizationName registrationNumber missionStatement status verifiedAt')
      .populate('supportingDocIds', 'docType status createdAt')
      .lean();

    if (!request) {
      res.status(404).json({ error: 'Verified donation request not found.' });
      return;
    }

    const [usageRecords, recentDonations, paymentMethods] = await Promise.all([
      UsageRecord.find({ requestId: id })
        .sort({ createdAt: -1 })
        .select('amountSpent purpose description billReference billDocId status createdAt')
        .lean(),
      Donation.find({ requestId: id, status: 'completed' })
        .sort({ createdAt: -1 })
        .limit(12)
        .populate('donorId', 'name')
        .lean(),
      PaymentMethodConfig.find({ isActive: true }).lean(),
    ]);

    const publicDonations = recentDonations.map((d) => ({
      _id: d._id,
      transactionId: d.transactionId,
      amount: d.amount,
      paymentMethod: d.paymentMethod,
      donorName: d.isAnonymous ? 'Anonymous Donor' : (d.donorId as { name?: string })?.name || 'Verified Donor',
      createdAt: d.createdAt,
    }));

    res.json({
      request,
      usageRecords,
      recentDonations: publicDonations,
      paymentMethods,
    });
  } catch (err) {
    console.error('[Public] Request detail error:', err);
    res.status(500).json({ error: 'Unable to load donation request details.' });
  }
});

router.post('/contact', async (req: Request, res: Response) => {
  try {
    const { name, email, subject, message } = req.body as Record<string, string>;
    if (!name || !email || !subject || !message) {
      res.status(400).json({ error: 'All contact form fields are required.' });
      return;
    }
    if (!validator.isEmail(email)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }

    const saved = await ContactMessage.create({
      name: name.slice(0, 120),
      email: email.toLowerCase(),
      subject: subject.slice(0, 160),
      message: message.slice(0, 2000),
    });

    await logActivity({
      actorRole: 'public',
      actorEmail: email.toLowerCase(),
      action: 'CONTACT_SUBMITTED',
      entityType: 'ContactMessage',
      entityId: String(saved._id),
      details: `Contact inquiry received: ${subject.slice(0, 80)}`,
      req,
    });

    res.status(201).json({ message: 'Your inquiry has been recorded. Our team will respond via email.' });
  } catch (err) {
    console.error('[Public] Contact error:', err);
    res.status(500).json({ error: 'Failed to submit inquiry.' });
  }
});

export default router;
