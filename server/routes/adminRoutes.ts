import bcrypt from 'bcryptjs';
import { Router, type Request, type Response } from 'express';
import validator from 'validator';
import { env } from '../config/env.ts';
import {
  authenticate,
  requireRole,
  setAuthCookie,
  signAuthToken,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import { authRateLimiter } from '../middleware/rateLimit.ts';
import { escapeRegex, isValidObjectId } from '../middleware/sanitize.ts';
import { ActivityLog } from '../models/ActivityLog.ts';
import { Category } from '../models/Category.ts';
import { ContactMessage } from '../models/ContactMessage.ts';
import { DocumentFile } from '../models/Document.ts';
import { Donation } from '../models/Donation.ts';
import { DonationRequest } from '../models/DonationRequest.ts';
import { PaymentMethodConfig, type PaymentMethodKey } from '../models/PaymentMethodConfig.ts';
import { UsageRecord } from '../models/UsageRecord.ts';
import { User } from '../models/User.ts';
import { logActivity } from '../services/activityService.ts';
import { createNotification } from '../services/notificationService.ts';

const router = Router();

// Public status check for first-run admin setup
router.get('/bootstrap-status', async (_req: Request, res: Response) => {
  try {
    const adminCount = await User.countDocuments({ role: 'admin' });
    const envConfigured = Boolean(env.adminSeedEmail && env.adminSeedPassword);
    res.json({
      needsSetup: adminCount === 0 && !envConfigured,
      envConfigured,
    });
  } catch {
    res.status(500).json({ error: 'Unable to determine admin status.' });
  }
});

// One-time atomic first-run admin bootstrap (locks permanently once an admin exists)
router.post('/bootstrap', authRateLimiter, async (req: Request, res: Response) => {
  try {
    if (env.adminSeedEmail && env.adminSeedPassword) {
      res.status(403).json({
        error: 'Admin credentials are managed by environment variables. Use the admin login form.',
      });
      return;
    }

    const existingCount = await User.countDocuments({ role: 'admin' });
    if (existingCount > 0) {
      res.status(403).json({ error: 'Initial administrator account has already been configured.' });
      return;
    }

    const { name, email, password, confirmPassword } = req.body as Record<string, string>;
    if (!name || !email || !password || !confirmPassword) {
      res.status(400).json({ error: 'Name, email, password, and confirmation are required.' });
      return;
    }
    if (!validator.isEmail(email)) {
      res.status(400).json({ error: 'Valid email is required.' });
      return;
    }
    if (password.length < 8) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existingEmail = await User.findOne({ email: normalizedEmail }).lean();
    if (existingEmail) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const admin = await User.create({
      name,
      email: normalizedEmail,
      phone: '+92-000-0000000',
      address: 'Administrative Office',
      city: 'Sheikhupura',
      role: 'admin',
      status: 'active',
      emailVerified: true,
      passwordHash,
    });

    await logActivity({
      actorId: admin._id,
      actorRole: 'admin',
      actorEmail: admin.email,
      action: 'ADMIN_BOOTSTRAPPED',
      entityType: 'User',
      entityId: String(admin._id),
      details: 'First-run administrator account configured',
      req,
    });

    const token = signAuthToken(admin);
    setAuthCookie(req, res, token);

    res.status(201).json({
      message: 'Administrator account created and signed in.',
      token,
      user: {
        _id: String(admin._id),
        name: admin.name,
        email: admin.email,
        phone: admin.phone,
        address: admin.address,
        city: admin.city,
        role: admin.role,
        status: admin.status,
      },
    });
  } catch (err) {
    console.error('[Admin] Bootstrap error:', err);
    res.status(500).json({ error: 'Failed to create initial administrator.' });
  }
});

// Dedicated Admin Login
router.post('/login', authRateLimiter, async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const admin = await User.findOne({
      email: email.toLowerCase().trim(),
      role: 'admin',
    }).select('+passwordHash');

    if (!admin) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    if (admin.status === 'suspended') {
      res.status(403).json({ error: 'Administrator account is suspended.' });
      return;
    }

    const matches = await bcrypt.compare(password, admin.passwordHash);
    if (!matches) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }

    await logActivity({
      actorId: admin._id,
      actorRole: 'admin',
      actorEmail: admin.email,
      action: 'ADMIN_LOGIN',
      entityType: 'User',
      entityId: String(admin._id),
      details: 'Administrator signed in',
      req,
    });

    const token = signAuthToken(admin);
    setAuthCookie(req, res, token);

    res.json({
      token,
      user: {
        _id: String(admin._id),
        name: admin.name,
        email: admin.email,
        phone: admin.phone,
        address: admin.address,
        city: admin.city,
        role: admin.role,
        status: admin.status,
        avatarUrl: admin.avatarUrl,
      },
    });
  } catch (err) {
    console.error('[Admin] Login error:', err);
    res.status(500).json({ error: 'Administrator authentication failed.' });
  }
});

