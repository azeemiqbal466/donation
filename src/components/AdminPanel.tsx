import {
  Activity,
  AlertTriangle,
  Banknote,
  Bell,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileBarChart2,
  FileSpreadsheet,
  FolderKanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  ShieldCheck,
  Tags,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest, fetchProtectedBlobUrl } from '../services/api.ts';
import type {
  ActivityLogItem,
  CategoryItem,
  DocumentMeta,
  DonationItem,
  DonationRequestItem,
  PaymentMethodItem,
  UsageRecordItem,
  UserProfile,
} from '../types/index.ts';
import {
  exportRowsToCsv,
  exportRowsToPdf,
  formatDate,
  formatDateTime,
  formatPaymentMethod,
  formatPKR,
} from '../utils/format.ts';
import { NotificationsPage, ProfilePage } from './ProfileAndNotifications.tsx';

type AdminSection =
  | 'dashboard'
  | 'users'
  | 'verification'
  | 'requests'
  | 'donations'
  | 'usage'
  | 'suspicious'
  | 'categories'
  | 'reports'
  | 'activity'
  | 'notifications'
  | 'profile';

const CHART_COLORS = ['#0F2942', '#15803D', '#D97706', '#0284C7', '#DC2626', '#475569'];

interface AdminDashboardData {
  stats: {
    totalDonationsPKR: number;
    completedDonationsCount: number;
    totalDonors: number;
    totalBeneficiariesNgos: number;
    totalRequests: number;
    pendingRequests: number;
    approvedRequests: number;
    rejectedRequests: number;
    completedRequests: number;
    suspiciousRequests: number;
    pendingUsers: number;
    pendingDonations: number;
  };
  charts: {
    donationsPerMonth: { month: string; amount: number; count: number }[];
    requestsByCategory: { category: string; count: number; requiredTotal: number }[];
    statusDistribution: { status: string; count: number }[];
  };
  recentDonations: DonationItem[];
  recentActivity: ActivityLogItem[];
}

interface VerificationApplicant extends UserProfile {
  documents: DocumentMeta[];
}

interface ContactInquiry {
  _id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: string;
  createdAt: string;
}

