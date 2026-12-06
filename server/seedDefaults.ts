import bcrypt from 'bcryptjs';
import { env } from './config/env.ts';
import { Category } from './models/Category.ts';
import { PaymentMethodConfig } from './models/PaymentMethodConfig.ts';
import { User } from './models/User.ts';

const DEFAULT_CATEGORIES = [
  { name: 'Education', slug: 'education', description: 'Tuition fees, textbooks, uniforms, and school supplies.' },
  { name: 'Medical', slug: 'medical', description: 'Surgeries, hospital bills, diagnostics, and essential medicines.' },
  { name: 'Food', slug: 'food', description: 'Monthly ration packages and community meal distribution.' },
  { name: 'Shelter', slug: 'shelter', description: 'Emergency housing support, roof repairs, and rent assistance.' },
  { name: 'Emergency', slug: 'emergency', description: 'Urgent disaster relief, flood aid, and immediate crisis help.' },
  { name: 'Clean Water', slug: 'clean-water', description: 'Community hand pumps, filtration units, and safe drinking water.' },
];

const DEFAULT_PAYMENT_METHODS = [
  {
    method: 'bank_transfer' as const,
    displayName: 'Bank Transfer (IBFT)',
    accountTitle: 'Transparent Donation System Trust',
    accountNumber: 'Configure in Admin -> Settings',
    ibanOrBranch: 'Configure IBAN in Admin Panel',
    instructions: 'Transfer via bank app or branch deposit and upload your receipt / transaction reference.',
    isActive: true,
  },
  {
    method: 'jazzcash' as const,
    displayName: 'JazzCash Mobile Wallet',
    accountTitle: 'Transparent Donation System',
    accountNumber: 'Configure in Admin -> Settings',
    ibanOrBranch: 'JazzCash Merchant / Wallet',
    instructions: 'Send funds via JazzCash app and enter the TID transaction ID with screenshot proof.',
    isActive: true,
  },
  {
    method: 'easypaisa' as const,
    displayName: 'Easypaisa Mobile Wallet',
    accountTitle: 'Transparent Donation System',
    accountNumber: 'Configure in Admin -> Settings',
    ibanOrBranch: 'Easypaisa Wallet',
    instructions: 'Send funds via Easypaisa app and enter the TID transaction ID with screenshot proof.',
    isActive: true,
  },
];

export async function ensureSystemDefaults(): Promise<void> {
  // 1. Seed default categories if missing
  for (const cat of DEFAULT_CATEGORIES) {
    await Category.updateOne(
      { slug: cat.slug },
      { $setOnInsert: cat },
      { upsert: true }
    );
  }

  // 2. Seed default configurable payment methods if missing
  for (const pm of DEFAULT_PAYMENT_METHODS) {
    await PaymentMethodConfig.updateOne(
      { method: pm.method },
      { $setOnInsert: pm },
      { upsert: true }
    );
  }

  // 3. Seed first Admin ONLY from environment variables (never hardcoded password)
  if (env.adminSeedEmail && env.adminSeedPassword) {
    if (env.adminSeedPassword.length < 8) {
      console.warn('[Seed] ADMIN_SEED_PASSWORD must be at least 8 characters; skipping env admin seed.');
      return;
    }
    const existing = await User.findOne({ email: env.adminSeedEmail, role: 'admin' });
    const passwordHash = await bcrypt.hash(env.adminSeedPassword, 12);
    if (!existing) {
      await User.create({
        name: 'System Administrator',
        email: env.adminSeedEmail,
        phone: '+92-000-0000000',
        address: 'Administrative Headquarters',
        city: 'Sheikhupura',
        role: 'admin',
        status: 'active',
        emailVerified: true,
        passwordHash,
      });
      console.log(`[Seed] Initial Admin account created for ${env.adminSeedEmail}`);
    } else {
      // Keep env-configured admin credentials synchronized
      existing.passwordHash = passwordHash;
      existing.status = 'active';
      existing.emailVerified = true;
      await existing.save();
    }
  }
}