// All routes below strictly require authenticated Admin
router.use(authenticate, requireRole('admin'));

router.get('/dashboard', async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const [
      donationAgg,
      totalDonors,
      totalBeneficiariesNgos,
      totalRequests,
      pendingRequests,
      approvedRequests,
      rejectedRequests,
      completedRequests,
      suspiciousRequests,
      pendingUsers,
      pendingDonations,
      recentDonations,
      recentActivity,
      donationsPerMonthAgg,
      requestsByCategoryAgg,
      statusDistributionAgg,
    ] = await Promise.all([
      Donation.aggregate([
        { $match: { status: 'completed' } },
        { $group: { _id: null, totalAmount: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
      User.countDocuments({ role: 'donor' }),
      User.countDocuments({ role: { $in: ['beneficiary', 'ngo'] } }),
      DonationRequest.countDocuments(),
      DonationRequest.countDocuments({ status: 'pending' }),
      DonationRequest.countDocuments({ status: 'approved' }),
      DonationRequest.countDocuments({ status: 'rejected' }),
      DonationRequest.countDocuments({ status: 'completed' }),
      DonationRequest.countDocuments({ isSuspicious: true }),
      User.countDocuments({ role: { $in: ['beneficiary', 'ngo'] }, status: 'pending_verification' }),
      Donation.countDocuments({ status: 'pending_verification' }),
      Donation.find()
        .sort({ createdAt: -1 })
        .limit(8)
        .populate('donorId', 'name email')
        .populate('requestId', 'title')
        .lean(),
      ActivityLog.find().sort({ createdAt: -1 }).limit(10).lean(),
      Donation.aggregate([
        { $match: { status: 'completed' } },
        {
          $group: {
            _id: {
              year: { $year: '$createdAt' },
              month: { $month: '$createdAt' },
            },
            amount: { $sum: '$amount' },
            count: { $sum: 1 },
          },
        },
        { $sort: { '_id.year': 1, '_id.month': 1 } },
        { $limit: 12 },
      ]),
      DonationRequest.aggregate([
        {
          $lookup: {
            from: 'categories',
            localField: 'categoryId',
            foreignField: '_id',
            as: 'category',
          },
        },
        { $unwind: { path: '$category', preserveNullAndEmptyArrays: true } },
        {
          $group: {
            _id: { $ifNull: ['$category.name', 'Uncategorized'] },
            count: { $sum: 1 },
            requiredTotal: { $sum: '$requiredAmount' },
          },
        },
        { $sort: { count: -1 } },
      ]),
      DonationRequest.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
    ]);

    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const donationsPerMonth = donationsPerMonthAgg.map((item) => ({
      month: `${monthNames[(item._id.month || 1) - 1]} ${item._id.year}`,
      amount: item.amount,
      count: item.count,
    }));

    const requestsByCategory = requestsByCategoryAgg.map((item) => ({
      category: item._id,
      count: item.count,
      requiredTotal: item.requiredTotal,
    }));

    const statusDistribution = statusDistributionAgg.map((item) => ({
      status: item._id,
      count: item.count,
    }));

    res.json({
      stats: {
        totalDonationsPKR: donationAgg[0]?.totalAmount || 0,
        completedDonationsCount: donationAgg[0]?.count || 0,
        totalDonors,
        totalBeneficiariesNgos,
        totalRequests,
        pendingRequests,
        approvedRequests,
        rejectedRequests,
        completedRequests,
        suspiciousRequests,
        pendingUsers,
        pendingDonations,
      },
      charts: {
        donationsPerMonth,
        requestsByCategory,
        statusDistribution,
      },
      recentDonations,
      recentActivity,
    });
  } catch (err) {
    console.error('[Admin] Dashboard error:', err);
    res.status(500).json({ error: 'Unable to load admin dashboard.' });
  }
});

router.get('/users', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { role = '', status = '', search = '' } = req.query as Record<string, string>;
    const filter: Record<string, unknown> = { role: { $ne: 'admin' } };

    if (role && ['donor', 'beneficiary', 'ngo'].includes(role)) {
      filter.role = role;
    }
    if (status && ['active', 'pending_verification', 'rejected', 'suspended'].includes(status)) {
      filter.status = status;
    }
    if (search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ name: rx }, { email: rx }, { organizationName: rx }, { city: rx }];
    }

    const users = await User.find(filter).sort({ createdAt: -1 }).lean();
    res.json({ users });
  } catch (err) {
    console.error('[Admin] Users error:', err);
    res.status(500).json({ error: 'Unable to load users.' });
  }
});