export function AdminPanel() {
  const { user, unreadNotifications, logout } = useAuth();
  const [section, setSection] = useState<AdminSection>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  // Data states
  const [dashData, setDashData] = useState<AdminDashboardData | null>(null);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [userFilterRole, setUserFilterRole] = useState('');
  const [userSearch, setUserSearch] = useState('');

  const [queue, setQueue] = useState<VerificationApplicant[]>([]);
  const [requests, setRequests] = useState<DonationRequestItem[]>([]);
  const [reqFilterStatus, setReqFilterStatus] = useState('');

  const [donations, setDonations] = useState<DonationItem[]>([]);
  const [donFilterStatus, setDonFilterStatus] = useState('');

  const [usageRecords, setUsageRecords] = useState<UsageRecordItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');

  const [paymentMethods, setPaymentMethods] = useState<PaymentMethodItem[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLogItem[]>([]);
  const [contactMessages, setContactMessages] = useState<ContactInquiry[]>([]);

  // Reports
  const [reportType, setReportType] = useState<'donations' | 'requests' | 'users' | 'usage'>('donations');
  const [reportStart, setReportStart] = useState('');
  const [reportEnd, setReportEnd] = useState('');
  const [reportRows, setReportRows] = useState<Record<string, unknown>[]>([]);
  const [reportGenerated, setReportGenerated] = useState(false);

  // Protected document viewer modal
  const [docPreview, setDocPreview] = useState<{ title: string; url: string } | null>(null);
  const [actionMsg, setActionMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const openProtectedDoc = async (docId: string, title: string) => {
    try {
      const url = await fetchProtectedBlobUrl(docId);
      setDocPreview({ title, url });
    } catch (err) {
      setActionMsg({ type: 'err', text: (err as Error).message });
    }
  };

  const closeDocPreview = () => {
    if (docPreview?.url) URL.revokeObjectURL(docPreview.url);
    setDocPreview(null);
  };

  const loadSectionData = async (activeSection: AdminSection) => {
    setActionMsg(null);
    try {
      if (activeSection === 'dashboard') {
        const res = await apiRequest<AdminDashboardData>('/api/admin/dashboard');
        setDashData(res);
      } else if (activeSection === 'users') {
        const params = new URLSearchParams();
        if (userFilterRole) params.set('role', userFilterRole);
        if (userSearch) params.set('search', userSearch);
        const res = await apiRequest<{ users: UserProfile[] }>(`/api/admin/users?${params.toString()}`);
        setUsers(res.users);
      } else if (activeSection === 'verification') {
        const res = await apiRequest<{ queue: VerificationApplicant[] }>('/api/admin/verification-queue');
        setQueue(res.queue);
      } else if (activeSection === 'requests' || activeSection === 'suspicious') {
        const params = new URLSearchParams();
        if (activeSection === 'suspicious') {
          params.set('suspicious', 'true');
        } else if (reqFilterStatus) {
          params.set('status', reqFilterStatus);
        }
        const res = await apiRequest<{ requests: DonationRequestItem[] }>(
          `/api/admin/requests?${params.toString()}`
        );
        setRequests(res.requests);
      } else if (activeSection === 'donations') {
        const params = new URLSearchParams();
        if (donFilterStatus) params.set('status', donFilterStatus);
        const res = await apiRequest<{ donations: DonationItem[] }>(
          `/api/admin/donations?${params.toString()}`
        );
        setDonations(res.donations);
      } else if (activeSection === 'usage') {
        const res = await apiRequest<{ records: UsageRecordItem[] }>('/api/admin/usage-records');
        setUsageRecords(res.records);
      } else if (activeSection === 'categories') {
        const res = await apiRequest<{ categories: CategoryItem[] }>('/api/admin/categories');
        setCategories(res.categories);
      } else if (activeSection === 'activity') {
        const res = await apiRequest<{ logs: ActivityLogItem[] }>('/api/admin/activity-logs');
        setActivityLogs(res.logs);
      } else if (activeSection === 'notifications') {
        const res = await apiRequest<{ messages: ContactInquiry[] }>('/api/admin/contact-messages');
        setContactMessages(res.messages);
      } else if (activeSection === 'profile') {
        const res = await apiRequest<{ paymentMethods: PaymentMethodItem[] }>('/api/admin/payment-methods');
        setPaymentMethods(res.paymentMethods);
      }
    } catch (err) {
      setActionMsg({ type: 'err', text: (err as Error).message });
    }
  };

  useEffect(() => {
    loadSectionData(section);
  }, [section, userFilterRole, reqFilterStatus, donFilterStatus]);

  const handleUserStatus = async (id: string, status: string) => {
    try {
      await apiRequest(`/api/admin/users/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setActionMsg({ type: 'ok', text: `User status updated to ${status}.` });
      await loadSectionData('users');
    } catch (err) {
      setActionMsg({ type: 'err', text: (err as Error).message });
    }
  };

  const handleDeleteUser = async (id: string) => {
    try {
      await apiRequest(`/api/admin/users/${id}`, { method: 'DELETE' });
      setActionMsg({ type: 'ok', text: 'User account deleted.' });
      await loadSectionData('users');
    } catch (err) {
      setActionMsg({ type: 'err', text: (err as Error).message });
    }
  };

  const handleVerifyApplicant = async (userId: string, decision: 'approve' | 'reject') => {
    let reason = '';
    if (decision === 'reject') {
      reason = window.prompt('Enter rejection reason for the applicant:') || '';
      if (!reason.trim()) return;
    }
    try {
      await apiRequest(`/api/admin/verification-queue/${userId}`, {
        method: 'PATCH',
        body: JSON.stringify({ decision, reason }),
      });
      setActionMsg({ type: 'ok', text: `Applicant ${decision === 'approve' ? 'approved' : 'rejected'}.` });
      await loadSectionData('verification');
    } catch (err) {
      setActionMsg({ type: 'err', text: (err as Error).message });
    }
  };

  const handleRequestAction = async (
    id: string,
    payload: { status?: string; rejectionReason?: string; adminNotes?: string; isSuspicious?: boolean; suspiciousReason?: string }
  ) => {
    try {
      await apiRequest(`/api/admin/requests/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setActionMsg({ type: 'ok', text: 'Donation request updated.' });
      await loadSectionData(section);
    } catch (err) {
      setActionMsg({ type: 'err', text: (err as Error).message });
    }
  };

  const handleDeleteRequest = async (id: string) => {
    try {
      await apiRequest(`/api/admin/requests/${id}`, { method: 'DELETE' });
      setActionMsg({ type: 'ok', text: 'Donation request deleted.' });
      await loadSectionData(section);
    } catch (err) {
      setActionMsg({ type: 'err', text: (err as Error).message });
    }
  };

  const handleVerifyDonation = async (id: string, decision: 'completed' | 'rejected') => {
    let rejectionReason = '';
    if (decision === 'rejected') {
      rejectionReason = window.prompt('Enter rejection reason for donor:') || '';
      if (!rejectionReason.trim()) return;
    }
    try {
      await apiRequest(`/api/admin/donations/${id}/verify`, {
        method: 'PATCH',
        body: JSON.stringify({ decision, rejectionReason }),
      });
      setActionMsg({ type: 'ok', text: `Donation marked ${decision}.` });
      await loadSectionData('donations');
    } catch (err) {
      setActionMsg({ type: 'err', text: (err as Error).message });
    }
  };

  const handleUsageDecision = async (id: string, status: 'verified' | 'flagged') => {
    let flagReason = '';
    if (status === 'flagged') {
      flagReason = window.prompt('Enter discrepancy or flag reason:') || '';
      if (!flagReason.trim()) return;
    }
    try {
      await apiRequest(`/api/admin/usage-records/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, flagReason }),
      });
      setActionMsg({ type: 'ok', text: `Usage record marked ${status}.` });
      await loadSectionData('usage');
    } catch (err) {
      setActionMsg({ type: 'err', text: (err as Error).message });
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/api/admin/categories', {
        method: 'POST',
        body: JSON.stringify({ name: newCatName, description: newCatDesc }),
      });
      setNewCatName('');
      setNewCatDesc('');
      setActionMsg({ type: 'ok', text: 'Category added.' });
      await loadSectionData('categories');
    } catch (err) {
      setActionMsg({ type: 'err', text: (err as Error).message });
    }
  };

  const handleToggleCategory = async (cat: CategoryItem) => {
    await apiRequest(`/api/admin/categories/${cat._id}`, {
      method: 'PUT',
      body: JSON.stringify({ isActive: !cat.isActive }),
    });
    await loadSectionData('categories');
  };

  const handleDeleteCategory = async (id: string) => {
    try {
      await apiRequest(`/api/admin/categories/${id}`, { method: 'DELETE' });
      await loadSectionData('categories');
    } catch (err) {
      setActionMsg({ type: 'err', text: (err as Error).message });
    }
  };

  const handleSavePaymentMethod = async (pm: PaymentMethodItem) => {
    try {
      await apiRequest(`/api/admin/payment-methods/${pm.method}`, {
        method: 'PUT',
        body: JSON.stringify(pm),
      });
      setActionMsg({ type: 'ok', text: `${pm.displayName} configuration saved.` });
    } catch (err) {
      setActionMsg({ type: 'err', text: (err as Error).message });
    }
  };

  const handleGenerateReport = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const params = new URLSearchParams({ type: reportType });
      if (reportStart) params.set('startDate', reportStart);
      if (reportEnd) params.set('endDate', reportEnd);
      const res = await apiRequest<{ rows: Record<string, unknown>[] }>(
        `/api/admin/reports/export?${params.toString()}`
      );
      setReportRows(res.rows);
      setReportGenerated(true);
    } catch (err) {
      setActionMsg({ type: 'err', text: (err as Error).message });
    }
  };

  const navItems: { key: AdminSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { key: 'users', label: 'Manage Users', icon: Users },
    { key: 'verification', label: 'Verification Queue', icon: ClipboardCheck },
    { key: 'requests', label: 'Donation Requests', icon: FolderKanban },
    { key: 'donations', label: 'Donations / Transactions', icon: Banknote },
    { key: 'usage', label: 'Donation Usage Records', icon: Receipt },
    { key: 'suspicious', label: 'Suspicious Requests', icon: AlertTriangle },
    { key: 'categories', label: 'Categories', icon: Tags },
    { key: 'reports', label: 'Reports', icon: FileBarChart2 },
    { key: 'activity', label: 'Activity Log', icon: Activity },
    { key: 'notifications', label: `Notifications (${unreadNotifications})`, icon: Bell },
    { key: 'profile', label: 'Admin Profile & Payments', icon: UserCog },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAF9] flex">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#0F2942] text-slate-200 flex flex-col justify-between transition-transform lg:static lg:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-5 space-y-6 overflow-y-auto">
          <div className="flex items-center justify-between border-b border-slate-700/70 pb-4">
            <div>
              <p className="text-xs font-semibold text-amber-300 uppercase tracking-wider">Admin Console</p>
              <h2 className="text-sm font-bold text-white mt-0.5">Transparent Donation</h2>
            </div>
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="lg:hidden text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    setSection(item.key);
                    setMobileNavOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-700 text-white'
                      : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-slate-800 space-y-2">
          <p className="text-xs text-slate-400 truncate px-2">{user?.email}</p>
          <button
            type="button"
            onClick={logout}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-950/50 rounded-md cursor-pointer"
          >
            <LogOut className="w-4 h-4" /> Logout
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 text-slate-700 hover:bg-slate-100 rounded cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="text-sm font-semibold text-[#0F2942]">
              Admin Panel / <span className="text-emerald-700">{navItems.find((i) => i.key === section)?.label}</span>
            </div>
          </div>
          <span className="text-xs text-slate-500 hidden sm:inline">Role: Administrator</span>
        </header>

        <main className="p-4 sm:p-6 space-y-6 flex-1 overflow-x-hidden">
          {actionMsg && (
            <div
              className={`text-xs px-4 py-3 rounded-md border flex items-center justify-between ${
                actionMsg.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              <span>{actionMsg.text}</span>
              <button type="button" onClick={() => setActionMsg(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* 1. DASHBOARD */}
          {section === 'dashboard' && dashData && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-lg p-4">
                  <p className="text-xs text-slate-500">Total Donations</p>
                  <p className="text-xl font-bold text-emerald-700 font-mono-tabular mt-1">
                    {formatPKR(dashData.stats.totalDonationsPKR)}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-4">
                  <p className="text-xs text-slate-500">Total Donors</p>
                  <p className="text-xl font-bold text-[#0F2942] font-mono-tabular mt-1">
                    {dashData.stats.totalDonors}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-4">
                  <p className="text-xs text-slate-500">Beneficiaries & NGOs</p>
                  <p className="text-xl font-bold text-[#0F2942] font-mono-tabular mt-1">
                    {dashData.stats.totalBeneficiariesNgos}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-4">
                  <p className="text-xs text-slate-500">Total Requests</p>
                  <p className="text-xl font-bold text-[#0F2942] font-mono-tabular mt-1">
                    {dashData.stats.totalRequests}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-4">
                  <p className="text-xs text-slate-500">Pending Requests</p>
                  <p className="text-xl font-bold text-amber-700 font-mono-tabular mt-1">
                    {dashData.stats.pendingRequests}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-4">
                  <p className="text-xs text-slate-500">Approved Requests</p>
                  <p className="text-xl font-bold text-emerald-700 font-mono-tabular mt-1">
                    {dashData.stats.approvedRequests}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-4">
                  <p className="text-xs text-slate-500">Rejected Requests</p>
                  <p className="text-xl font-bold text-red-700 font-mono-tabular mt-1">
                    {dashData.stats.rejectedRequests}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-4">
                  <p className="text-xs text-slate-500">Pending Verification Queue</p>
                  <p className="text-xl font-bold text-amber-700 font-mono-tabular mt-1">
                    {dashData.stats.pendingUsers} users · {dashData.stats.pendingDonations} tx
                  </p>
                </div>
              </div>

              {/* Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[#0F2942]">Donations Per Month (PKR)</h3>
                  <div className="h-56">
                    {dashData.charts.donationsPerMonth.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-xs text-slate-500">
                        No completed donations yet
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={dashData.charts.donationsPerMonth}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Bar dataKey="amount" fill="#15803D" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[#0F2942]">Requests by Category</h3>
                  <div className="h-56">
                    {dashData.charts.requestsByCategory.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-xs text-slate-500">
                        No donation requests submitted yet
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={dashData.charts.requestsByCategory}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Bar dataKey="count" fill="#0F2942" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[#0F2942]">Request Status Distribution</h3>
                  <div className="h-56">
                    {dashData.charts.statusDistribution.length === 0 ? (
                      <div className="h-full flex items-center justify-center text-xs text-slate-500">
                        No request statuses yet
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={dashData.charts.statusDistribution}
                            dataKey="count"
                            nameKey="status"
                            cx="50%"
                            cy="50%"
                            outerRadius={70}
                            label
                          >
                            {dashData.charts.statusDistribution.map((entry, idx) => (
                              <Cell key={entry.status} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>
              </div>

              {/* Recent Donations & Recent Activity */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[#0F2942]">Recent Donations</h3>
                  {dashData.recentDonations.length === 0 ? (
                    <p className="text-xs text-slate-500">No donations recorded yet.</p>
                  ) : (
                    <div className="space-y-2 text-xs">
                      {dashData.recentDonations.map((d) => (
                        <div key={d._id} className="flex justify-between items-center border-b border-slate-100 pb-2">
                          <div>
                            <p className="font-semibold text-[#0F2942] font-mono-tabular">{d.transactionId}</p>
                            <p className="text-slate-500">{d.requestId?.title || 'Appeal'}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-mono-tabular font-bold text-emerald-700">{formatPKR(d.amount)}</p>
                            <p className="text-slate-500">{d.status.replace('_', ' ')}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[#0F2942]">Recent System Activity</h3>
                  {dashData.recentActivity.length === 0 ? (
                    <p className="text-xs text-slate-500">No activity recorded yet.</p>
                  ) : (
                    <div className="space-y-2 text-xs">
                      {dashData.recentActivity.map((a) => (
                        <div key={a._id} className="border-b border-slate-100 pb-2">
                          <div className="flex justify-between">
                            <span className="font-semibold text-[#0F2942]">{a.action}</span>
                            <span className="text-slate-400 font-mono-tabular">{formatDateTime(a.createdAt)}</span>
                          </div>
                          <p className="text-slate-600">{a.details}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* 2. MANAGE USERS */}
          {section === 'users' && (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex flex-wrap gap-3 items-center justify-between">
                <h2 className="text-base font-bold text-[#0F2942]">Manage Users</h2>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name, email, city..."
                    className="px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                  />
                  <select
                    value={userFilterRole}
                    onChange={(e) => setUserFilterRole(e.target.value)}
                    className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                  >
                    <option value="">All Roles</option>
                    <option value="donor">Donors</option>
                    <option value="beneficiary">Beneficiaries</option>
                    <option value="ngo">NGOs</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => loadSectionData('users')}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-[#0F2942] rounded-md cursor-pointer"
                  >
                    Search
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-[#F8FAF9] border-b border-slate-200 text-left text-slate-500">
                      <th className="py-3 px-4">Name / Org</th>
                      <th className="py-3 px-4">Email</th>
                      <th className="py-3 px-4">Role</th>
                      <th className="py-3 px-4">City</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((u) => (
                      <tr key={u._id} className="border-b border-slate-100">
                        <td className="py-3 px-4 font-semibold text-[#0F2942]">
                          {u.organizationName || u.name}
                        </td>
                        <td className="py-3 px-4">{u.email}</td>
                        <td className="py-3 px-4 uppercase">{u.role}</td>
                        <td className="py-3 px-4">{u.city}</td>
                        <td className="py-3 px-4 font-semibold">{u.status.replace('_', ' ')}</td>
                        <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                          {u.status !== 'active' && (
                            <button
                              type="button"
                              onClick={() => handleUserStatus(u._id, 'active')}
                              className="px-2.5 py-1 text-emerald-700 border border-emerald-200 rounded hover:bg-emerald-50 font-semibold cursor-pointer"
                            >
                              Activate
                            </button>
                          )}
                          {u.status !== 'suspended' && (
                            <button
                              type="button"
                              onClick={() => handleUserStatus(u._id, 'suspended')}
                              className="px-2.5 py-1 text-amber-800 border border-amber-200 rounded hover:bg-amber-50 font-semibold cursor-pointer"
                            >
                              Suspend
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeleteUser(u._id)}
                            className="px-2.5 py-1 text-red-700 border border-red-200 rounded hover:bg-red-50 font-semibold cursor-pointer"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                    {users.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-500">
                          No matching users found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. VERIFICATION QUEUE */}
          {section === 'verification' && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-[#0F2942]">Beneficiary & NGO Verification Queue</h2>
              {queue.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-500">
                  No pending verification applications right now.
                </div>
              ) : (
                queue.map((applicant) => (
                  <div key={applicant._id} className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
                    <div className="flex flex-wrap justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-amber-700 uppercase">
                          {applicant.role} · {applicant.status.replace('_', ' ')}
                        </p>
                        <h3 className="text-base font-bold text-[#0F2942]">
                          {applicant.organizationName ? `${applicant.organizationName} (${applicant.name})` : applicant.name}
                        </h3>
                        <p className="text-xs text-slate-600">
                          {applicant.email} · {applicant.phone} · {applicant.address}, {applicant.city}
                        </p>
                        {applicant.registrationNumber && (
                          <p className="text-xs text-slate-600 mt-0.5">
                            NGO Registration #: {applicant.registrationNumber}
                          </p>
                        )}
                      </div>
                      <div className="flex gap-2 h-fit">
                        <button
                          type="button"
                          onClick={() => handleVerifyApplicant(applicant._id, 'approve')}
                          className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded cursor-pointer"
                        >
                          Approve & Verify
                        </button>
                        <button
                          type="button"
                          onClick={() => handleVerifyApplicant(applicant._id, 'reject')}
                          className="px-4 py-2 text-xs font-semibold text-red-700 border border-red-200 hover:bg-red-50 rounded cursor-pointer"
                        >
                          Reject
                        </button>
                      </div>
                    </div>

                    <div className="border-t border-slate-100 pt-3 flex flex-wrap gap-2">
                      {applicant.documents.map((doc) => (
                        <button
                          key={doc._id}
                          type="button"
                          onClick={() => openProtectedDoc(doc._id, `${applicant.name} — ${doc.docType}`)}
                          className="px-3 py-1.5 text-xs font-semibold text-[#0F2942] bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                        >
                          Inspect {doc.docType.replace('_', ' ')} ({doc.originalName})
                        </button>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 4 & 7. DONATION REQUESTS & SUSPICIOUS REQUESTS */}
          {(section === 'requests' || section === 'suspicious') && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-[#0F2942]">
                  {section === 'suspicious' ? 'Suspicious & Flagged Requests' : 'Donation Requests Management'}
                </h2>
                {section === 'requests' && (
                  <select
                    value={reqFilterStatus}
                    onChange={(e) => setReqFilterStatus(e.target.value)}
                    className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                  >
                    <option value="">All Statuses</option>
                    <option value="pending">Pending</option>
                    <option value="approved">Approved</option>
                    <option value="changes_requested">Changes Requested</option>
                    <option value="rejected">Rejected</option>
                    <option value="completed">Completed</option>
                    <option value="suspended">Suspended</option>
                  </select>
                )}
              </div>

              {requests.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-500">
                  No donation requests match this view.
                </div>
              ) : (
                requests.map((r) => (
                  <div key={r._id} className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                    <div className="flex flex-wrap justify-between gap-2">
                      <div>
                        <p className="text-xs text-slate-500">
                          {r.categoryId?.name} · {r.city} · By{' '}
                          {r.beneficiaryId?.organizationName || r.beneficiaryId?.name} ({r.beneficiaryId?.email})
                        </p>
                        <h3 className="text-base font-bold text-[#0F2942]">{r.title}</h3>
                      </div>
                      <div className="text-right text-xs font-mono-tabular">
                        <p className="font-bold text-[#0F2942]">
                          {formatPKR(r.collectedAmount)} / {formatPKR(r.requiredAmount)}
                        </p>
                        <p className="font-semibold text-amber-700">
                          Status: {r.status.replace('_', ' ').toUpperCase()}
                          {r.isSuspicious ? ' · FLAGGED SUSPICIOUS' : ''}
                        </p>
                      </div>
                    </div>

                    <p className="text-xs text-slate-600">{r.description}</p>

                    {r.supportingDocIds && r.supportingDocIds.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {r.supportingDocIds.map((doc) => (
                          <button
                            key={doc._id}
                            type="button"
                            onClick={() => openProtectedDoc(doc._id, `${r.title} — ${doc.originalName}`)}
                            className="px-2.5 py-1 text-xs font-semibold text-[#0F2942] bg-slate-100 hover:bg-slate-200 rounded cursor-pointer"
                          >
                            View Attachment: {doc.originalName}
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                      {r.status !== 'approved' && r.status !== 'completed' && (
                        <button
                          type="button"
                          onClick={() => handleRequestAction(r._id, { status: 'approved', isSuspicious: false })}
                          className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded cursor-pointer"
                        >
                          Approve
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          const notes = window.prompt('Enter requested changes note for beneficiary:') || '';
                          if (notes.trim()) handleRequestAction(r._id, { status: 'changes_requested', adminNotes: notes });
                        }}
                        className="px-3 py-1.5 text-xs font-semibold text-[#0F2942] border border-slate-300 rounded hover:bg-slate-50 cursor-pointer"
                      >
                        Request Changes
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const reason = window.prompt('Enter rejection reason:') || '';
                          if (reason.trim()) handleRequestAction(r._id, { status: 'rejected', rejectionReason: reason });
                        }}
                        className="px-3 py-1.5 text-xs font-semibold text-red-700 border border-red-200 rounded hover:bg-red-50 cursor-pointer"
                      >
                        Reject
                      </button>
                      {r.status !== 'suspended' && (
                        <button
                          type="button"
                          onClick={() => handleRequestAction(r._id, { status: 'suspended' })}
                          className="px-3 py-1.5 text-xs font-semibold text-amber-800 border border-amber-200 rounded hover:bg-amber-50 cursor-pointer"
                        >
                          Suspend
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (!r.isSuspicious) {
                            const reason = window.prompt('Enter reason to flag as suspicious / duplicate:') || '';
                            if (reason.trim())
                              handleRequestAction(r._id, { isSuspicious: true, suspiciousReason: reason });
                          } else {
                            handleRequestAction(r._id, { isSuspicious: false });
                          }
                        }}
                        className="px-3 py-1.5 text-xs font-semibold text-amber-900 bg-amber-100 hover:bg-amber-200 rounded cursor-pointer"
                      >
                        {r.isSuspicious ? 'Clear Suspicious Flag' : 'Flag Suspicious'}
                      </button>
                      {r.collectedAmount === 0 && (
                        <button
                          type="button"
                          onClick={() => handleDeleteRequest(r._id)}
                          className="px-3 py-1.5 text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 5. DONATIONS / TRANSACTIONS */}
          {section === 'donations' && (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-[#0F2942]">Donations & Payment Verification</h2>
                <select
                  value={donFilterStatus}
                  onChange={(e) => setDonFilterStatus(e.target.value)}
                  className="px-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white"
                >
                  <option value="">All Transactions</option>
                  <option value="pending_verification">Pending Verification</option>
                  <option value="completed">Completed</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-[#F8FAF9] border-b border-slate-200 text-left text-slate-500">
                      <th className="py-3 px-4">Transaction ID</th>
                      <th className="py-3 px-4">Donor</th>
                      <th className="py-3 px-4">Request</th>
                      <th className="py-3 px-4">Amount</th>
                      <th className="py-3 px-4">Method & Ref</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {donations.map((d) => (
                      <tr key={d._id} className="border-b border-slate-100">
                        <td className="py-3 px-4 font-mono-tabular font-semibold">{d.transactionId}</td>
                        <td className="py-3 px-4">
                          {d.donorId?.name} ({d.donorId?.email})
                        </td>
                        <td className="py-3 px-4">{d.requestId?.title || '-'}</td>
                        <td className="py-3 px-4 font-mono-tabular font-bold text-emerald-700">
                          {formatPKR(d.amount)}
                        </td>
                        <td className="py-3 px-4">
                          {formatPaymentMethod(d.paymentMethod)} ·{' '}
                          <span className="font-mono-tabular">{d.paymentReference}</span>
                          {d.paymentProofDocId && (
                            <button
                              type="button"
                              onClick={() => openProtectedDoc(d.paymentProofDocId!, `Proof: ${d.transactionId}`)}
                              className="ml-2 text-[#0F2942] underline font-semibold cursor-pointer"
                            >
                              View Proof
                            </button>
                          )}
                        </td>
                        <td className="py-3 px-4 font-semibold">{d.status.replace('_', ' ')}</td>
                        <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                          {d.status === 'pending_verification' ? (
                            <>
                              <button
                                type="button"
                                onClick={() => handleVerifyDonation(d._id, 'completed')}
                                className="px-2.5 py-1 text-white bg-emerald-700 hover:bg-emerald-800 rounded font-semibold cursor-pointer"
                              >
                                Verify & Complete
                              </button>
                              <button
                                type="button"
                                onClick={() => handleVerifyDonation(d._id, 'rejected')}
                                className="px-2.5 py-1 text-red-700 border border-red-200 hover:bg-red-50 rounded font-semibold cursor-pointer"
                              >
                                Reject
                              </button>
                            </>
                          ) : (
                            <span className="text-slate-400">Locked</span>
                          )}
                        </td>
                      </tr>
                    ))}
                    {donations.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-500">
                          No donation transactions recorded yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 6. DONATION USAGE RECORDS */}
          {section === 'usage' && (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="p-4 border-b border-slate-200">
                <h2 className="text-base font-bold text-[#0F2942]">Fund Usage Audit Records</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-[#F8FAF9] border-b border-slate-200 text-left text-slate-500">
                      <th className="py-3 px-4">Request</th>
                      <th className="py-3 px-4">Recipient</th>
                      <th className="py-3 px-4">Purpose</th>
                      <th className="py-3 px-4">Bill Ref</th>
                      <th className="py-3 px-4">Spent</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usageRecords.map((u) => {
                      const reqTitle = typeof u.requestId === 'object' ? u.requestId.title : u.requestId;
                      return (
                        <tr key={u._id} className="border-b border-slate-100">
                          <td className="py-3 px-4 font-medium">{reqTitle}</td>
                          <td className="py-3 px-4">
                            {u.beneficiaryId?.organizationName || u.beneficiaryId?.name}
                          </td>
                          <td className="py-3 px-4">{u.purpose}</td>
                          <td className="py-3 px-4 font-mono-tabular">
                            {u.billReference}
                            {u.billDocId && (
                              <button
                                type="button"
                                onClick={() => openProtectedDoc(u.billDocId!, `Bill: ${u.billReference}`)}
                                className="ml-2 text-[#0F2942] underline font-semibold cursor-pointer"
                              >
                                View Bill
                              </button>
                            )}
                          </td>
                          <td className="py-3 px-4 font-mono-tabular font-bold text-emerald-700">
                            {formatPKR(u.amountSpent)}
                          </td>
                          <td className="py-3 px-4 font-semibold">
                            {u.status.toUpperCase()}
                            {u.hasDiscrepancy && <span className="text-red-700 ml-1">(Discrepancy!)</span>}
                          </td>
                          <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleUsageDecision(u._id, 'verified')}
                              className="px-2.5 py-1 text-emerald-700 border border-emerald-200 rounded hover:bg-emerald-50 font-semibold cursor-pointer"
                            >
                              Verify
                            </button>
                            <button
                              type="button"
                              onClick={() => handleUsageDecision(u._id, 'flagged')}
                              className="px-2.5 py-1 text-red-700 border border-red-200 rounded hover:bg-red-50 font-semibold cursor-pointer"
                            >
                              Flag
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                    {usageRecords.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-500">
                          No usage records submitted yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 8. CATEGORIES */}
          {section === 'categories' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5 h-fit space-y-4">
                <h2 className="text-base font-bold text-[#0F2942]">Add Category</h2>
                <form onSubmit={handleCreateCategory} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Category Name</label>
                    <input
                      type="text"
                      required
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Description</label>
                    <textarea
                      rows={2}
                      value={newCatDesc}
                      onChange={(e) => setNewCatDesc(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md cursor-pointer"
                  >
                    Create Category
                  </button>
                </form>
              </div>

              <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-[#F8FAF9] border-b border-slate-200 text-left text-slate-500">
                      <th className="py-3 px-4">Name</th>
                      <th className="py-3 px-4">Description</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {categories.map((c) => (
                      <tr key={c._id} className="border-b border-slate-100">
                        <td className="py-3 px-4 font-bold text-[#0F2942]">{c.name}</td>
                        <td className="py-3 px-4 text-slate-600">{c.description}</td>
                        <td className="py-3 px-4 font-semibold">{c.isActive ? 'Active' : 'Inactive'}</td>
                        <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleToggleCategory(c)}
                            className="px-2.5 py-1 border border-slate-300 rounded hover:bg-slate-50 font-semibold cursor-pointer"
                          >
                            {c.isActive ? 'Disable' : 'Enable'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteCategory(c._id)}
                            className="px-2.5 py-1 text-red-700 border border-red-200 rounded hover:bg-red-50 font-semibold cursor-pointer"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 9. REPORTS */}
          {section === 'reports' && (
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-6">
              <div>
                <h2 className="text-lg font-bold text-[#0F2942]">Generate Audit & Transparency Reports</h2>
                <p className="text-xs text-slate-500">Filter by record type and date range, then export CSV or PDF.</p>
              </div>

              <form onSubmit={handleGenerateReport} className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Report Dataset</label>
                  <select
                    value={reportType}
                    onChange={(e) => setReportType(e.target.value as typeof reportType)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="donations">Donations & Transactions</option>
                    <option value="requests">Donation Requests</option>
                    <option value="users">Users & Organizations</option>
                    <option value="usage">Fund Usage Expenses</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Start Date</label>
                  <input
                    type="date"
                    value={reportStart}
                    onChange={(e) => setReportStart(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">End Date</label>
                  <input
                    type="date"
                    value={reportEnd}
                    onChange={(e) => setReportEnd(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <button
                  type="submit"
                  className="py-2.5 px-4 text-sm font-semibold text-white bg-[#0F2942] hover:bg-[#173a5c] rounded-md cursor-pointer"
                >
                  Load Report Preview
                </button>
              </form>

              {reportGenerated && (
                <div className="space-y-4 border-t border-slate-200 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs font-semibold text-slate-600">
                      {reportRows.length} record(s) ready for export
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={reportRows.length === 0}
                        onClick={() => exportRowsToCsv(`tds-${reportType}-report.csv`, reportRows)}
                        className="px-4 py-2 text-xs font-semibold text-[#0F2942] border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-md inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <FileSpreadsheet className="w-4 h-4" /> Export CSV
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          exportRowsToPdf(
                            `${reportType.toUpperCase()} Report`,
                            `tds-${reportType}-report.pdf`,
                            reportRows
                          )
                        }
                        className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-4 h-4" /> Export PDF
                      </button>
                    </div>
                  </div>

                  {reportRows.length > 0 && (
                    <div className="overflow-x-auto max-h-96 border border-slate-200 rounded">
                      <table className="w-full text-xs">
                        <thead>
                          <tr className="bg-[#F8FAF9] border-b border-slate-200 text-left text-slate-500">
                            {Object.keys(reportRows[0]).map((col) => (
                              <th key={col} className="py-2.5 px-3">
                                {col}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {reportRows.map((row, idx) => (
                            <tr key={idx} className="border-b border-slate-100">
                              {Object.values(row).map((val, i) => (
                                <td key={i} className="py-2 px-3 font-mono-tabular">
                                  {String(val)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 10. ACTIVITY LOG */}
          {section === 'activity' && (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="p-4 border-b border-slate-200">
                <h2 className="text-base font-bold text-[#0F2942]">System Audit & Activity Log</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-[#F8FAF9] border-b border-slate-200 text-left text-slate-500">
                      <th className="py-3 px-4">Timestamp</th>
                      <th className="py-3 px-4">Actor</th>
                      <th className="py-3 px-4">Action</th>
                      <th className="py-3 px-4">Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activityLogs.map((log) => (
                      <tr key={log._id} className="border-b border-slate-100">
                        <td className="py-2.5 px-4 font-mono-tabular text-slate-500 whitespace-nowrap">
                          {formatDateTime(log.createdAt)}
                        </td>
                        <td className="py-2.5 px-4">
                          {log.actorEmail} <span className="text-slate-400">({log.actorRole})</span>
                        </td>
                        <td className="py-2.5 px-4 font-semibold text-[#0F2942]">{log.action}</td>
                        <td className="py-2.5 px-4 text-slate-600">{log.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 11. NOTIFICATIONS + CONTACT INQUIRIES */}
          {section === 'notifications' && (
            <div className="space-y-6">
              <NotificationsPage />
              <div className="max-w-4xl mx-auto bg-white border border-slate-200 rounded-lg p-6 space-y-4">
                <h2 className="text-base font-bold text-[#0F2942]">Public Contact Form Inquiries</h2>
                {contactMessages.length === 0 ? (
                  <p className="text-xs text-slate-500">No contact inquiries yet.</p>
                ) : (
                  <div className="space-y-3">
                    {contactMessages.map((m) => (
                      <div key={m._id} className="border border-slate-200 rounded p-4 text-xs space-y-1">
                        <div className="flex justify-between font-semibold text-[#0F2942]">
                          <span>
                            {m.subject} — {m.name} ({m.email})
                          </span>
                          <span>{formatDate(m.createdAt)}</span>
                        </div>
                        <p className="text-slate-600">{m.message}</p>
                        {m.status === 'new' && (
                          <button
                            type="button"
                            onClick={async () => {
                              await apiRequest(`/api/admin/contact-messages/${m._id}`, { method: 'PATCH' });
                              await loadSectionData('notifications');
                            }}
                            className="text-emerald-700 font-semibold underline cursor-pointer pt-1"
                          >
                            Mark Reviewed
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 12. ADMIN PROFILE & CONFIGURABLE PAYMENT ACCOUNTS */}
          {section === 'profile' && (
            <div className="space-y-8">
              <ProfilePage />

              <div className="max-w-5xl mx-auto bg-white border border-slate-200 rounded-lg p-6 space-y-5">
                <div className="border-b border-slate-200 pb-3">
                  <h2 className="text-lg font-bold text-[#0F2942]">Configure Payment Accounts (PKR)</h2>
                  <p className="text-xs text-slate-500">
                    Update Bank Transfer, JazzCash, and Easypaisa receiving accounts shown to donors during checkout.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {paymentMethods.map((pm, idx) => (
                    <div key={pm._id} className="border border-slate-200 rounded-lg p-4 space-y-3 bg-[#F8FAF9]">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-[#0F2942]">{pm.displayName}</h3>
                        <label className="text-xs flex items-center gap-1 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={pm.isActive}
                            onChange={(e) => {
                              const copy = [...paymentMethods];
                              copy[idx] = { ...pm, isActive: e.target.checked };
                              setPaymentMethods(copy);
                            }}
                          />
                          Active
                        </label>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Account Title</label>
                        <input
                          type="text"
                          value={pm.accountTitle}
                          onChange={(e) => {
                            const copy = [...paymentMethods];
                            copy[idx] = { ...pm, accountTitle: e.target.value };
                            setPaymentMethods(copy);
                          }}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">
                          Account / Wallet Number
                        </label>
                        <input
                          type="text"
                          value={pm.accountNumber}
                          onChange={(e) => {
                            const copy = [...paymentMethods];
                            copy[idx] = { ...pm, accountNumber: e.target.value };
                            setPaymentMethods(copy);
                          }}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded font-mono-tabular"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">IBAN / Branch</label>
                        <input
                          type="text"
                          value={pm.ibanOrBranch}
                          onChange={(e) => {
                            const copy = [...paymentMethods];
                            copy[idx] = { ...pm, ibanOrBranch: e.target.value };
                            setPaymentMethods(copy);
                          }}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded font-mono-tabular"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Instructions</label>
                        <textarea
                          rows={2}
                          value={pm.instructions}
                          onChange={(e) => {
                            const copy = [...paymentMethods];
                            copy[idx] = { ...pm, instructions: e.target.value };
                            setPaymentMethods(copy);
                          }}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSavePaymentMethod(pm)}
                        className="w-full py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Save Account
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Secure Protected Document Modal */}
      {docPreview && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="bg-white rounded-lg max-w-3xl w-full p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-700" />
                <h3 className="text-sm font-bold text-[#0F2942]">{docPreview.title}</h3>
              </div>
              <button type="button" onClick={closeDocPreview} className="p-1 text-slate-500 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-[72vh] overflow-auto bg-slate-100 rounded flex items-center justify-center p-2">
              <iframe
                src={docPreview.url}
                title={docPreview.title}
                className="w-full h-[65vh] border-0 bg-white rounded"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
