import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { Router, type Request, type Response } from 'express';
import validator from 'validator';
import {
  authenticate,
  clearAuthCookie,
  setAuthCookie,
  signAuthToken,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import { authRateLimiter, codeSendRateLimiter } from '../middleware/rateLimit.ts';
import { uploadMiddleware } from '../middleware/upload.ts';
import { DocumentFile, type DocType } from '../models/Document.ts';
import { User, type IUser } from '../models/User.ts';
import { VerificationCode } from '../models/VerificationCode.ts';
import { logActivity } from '../services/activityService.ts';
import { sendVerificationCodeEmail } from '../services/emailService.ts';

const router = Router();

function hashCode(code: string): string {
  return crypto.createHash('sha256').update(code.trim()).digest('hex');
}

function serializeUser(user: IUser) {
  return {
    _id: String(user._id),
    name: user.name,
    email: user.email,
    phone: user.phone,
    address: user.address,
    city: user.city,
    role: user.role,
    status: user.status,
    emailVerified: user.emailVerified,
    avatarUrl: user.avatarUrl,
    organizationName: user.organizationName,
    registrationNumber: user.registrationNumber,
    missionStatement: user.missionStatement,
    rejectionReason: user.rejectionReason,
    createdAt: user.createdAt,
  };
}

async function consumeVerificationCode(
  email: string,
  code: string,
  purpose: 'signup' | 'password_reset'
): Promise<{ valid: boolean; error?: string }> {
  const record = await VerificationCode.findOne({
    email: email.toLowerCase(),
    purpose,
    used: false,
    expiresAt: { $gt: new Date() },
  }).sort({ createdAt: -1 });

  if (!record) {
    return { valid: false, error: 'Verification code is invalid or expired. Please request a new code.' };
  }

  if (record.attempts >= 5) {
    return { valid: false, error: 'Too many invalid code attempts. Please request a new code.' };
  }

  if (record.codeHash !== hashCode(code)) {
    record.attempts += 1;
    await record.save();
    return { valid: false, error: 'Incorrect verification code.' };
  }

  record.used = true;
  await record.save();
  return { valid: true };
}

router.post('/send-code', codeSendRateLimiter, async (req: Request, res: Response) => {
  try {
    const { email, purpose = 'signup' } = req.body as { email?: string; purpose?: 'signup' | 'password_reset' };
    if (!email || !validator.isEmail(email)) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (purpose !== 'signup' && purpose !== 'password_reset') {
      res.status(400).json({ error: 'Invalid verification purpose.' });
      return;
    }

    const normalizedEmail = email.toLowerCase().trim();

    if (purpose === 'signup') {
      const existing = await User.findOne({ email: normalizedEmail }).lean();
      if (existing) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }
    } else {
      const existing = await User.findOne({ email: normalizedEmail }).lean();
      if (!existing) {
        // Return generic message to prevent email enumeration
        res.json({ message: 'If an account exists for that email, a verification code has been sent.' });
        return;
      }
    }

    const code = String(crypto.randomInt(100000, 999999));
    await VerificationCode.updateMany(
      { email: normalizedEmail, purpose, used: false },
      { $set: { used: true } }
    );
    await VerificationCode.create({
      email: normalizedEmail,
      codeHash: hashCode(code),
      purpose,
      expiresAt: new Date(Date.now() + 15 * 60 * 1000),
    });

    const sendResult = await sendVerificationCodeEmail(normalizedEmail, code, purpose);

    res.json({
      message: sendResult.sent
        ? 'Verification code sent to your email address.'
        : 'Verification code generated. Configure SMTP settings in .env for email delivery.',
      smtpConfigured: sendResult.smtpConfigured,
      previewUrl: sendResult.previewUrl,
    });
  } catch (err) {
    console.error('[Auth] Send code error:', err);
    res.status(500).json({ error: 'Failed to send verification code.' });
  }
});