router.patch('/users/:id/status', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      res.status(400).json({ error: 'Invalid user ID.' });
      return;
    }

    const { status, rejectionReason } = req.body as { status?: string; rejectionReason?: string };
    if (!status || !['active', 'suspended', 'rejected', 'pending_verification'].includes(status)) {
      res.status(400).json({ error: 'Invalid user status.' });
      return;
    }

    const target = await User.findById(id);
    if (!target || target.role === 'admin') {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    target.status = status as 'active' | 'suspended' | 'rejected' | 'pending_verification';
    if (status === 'active') {
      target.verifiedBy = req.user!._id;
      target.verifiedAt = new Date();
      target.rejectionReason = '';
    }
    if (status === 'rejected' && rejectionReason) {
      target.rejectionReason = rejectionReason;
    }
    await target.save();

    await createNotification({
      userId: target._id,
      type: status === 'active' ? 'account_verified' : 'account_status',
      title: `Account Status Updated: ${status.replace('_', ' ')}`,
      message:
        status === 'active'
          ? 'Your account is now active and verified.'
          : status === 'suspended'
          ? 'Your account has been suspended by an administrator.'
          : `Your account status was updated to ${status}. ${rejectionReason || ''}`.trim(),
      relatedEntityType: 'User',
      relatedEntityId: String(target._id),
    });

    await logActivity({
      actorId: req.user!._id,
      actorRole: 'admin',
      actorEmail: req.user!.email,
      action: 'USER_STATUS_CHANGED',
      entityType: 'User',
      entityId: String(target._id),
      details: `Set ${target.email} status to ${status}`,
      req,
    });

    res.json({ message: 'User status updated.', user: target });
  } catch (err) {
    console.error('[Admin] User status error:', err);
    res.status(500).json({ error: 'Failed to update user status.' });
  }
});

router.delete('/users/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      res.status(400).json({ error: 'Invalid user ID.' });
      return;
    }

    const target = await User.findById(id);
    if (!target || target.role === 'admin') {
      res.status(404).json({ error: 'User not found or cannot delete administrator.' });
      return;
    }

    const hasConfirmedDonations = await Donation.exists({
      $or: [{ donorId: target._id }, { beneficiaryId: target._id }],
      status: 'completed',
    });
    if (hasConfirmedDonations) {
      res.status(400).json({
        error: 'Cannot delete a user with confirmed donation ledger records. Suspend the account instead to preserve audit history.',
      });
      return;
    }

    await target.deleteOne();

    await logActivity({
      actorId: req.user!._id,
      actorRole: 'admin',
      actorEmail: req.user!.email,
      action: 'USER_DELETED',
      entityType: 'User',
      entityId: id,
      details: `Deleted user account ${target.email}`,
      req,
    });

    res.json({ message: 'User deleted successfully.' });
  } catch (err) {
    console.error('[Admin] Delete user error:', err);
    res.status(500).json({ error: 'Failed to delete user.' });
  }
});

router.get('/verification-queue', async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const pendingUsers = await User.find({
      role: { $in: ['beneficiary', 'ngo'] },
      status: { $in: ['pending_verification', 'rejected'] },
    })
      .sort({ createdAt: 1 })
      .lean();

    const userIds = pendingUsers.map((u) => u._id);
    const docs = await DocumentFile.find({ ownerId: { $in: userIds } }).lean();

    const docsByUser = new Map<string, typeof docs>();
    for (const d of docs) {
      const k = String(d.ownerId);
      if (!docsByUser.has(k)) docsByUser.set(k, []);
      docsByUser.get(k)!.push(d);
    }

    const queue = pendingUsers.map((u) => ({
      ...u,
      documents: docsByUser.get(String(u._id)) || [],
    }));

    res.json({ queue });
  } catch (err) {
    console.error('[Admin] Verification queue error:', err);
    res.status(500).json({ error: 'Unable to load verification queue.' });
  }
});

