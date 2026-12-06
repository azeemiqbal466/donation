export type UserRole = 'donor' | 'beneficiary' | 'ngo' | 'admin';
export type AccountStatus = 'active' | 'pending_verification' | 'rejected' | 'suspended';

export interface UserProfile {
  _id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  role: UserRole;
  status: AccountStatus;
  emailVerified?: boolean;
  avatarUrl?: string;
  organizationName?: string;
  registrationNumber?: string;
  missionStatement?: string;
  rejectionReason?: string;
  createdAt?: string;
}

export interface CategoryItem {
  _id: string;
  name: string;
  slug: string;
  description: string;
  isActive: boolean;
}

export interface PaymentMethodItem {
  _id: string;
  method: 'bank_transfer' | 'jazzcash' | 'easypaisa';
  displayName: string;
  accountTitle: string;
  accountNumber: string;
  ibanOrBranch: string;
  instructions: string;
  isActive: boolean;
}

export interface DocumentMeta {
  _id: string;
  docType: string;
  originalName?: string;
  status: 'pending' | 'verified' | 'rejected';
  adminNote?: string;
  createdAt?: string;
}

export interface DonationRequestItem {
  _id: string;
  beneficiaryId: {
    _id: string;
    name: string;
    email?: string;
    role: UserRole;
    city: string;
    organizationName?: string;
    registrationNumber?: string;
    missionStatement?: string;
    status: AccountStatus;
    verifiedAt?: string;
  };
  title: string;
  categoryId: {
    _id: string;
    name: string;
    slug?: string;
  };
  description: string;
  city: string;
  urgency: 'normal' | 'urgent' | 'critical';
  requiredAmount: number;
  collectedAmount: number;
  spentAmount: number;
  deadline: string;
  coverImageDocId?: string;
  supportingDocIds?: DocumentMeta[];
  status: 'pending' | 'approved' | 'rejected' | 'changes_requested' | 'completed' | 'suspended';
  isSuspicious: boolean;
  suspiciousReason?: string;
  adminNotes?: string;
  rejectionReason?: string;
  verifiedAt?: string;
  createdAt: string;
}

export interface DonationItem {
  _id: string;
  transactionId: string;
  donorId?: {
    _id: string;
    name: string;
    email?: string;
    phone?: string;
  };
  beneficiaryId?: {
    _id: string;
    name: string;
    email?: string;
    organizationName?: string;
    role?: string;
    city?: string;
  };
  requestId?: {
    _id: string;
    title: string;
    city?: string;
    status?: string;
    requiredAmount?: number;
    collectedAmount?: number;
    spentAmount?: number;
    categoryId?: { name: string };
  };
  amount: number;
  currency: 'PKR';
  paymentMethod: 'bank_transfer' | 'jazzcash' | 'easypaisa';
  paymentReference: string;
  paymentProofDocId?: string;
  isAnonymous: boolean;
  status: 'pending_verification' | 'completed' | 'rejected';
  rejectionReason?: string;
  verifiedAt?: string;
  createdAt: string;
}

export interface UsageRecordItem {
  _id: string;
  requestId: string | { _id: string; title: string; requiredAmount?: number; collectedAmount?: number; spentAmount?: number; status?: string };
  beneficiaryId?: { _id: string; name: string; email?: string; organizationName?: string };
  amountSpent: number;
  purpose: string;
  description: string;
  billReference: string;
  billDocId?: string;
  status: 'submitted' | 'verified' | 'flagged';
  flagReason?: string;
  hasDiscrepancy?: boolean;
  createdAt: string;
}

export interface NotificationItem {
  _id: string;
  type: string;
  title: string;
  message: string;
  relatedEntityType?: string;
  relatedEntityId?: string;
  isRead: boolean;
  createdAt: string;
}

export interface ActivityLogItem {
  _id: string;
  actorRole: string;
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
  ipAddress: string;
  createdAt: string;
}

export interface PublicOverviewData {
  stats: {
    totalDonationsPKR: number;
    totalDonationTransactions: number;
    verifiedRequestsCount: number;
    completedRequestsCount: number;
    donorsCount: number;
    verifiedRecipientsCount: number;
  };
  categories: CategoryItem[];
  featuredRequests: DonationRequestItem[];
  ngoPartners: {
    _id: string;
    name: string;
    organizationName: string;
    city: string;
    missionStatement: string;
    registrationNumber: string;
    createdAt: string;
  }[];
  paymentMethods: PaymentMethodItem[];
}