router.post('/signup/donor', authRateLimiter, async (req: Request, res: Response) => {
  try {
    const { name, phone, address, city, email, password, confirmPassword, verificationCode } =
      req.body as Record<string, string>;

    if (!name || !phone || !address || !email || !password || !confirmPassword || !verificationCode) {
      res.status(400).json({ error: 'All required fields including verification code must be filled.' });
      return;
    }
    if (!validator.isEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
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
    const existing = await User.findOne({ email: normalizedEmail }).lean();
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const codeCheck = await consumeVerificationCode(normalizedEmail, verificationCode, 'signup');
    if (!codeCheck.valid) {
      res.status(400).json({ error: codeCheck.error });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({
      name,
      email: normalizedEmail,
      phone,
      address,
      city: city || 'Sheikhupura',
      role: 'donor',
      status: 'active',
      emailVerified: true,
      passwordHash,
    });

    await logActivity({
      actorId: user._id,
      actorRole: user.role,
      actorEmail: user.email,
      action: 'DONOR_REGISTERED',
      entityType: 'User',
      entityId: String(user._id),
      details: `New donor account registered: ${user.name}`,
      req,
    });

    const token = signAuthToken(user);
    setAuthCookie(req, res, token);

    res.status(201).json({
      message: 'Donor account created successfully.',
      token,
      user: serializeUser(user),
    });
  } catch (err) {
    console.error('[Auth] Donor signup error:', err);
    res.status(500).json({ error: 'Unable to create donor account.' });
  }
});

router.post(
  '/signup/recipient',
  authRateLimiter,
  uploadMiddleware.fields([
    { name: 'cnic', maxCount: 1 },
    { name: 'proofOfNeed', maxCount: 1 },
    { name: 'ngoCertificate', maxCount: 1 },
  ]),
  async (req: Request, res: Response) => {
    try {
      const {
        role,
        name,
        phone,
        address,
        city,
        email,
        password,
        confirmPassword,
        verificationCode,
        organizationName,
        registrationNumber,
        missionStatement,
      } = req.body as Record<string, string>;

      if (role !== 'beneficiary' && role !== 'ngo') {
        res.status(400).json({ error: 'Recipient role must be beneficiary or ngo.' });
        return;
      }
      if (!name || !phone || !address || !email || !password || !confirmPassword || !verificationCode) {
        res.status(400).json({ error: 'All personal/contact fields and verification code are required.' });
        return;
      }
      if (!validator.isEmail(email)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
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

      const files = req.files as Record<string, Express.Multer.File[]> | undefined;
      const cnicFile = files?.cnic?.[0];
      const proofFile = files?.proofOfNeed?.[0];
      const ngoCertFile = files?.ngoCertificate?.[0];

      if (!cnicFile || !proofFile) {
        res.status(400).json({ error: 'CNIC copy and Proof of Need documents are required.' });
        return;
      }
      if (role === 'ngo' && (!ngoCertFile || !organizationName || !registrationNumber)) {
        res.status(400).json({
          error: 'NGOs must provide organization name, registration number, and NGO registration certificate.',
        });
        return;
      }

      const normalizedEmail = email.toLowerCase().trim();
      const existing = await User.findOne({ email: normalizedEmail }).lean();
      if (existing) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      const codeCheck = await consumeVerificationCode(normalizedEmail, verificationCode, 'signup');
      if (!codeCheck.valid) {
        res.status(400).json({ error: codeCheck.error });
        return;
      }

      const passwordHash = await bcrypt.hash(password, 12);
      const user = await User.create({
        name,
        email: normalizedEmail,
        phone,
        address,
        city: city || 'Sheikhupura',
        role,
        status: 'pending_verification',
        emailVerified: true,
        passwordHash,
        organizationName: role === 'ngo' ? organizationName : '',
        registrationNumber: role === 'ngo' ? registrationNumber : '',
        missionStatement: role === 'ngo' ? missionStatement || '' : '',
      });

      const docPayloads: Array<{
        ownerId: typeof user._id;
        docType: DocType;
        originalName: string;
        storedFilename: string;
        mimeType: string;
        sizeBytes: number;
        isSensitive: boolean;
      }> = [
        {
          ownerId: user._id,
          docType: 'cnic',
          originalName: cnicFile.originalname,
          storedFilename: cnicFile.filename,
          mimeType: cnicFile.mimetype,
          sizeBytes: cnicFile.size,
          isSensitive: true,
        },
        {
          ownerId: user._id,
          docType: 'proof_of_need',
          originalName: proofFile.originalname,
          storedFilename: proofFile.filename,
          mimeType: proofFile.mimetype,
          sizeBytes: proofFile.size,
          isSensitive: true,
        },
      ];

      if (ngoCertFile) {
        docPayloads.push({
          ownerId: user._id,
          docType: 'ngo_certificate',
          originalName: ngoCertFile.originalname,
          storedFilename: ngoCertFile.filename,
          mimeType: ngoCertFile.mimetype,
          sizeBytes: ngoCertFile.size,
          isSensitive: true,
        });
      }

      await DocumentFile.insertMany(docPayloads);

      await logActivity({
        actorId: user._id,
        actorRole: user.role,
        actorEmail: user.email,
        action: 'RECIPIENT_REGISTERED_PENDING',
        entityType: 'User',
        entityId: String(user._id),
        details: `${role.toUpperCase()} account created and queued for admin verification`,
        req,
      });

      const token = signAuthToken(user);
      setAuthCookie(req, res, token);

      res.status(201).json({
        message: 'Account created and submitted for administrator verification.',
        token,
        user: serializeUser(user),
      });
    } catch (err) {
      console.error('[Auth] Recipient signup error:', err);
      res.status(500).json({ error: 'Unable to complete registration.' });
    }
  }
);

router.post('/login', authRateLimiter, async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+passwordHash');
    if (!user) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (user.role === 'admin') {
      res.status(403).json({ error: 'Administrators must sign in through the dedicated Admin Login page.' });
      return;
    }

    if (user.status === 'suspended') {
      res.status(403).json({ error: 'Your account has been suspended. Please contact support.' });
      return;
    }

    const matches = await bcrypt.compare(password, user.passwordHash);
    if (!matches) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    await logActivity({
      actorId: user._id,
      actorRole: user.role,
      actorEmail: user.email,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: String(user._id),
      details: `${user.role} signed in`,
      req,
    });

    const token = signAuthToken(user);
    setAuthCookie(req, res, token);

    res.json({
      token,
      user: serializeUser(user),
    });
  } catch (err) {
    console.error('[Auth] Login error:', err);
    res.status(500).json({ error: 'Authentication failed.' });
  }
});

router.post('/forgot-password', authRateLimiter, async (req: Request, res: Response) => {
  try {
    const { email, code, newPassword, confirmPassword } = req.body as Record<string, string>;
    if (!email || !code || !newPassword || !confirmPassword) {
      res.status(400).json({ error: 'Email, verification code, and both password fields are required.' });
      return;
    }
    if (!validator.isEmail(email)) {
      res.status(400).json({ error: 'Valid email is required.' });
      return;
    }
    if (newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters long.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
    if (!user) {
      res.status(400).json({ error: 'Invalid email or verification code.' });
      return;
    }

    const check = await consumeVerificationCode(normalizedEmail, code, 'password_reset');
    if (!check.valid) {
      res.status(400).json({ error: check.error });
      return;
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    await user.save();

    await logActivity({
      actorId: user._id,
      actorRole: user.role,
      actorEmail: user.email,
      action: 'PASSWORD_RESET',
      entityType: 'User',
      entityId: String(user._id),
      details: 'Password reset via email verification code',
      req,
    });

    res.json({ message: 'Your password has been reset successfully. You may now sign in.' });
  } catch (err) {
    console.error('[Auth] Forgot password error:', err);
    res.status(500).json({ error: 'Unable to reset password.' });
  }
});

router.post('/change-password', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { oldPassword, newPassword, confirmPassword } = req.body as Record<string, string>;
    if (!oldPassword || !newPassword || !confirmPassword) {
      res.status(400).json({ error: 'Old password, new password, and confirmation are required.' });
      return;
    }
    if (newPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      res.status(400).json({ error: 'New passwords do not match.' });
      return;
    }

    const user = await User.findById(req.user!._id).select('+passwordHash');
    if (!user) {
      res.status(404).json({ error: 'User not found.' });
      return;
    }

    const matches = await bcrypt.compare(oldPassword, user.passwordHash);
    if (!matches) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    await user.save();

    await logActivity({
      actorId: user._id,
      actorRole: user.role,
      actorEmail: user.email,
      action: 'PASSWORD_CHANGED',
      entityType: 'User',
      entityId: String(user._id),
      details: 'Account password updated by user',
      req,
    });

    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    console.error('[Auth] Change password error:', err);
    res.status(500).json({ error: 'Failed to update password.' });
  }
});

router.get('/me', authenticate, async (req: AuthenticatedRequest, res: Response) => {
  res.json({ user: serializeUser(req.user!) });
});

router.put(
  '/profile',
  authenticate,
  uploadMiddleware.single('avatar'),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { name, phone, address, city, organizationName, registrationNumber, missionStatement } =
        req.body as Record<string, string>;

      const user = await User.findById(req.user!._id);
      if (!user) {
        res.status(404).json({ error: 'User not found.' });
        return;
      }

      if (name) user.name = name;
      if (phone) user.phone = phone;
      if (address) user.address = address;
      if (city) user.city = city;

      if (user.role === 'ngo') {
        if (organizationName !== undefined) user.organizationName = organizationName;
        if (registrationNumber !== undefined) user.registrationNumber = registrationNumber;
        if (missionStatement !== undefined) user.missionStatement = missionStatement;
      }

      if (req.file) {
        const doc = await DocumentFile.create({
          ownerId: user._id,
          docType: 'avatar',
          originalName: req.file.originalname,
          storedFilename: req.file.filename,
          mimeType: req.file.mimetype,
          sizeBytes: req.file.size,
          isSensitive: false,
          status: 'verified',
        });
        user.avatarUrl = `/api/documents/${doc._id}/file`;
      }

      await user.save();

      await logActivity({
        actorId: user._id,
        actorRole: user.role,
        actorEmail: user.email,
        action: 'PROFILE_UPDATED',
        entityType: 'User',
        entityId: String(user._id),
        details: 'Profile details updated',
        req,
      });

      res.json({ message: 'Profile updated successfully.', user: serializeUser(user) });
    } catch (err) {
      console.error('[Auth] Profile update error:', err);
      res.status(500).json({ error: 'Failed to update profile.' });
    }
  }
);

router.post('/logout', (req: Request, res: Response) => {
  clearAuthCookie(req, res);
  res.json({ message: 'Logged out securely.' });
});

export default router;