router.patch('/verification-queue/:userId', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { userId } = req.params;
    if (!isValidObjectId(userId)) {
      res.status(400).json({ error: 'Invalid user ID.' });
      return;
    }

    const { decision, reason } = req.body as { decision?: 'approve' | 'reject'; reason?: string };
    if (decision !== 'approve' && decision !== 'reject') {
      res.status(400).json({ error: 'Decision must be approve or reject.' });
      return;
    }
    if (decision === 'reject' && !reason?.trim()) {
      res.status(400).json({ error: 'Please provide a rejection reason.' });
      return;
    }

    const user = await User.findById(userId);
    if (!user || !['beneficiary', 'ngo'].includes(user.role)) {
      res.status(404).json({ error: 'Applicant account not found.' });
      return;
    }

    if (decision === 'approve') {
      user.status = 'active';
      user.rejectionReason = '';
      user.verifiedBy = req.user!._id;
      user.verifiedAt = new Date();
      await DocumentFile.updateMany(
        { ownerId: user._id, docType: { $in: ['cnic', 'proof_of_need', 'ngo_certificate'] } },
        { $set: { status: 'verified' } }
      );
    } else {
      user.status = 'rejected';
      user.rejectionReason = reason!.trim();
      await DocumentFile.updateMany(
        { ownerId: user._id, docType: { $in: ['cnic', 'proof_of_need', 'ngo_certificate'] } },
        { $set: { status: 'rejected', adminNote: reason!.trim() } }
      );
    }
    await user.save();

    await createNotification({
      userId: user._id,
      type: decision === 'approve' ? 'account_verified' : 'account_rejected',
      title: decision === 'approve' ? 'Account Verified' : 'Account Verification Rejected',
      message:
        decision === 'approve'
          ? 'Your identity and documents have been verified. You can now submit donation requests.'
          : `Your verification application was rejected: ${reason!.trim()}`,
      relatedEntityType: 'User',
      relatedEntityId: String(user._id),
    });

    await logActivity({
      actorId: req.user!._id,
      actorRole: 'admin',
      actorEmail: req.user!.email,
      action: decision === 'approve' ? 'RECIPIENT_VERIFIED' : 'RECIPIENT_REJECTED',
      entityType: 'User',
      entityId: String(user._id),
      details: `${decision === 'approve' ? 'Verified' : 'Rejected'} ${user.role} (${user.email})`,
      req,
    });

    res.json({ message: `Applicant ${decision === 'approve' ? 'approved' : 'rejected'}.`, user });
  } catch (err) {
    console.error('[Admin] Verify queue error:', err);
    res.status(500).json({ error: 'Failed to process verification decision.' });
  }
});

router.get('/requests', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { status = '', suspicious = '', search = '' } = req.query as Record<string, string>;
    const filter: Record<string, unknown> = {};

    if (
      status &&
      ['pending', 'approved', 'rejected', 'changes_requested', 'completed', 'suspended'].includes(status)
    ) {
      filter.status = status;
    }
    if (suspicious === 'true') {
      filter.isSuspicious = true;
    }
    if (search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ title: rx }, { city: rx }, { description: rx }];
    }

    const requests = await DonationRequest.find(filter)
      .sort({ createdAt: -1 })
      .populate('categoryId', 'name')
      .populate('beneficiaryId', 'name email role organizationName city status')
      .populate('supportingDocIds', 'docType originalName status')
      .lean();

    res.json({ requests });
  } catch (err) {
    console.error('[Admin] Requests list error:', err);
    res.status(500).json({ error: 'Unable to load donation requests.' });
  }
});

router.patch('/requests/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      res.status(400).json({ error: 'Invalid request ID.' });
      return;
    }

    const { status, rejectionReason, adminNotes, isSuspicious, suspiciousReason, duplicateOfRequestId } =
      req.body as {
        status?: string;
        rejectionReason?: string;
        adminNotes?: string;
        isSuspicious?: boolean;
        suspiciousReason?: string;
        duplicateOfRequestId?: string;
      };

    const request = await DonationRequest.findById(id);
    if (!request) {
      res.status(404).json({ error: 'Donation request not found.' });
      return;
    }

    if (status) {
      if (
        !['pending', 'approved', 'rejected', 'changes_requested', 'completed', 'suspended'].includes(status)
      ) {
        res.status(400).json({ error: 'Invalid request status.' });
        return;
      }
      if (status === 'rejected' && !rejectionReason?.trim()) {
        res.status(400).json({ error: 'Please provide a rejection reason.' });
        return;
      }
      request.status = status as typeof request.status;
      if (status === 'approved') {
        request.verifiedBy = req.user!._id;
        request.verifiedAt = new Date();
        request.rejectionReason = '';
      }
      if (status === 'rejected') {
        request.rejectionReason = rejectionReason!.trim();
      }
    }

    if (adminNotes !== undefined) request.adminNotes = adminNotes;

    if (typeof isSuspicious === 'boolean') {
      request.isSuspicious = isSuspicious;
      request.suspiciousReason = isSuspicious ? suspiciousReason || 'Flagged for audit review' : '';
      if (isSuspicious && request.status === 'approved') {
        request.status = 'suspended';
      }
      if (duplicateOfRequestId && isValidObjectId(duplicateOfRequestId)) {
        request.duplicateOfRequestId = duplicateOfRequestId as unknown as typeof request.duplicateOfRequestId;
      }
    }

    await request.save();

    if (status) {
      const notifType =
        status === 'approved'
          ? 'request_approved'
          : status === 'rejected'
          ? 'request_rejected'
          : 'request_changes';
      await createNotification({
        userId: request.beneficiaryId,
        type: notifType,
        title: `Donation Request ${status.replace('_', ' ').toUpperCase()}`,
        message:
          status === 'approved'
            ? `Your request "${request.title}" is now verified and live for donors.`
            : status === 'rejected'
            ? `Your request "${request.title}" was rejected: ${request.rejectionReason}`
            : `Administrator update on "${request.title}": status set to ${status.replace('_', ' ')}. ${
                adminNotes || ''
              }`.trim(),
        relatedEntityType: 'DonationRequest',
        relatedEntityId: String(request._id),
      });
    }

    await logActivity({
      actorId: req.user!._id,
      actorRole: 'admin',
      actorEmail: req.user!.email,
      action: isSuspicious ? 'REQUEST_FLAGGED_SUSPICIOUS' : 'REQUEST_REVIEWED',
      entityType: 'DonationRequest',
      entityId: String(request._id),
      details: `Updated "${request.title}" -> status: ${request.status}${
        request.isSuspicious ? ` [SUSPICIOUS: ${request.suspiciousReason}]` : ''
      }`,
      req,
    });

    res.json({ message: 'Donation request updated.', request });
  } catch (err) {
    console.error('[Admin] Update request error:', err);
    res.status(500).json({ error: 'Failed to update donation request.' });
  }
});

router.delete('/requests/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      res.status(400).json({ error: 'Invalid request ID.' });
      return;
    }

    const request = await DonationRequest.findById(id);
    if (!request) {
      res.status(404).json({ error: 'Donation request not found.' });
      return;
    }

    if (request.collectedAmount > 0) {
      res.status(400).json({
        error: 'Cannot delete a request with confirmed donations. Suspend it instead to keep financial audit records intact.',
      });
      return;
    }

    await request.deleteOne();

    await logActivity({
      actorId: req.user!._id,
      actorRole: 'admin',
      actorEmail: req.user!.email,
      action: 'REQUEST_DELETED',
      entityType: 'DonationRequest',
      entityId: id,
      details: `Deleted request "${request.title}"`,
      req,
    });

    res.json({ message: 'Donation request deleted.' });
  } catch (err) {
    console.error('[Admin] Delete request error:', err);
    res.status(500).json({ error: 'Failed to delete donation request.' });
  }
});

router.get('/donations', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { status = '' } = req.query as { status?: string };
    const filter: Record<string, unknown> = {};
    if (status && ['pending_verification', 'completed', 'rejected'].includes(status)) {
      filter.status = status;
    }

    const donations = await Donation.find(filter)
      .sort({ createdAt: -1 })
      .populate('donorId', 'name email phone')
      .populate('beneficiaryId', 'name email organizationName')
      .populate('requestId', 'title requiredAmount collectedAmount status')
      .lean();

    res.json({ donations });
  } catch (err) {
    console.error('[Admin] Donations list error:', err);
    res.status(500).json({ error: 'Unable to load donations.' });
  }
});

router.patch('/donations/:id/verify', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      res.status(400).json({ error: 'Invalid donation ID.' });
      return;
    }

    const { decision, rejectionReason } = req.body as {
      decision?: 'completed' | 'rejected';
      rejectionReason?: string;
    };

    if (decision !== 'completed' && decision !== 'rejected') {
      res.status(400).json({ error: 'Decision must be completed or rejected.' });
      return;
    }

    const donation = await Donation.findById(id);
    if (!donation) {
      res.status(404).json({ error: 'Donation record not found.' });
      return;
    }

    // Immutable once confirmed
    if (donation.status === 'completed') {
      res.status(400).json({
        error: 'Confirmed donation records are immutable and cannot be modified.',
      });
      return;
    }

    if (decision === 'rejected' && !rejectionReason?.trim()) {
      res.status(400).json({ error: 'Please specify a rejection reason.' });
      return;
    }

    const request = await DonationRequest.findById(donation.requestId);
    if (!request) {
      res.status(404).json({ error: 'Linked donation request not found.' });
      return;
    }

    if (decision === 'completed') {
      if (request.status !== 'approved') {
        res.status(400).json({
          error: 'Cannot confirm donation because the target request is no longer active/approved.',
        });
        return;
      }

      donation.status = 'completed';
      donation.verifiedBy = req.user!._id;
      donation.verifiedAt = new Date();
      donation.rejectionReason = '';
      await donation.save();

      request.collectedAmount += donation.amount;
      const reachedTarget = request.collectedAmount >= request.requiredAmount;
      if (reachedTarget) {
        request.status = 'completed';
      }
      await request.save();

      // Notify donor
      await createNotification({
        userId: donation.donorId,
        type: 'donation_confirmed',
        title: 'Donation Confirmed',
        message: `Your donation ${donation.transactionId} of PKR ${donation.amount.toLocaleString()} for "${request.title}" has been verified.`,
        relatedEntityType: 'Donation',
        relatedEntityId: String(donation._id),
      });

      // Notify beneficiary
      await createNotification({
        userId: donation.beneficiaryId,
        type: 'donation_received',
        title: 'New Verified Donation Received',
        message: `PKR ${donation.amount.toLocaleString()} (${donation.transactionId}) has been credited to "${request.title}".`,
        relatedEntityType: 'DonationRequest',
        relatedEntityId: String(request._id),
      });

      if (reachedTarget) {
        await createNotification({
          userId: donation.beneficiaryId,
          type: 'request_completed',
          title: 'Funding Goal Reached',
          message: `Your request "${request.title}" has reached 100% of its PKR ${request.requiredAmount.toLocaleString()} goal!`,
          relatedEntityType: 'DonationRequest',
          relatedEntityId: String(request._id),
        });
      }
    } else {
      donation.status = 'rejected';
      donation.verifiedBy = req.user!._id;
      donation.verifiedAt = new Date();
      donation.rejectionReason = rejectionReason!.trim();
      await donation.save();

      await createNotification({
        userId: donation.donorId,
        type: 'donation_rejected',
        title: 'Donation Verification Failed',
        message: `Donation ${donation.transactionId} could not be verified: ${donation.rejectionReason}`,
        relatedEntityType: 'Donation',
        relatedEntityId: String(donation._id),
      });
    }

    await logActivity({
      actorId: req.user!._id,
      actorRole: 'admin',
      actorEmail: req.user!.email,
      action: decision === 'completed' ? 'DONATION_CONFIRMED' : 'DONATION_REJECTED',
      entityType: 'Donation',
      entityId: String(donation._id),
      details: `${donation.transactionId} (PKR ${donation.amount}) marked ${decision}`,
      req,
    });

    res.json({ message: `Donation marked ${decision}.`, donation });
  } catch (err) {
    console.error('[Admin] Verify donation error:', err);
    res.status(500).json({ error: 'Failed to process donation verification.' });
  }
});

router.get('/usage-records', async (_req: AuthenticatedRequest, res: Response) => {
  try {
    const records = await UsageRecord.find()
      .sort({ createdAt: -1 })
      .populate('requestId', 'title requiredAmount collectedAmount spentAmount status')
      .populate('beneficiaryId', 'name email organizationName')
      .lean();

    const enriched = records.map((rec) => {
      const reqObj = rec.requestId as {
        collectedAmount?: number;
        spentAmount?: number;
      } | null;
      const hasDiscrepancy = reqObj ? (reqObj.spentAmount || 0) > (reqObj.collectedAmount || 0) : false;
      return { ...rec, hasDiscrepancy };
    });

    res.json({ records: enriched });
  } catch (err) {
    console.error('[Admin] Usage records error:', err);
    res.status(500).json({ error: 'Unable to fetch usage records.' });
  }
});

router.patch('/usage-records/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      res.status(400).json({ error: 'Invalid usage record ID.' });
      return;
    }

    const { status, flagReason } = req.body as { status?: 'verified' | 'flagged'; flagReason?: string };
    if (status !== 'verified' && status !== 'flagged') {
      res.status(400).json({ error: 'Status must be verified or flagged.' });
      return;
    }

    const record = await UsageRecord.findById(id);
    if (!record) {
      res.status(404).json({ error: 'Usage record not found.' });
      return;
    }

    record.status = status;
    record.flagReason = status === 'flagged' ? flagReason || 'Flagged for discrepancy review' : '';
    record.reviewedBy = req.user!._id;
    record.reviewedAt = new Date();
    await record.save();

    await logActivity({
      actorId: req.user!._id,
      actorRole: 'admin',
      actorEmail: req.user!.email,
      action: status === 'verified' ? 'USAGE_VERIFIED' : 'USAGE_FLAGGED',
      entityType: 'UsageRecord',
      entityId: String(record._id),
      details: `Usage record "${record.purpose}" marked ${status}`,
      req,
    });

    res.json({ message: `Usage record marked ${status}.`, record });
  } catch (err) {
    console.error('[Admin] Usage verify error:', err);
    res.status(500).json({ error: 'Failed to update usage record.' });
  }
});

router.get('/categories', async (_req: AuthenticatedRequest, res: Response) => {
  const categories = await Category.find().sort({ name: 1 }).lean();
  res.json({ categories });
});

router.post('/categories', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { name, description } = req.body as { name?: string; description?: string };
    if (!name || !name.trim()) {
      res.status(400).json({ error: 'Category name is required.' });
      return;
    }
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const created = await Category.create({ name: name.trim(), slug, description: description || '' });

    await logActivity({
      actorId: req.user!._id,
      actorRole: 'admin',
      actorEmail: req.user!.email,
      action: 'CATEGORY_CREATED',
      entityType: 'Category',
      entityId: String(created._id),
      details: `Created category ${created.name}`,
      req,
    });

    res.status(201).json({ category: created });
  } catch {
    res.status(409).json({ error: 'A category with that name already exists.' });
  }
});

router.put('/categories/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      res.status(400).json({ error: 'Invalid category ID.' });
      return;
    }
    const { name, description, isActive } = req.body as {
      name?: string;
      description?: string;
      isActive?: boolean;
    };
    const cat = await Category.findById(id);
    if (!cat) {
      res.status(404).json({ error: 'Category not found.' });
      return;
    }
    if (name) {
      cat.name = name.trim();
      cat.slug = name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');
    }
    if (description !== undefined) cat.description = description;
    if (typeof isActive === 'boolean') cat.isActive = isActive;
    await cat.save();

    res.json({ category: cat });
  } catch {
    res.status(400).json({ error: 'Failed to update category.' });
  }
});

router.delete('/categories/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      res.status(400).json({ error: 'Invalid category ID.' });
      return;
    }
    const inUse = await DonationRequest.exists({ categoryId: id });
    if (inUse) {
      res.status(400).json({ error: 'Cannot delete a category assigned to existing requests. Deactivate it instead.' });
      return;
    }
    await Category.findByIdAndDelete(id);
    res.json({ message: 'Category deleted.' });
  } catch {
    res.status(500).json({ error: 'Failed to delete category.' });
  }
});

router.get('/payment-methods', async (_req: AuthenticatedRequest, res: Response) => {
  const methods = await PaymentMethodConfig.find().sort({ method: 1 }).lean();
  res.json({ paymentMethods: methods });
});

router.put('/payment-methods/:method', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const method = req.params.method as PaymentMethodKey;
    if (!['bank_transfer', 'jazzcash', 'easypaisa'].includes(method)) {
      res.status(400).json({ error: 'Invalid payment method key.' });
      return;
    }
    const { displayName, accountTitle, accountNumber, ibanOrBranch, instructions, isActive } = req.body as Record<
      string,
      unknown
    >;

    const updated = await PaymentMethodConfig.findOneAndUpdate(
      { method },
      {
        $set: {
          displayName: String(displayName || method),
          accountTitle: String(accountTitle || ''),
          accountNumber: String(accountNumber || ''),
          ibanOrBranch: String(ibanOrBranch || ''),
          instructions: String(instructions || ''),
          isActive: Boolean(isActive),
          updatedBy: req.user!._id,
        },
      },
      { new: true }
    );

    await logActivity({
      actorId: req.user!._id,
      actorRole: 'admin',
      actorEmail: req.user!.email,
      action: 'PAYMENT_CONFIG_UPDATED',
      entityType: 'PaymentMethodConfig',
      entityId: String(updated?._id || ''),
      details: `Updated ${method} payment configuration`,
      req,
    });

    res.json({ paymentMethod: updated });
  } catch {
    res.status(500).json({ error: 'Failed to update payment configuration.' });
  }
});

router.get('/reports/export', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { type = 'donations', startDate = '', endDate = '' } = req.query as Record<string, string>;
    const dateFilter: Record<string, unknown> = {};
    if (startDate || endDate) {
      const range: Record<string, Date> = {};
      if (startDate) range.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        range.$lte = end;
      }
      dateFilter.createdAt = range;
    }

    let rows: Record<string, unknown>[] = [];
    if (type === 'donations') {
      const data = await Donation.find(dateFilter)
        .sort({ createdAt: -1 })
        .populate('donorId', 'name email')
        .populate('requestId', 'title city')
        .lean();
      rows = data.map((d) => ({
        TransactionID: d.transactionId,
        Date: new Date(d.createdAt).toISOString().slice(0, 10),
        Donor: (d.donorId as { name?: string })?.name || 'N/A',
        Request: (d.requestId as { title?: string })?.title || 'N/A',
        AmountPKR: d.amount,
        Method: d.paymentMethod,
        Reference: d.paymentReference,
        Status: d.status,
      }));
    } else if (type === 'requests') {
      const data = await DonationRequest.find(dateFilter)
        .sort({ createdAt: -1 })
        .populate('categoryId', 'name')
        .populate('beneficiaryId', 'name organizationName')
        .lean();
      rows = data.map((r) => ({
        Title: r.title,
        Category: (r.categoryId as { name?: string })?.name || 'N/A',
        Recipient:
          (r.beneficiaryId as { organizationName?: string; name?: string })?.organizationName ||
          (r.beneficiaryId as { name?: string })?.name ||
          'N/A',
        City: r.city,
        RequiredPKR: r.requiredAmount,
        CollectedPKR: r.collectedAmount,
        SpentPKR: r.spentAmount,
        Status: r.status,
        CreatedAt: new Date(r.createdAt).toISOString().slice(0, 10),
      }));
    } else if (type === 'users') {
      const data = await User.find({ ...dateFilter, role: { $ne: 'admin' } })
        .sort({ createdAt: -1 })
        .lean();
      rows = data.map((u) => ({
        Name: u.name,
        Email: u.email,
        Role: u.role,
        Organization: u.organizationName || '-',
        City: u.city,
        Phone: u.phone,
        Status: u.status,
        Joined: new Date(u.createdAt).toISOString().slice(0, 10),
      }));
    } else if (type === 'usage') {
      const data = await UsageRecord.find(dateFilter)
        .sort({ createdAt: -1 })
        .populate('requestId', 'title')
        .populate('beneficiaryId', 'name organizationName')
        .lean();
      rows = data.map((u) => ({
        Request: (u.requestId as { title?: string })?.title || 'N/A',
        Recipient:
          (u.beneficiaryId as { organizationName?: string; name?: string })?.organizationName ||
          (u.beneficiaryId as { name?: string })?.name ||
          'N/A',
        Purpose: u.purpose,
        AmountSpentPKR: u.amountSpent,
        BillReference: u.billReference,
        Status: u.status,
        Date: new Date(u.createdAt).toISOString().slice(0, 10),
      }));
    } else {
      res.status(400).json({ error: 'Invalid report type.' });
      return;
    }

    await logActivity({
      actorId: req.user!._id,
      actorRole: 'admin',
      actorEmail: req.user!.email,
      action: 'REPORT_GENERATED',
      entityType: 'Report',
      details: `Generated ${type} report (${rows.length} records)`,
      req,
    });

    res.json({ type, count: rows.length, rows });
  } catch (err) {
    console.error('[Admin] Report export error:', err);
    res.status(500).json({ error: 'Failed to generate report.' });
  }
});

router.get('/activity-logs', async (_req: AuthenticatedRequest, res: Response) => {
  const logs = await ActivityLog.find().sort({ createdAt: -1 }).limit(150).lean();
  res.json({ logs });
});

router.get('/contact-messages', async (_req: AuthenticatedRequest, res: Response) => {
  const messages = await ContactMessage.find().sort({ createdAt: -1 }).limit(100).lean();
  res.json({ messages });
});

router.patch('/contact-messages/:id', async (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    res.status(400).json({ error: 'Invalid message ID.' });
    return;
  }
  const updated = await ContactMessage.findByIdAndUpdate(
    id,
    { $set: { status: 'reviewed' } },
    { new: true }
  ).lean();
  res.json({ message: updated });
});

export default router;
