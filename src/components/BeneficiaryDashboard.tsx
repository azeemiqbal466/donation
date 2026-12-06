import { Edit3, Plus, Receipt, ShieldAlert, ShieldCheck, Trash2, UserCog } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../services/api.ts';
import type { CategoryItem, DocumentMeta, DonationRequestItem, UsageRecordItem } from '../types/index.ts';
import { formatDate, formatPaymentMethod, formatPKR } from '../utils/format.ts';

interface ReceivedDonation {
  _id: string;
  transactionId: string;
  request: { _id: string; title: string; city: string } | null;
  amount: number;
  paymentMethod: string;
  status: string;
  isAnonymous: boolean;
  donorName: string;
  createdAt: string;
}

export function BeneficiaryDashboard() {
  const { user, navigate } = useAuth();
  const [tab, setTab] = useState<'requests' | 'create' | 'donations' | 'usage'>('requests');
  const [accountStatus, setAccountStatus] = useState(user?.status || 'pending_verification');
  const [rejectionReason, setRejectionReason] = useState(user?.rejectionReason || '');
  const [verificationDocs, setVerificationDocs] = useState<DocumentMeta[]>([]);
  const [stats, setStats] = useState({
    totalRequests: 0,
    approvedRequests: 0,
    pendingRequests: 0,
    completedRequests: 0,
    totalCollectedPKR: 0,
    totalSpentPKR: 0,
  });
  const [requests, setRequests] = useState<DonationRequestItem[]>([]);
  const [usageRecords, setUsageRecords] = useState<UsageRecordItem[]>([]);
  const [receivedDonations, setReceivedDonations] = useState<ReceivedDonation[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Create / Edit Request Form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [city, setCity] = useState(user?.city || 'Sheikhupura');
  const [urgency, setUrgency] = useState<'normal' | 'urgent' | 'critical'>('normal');
  const [requiredAmount, setRequiredAmount] = useState('');
  const [deadline, setDeadline] = useState('');
  const [description, setDescription] = useState('');
  const [coverImage, setCoverImage] = useState<File | null>(null);
  const [supportingDocs, setSupportingDocs] = useState<FileList | null>(null);
  const [formMsg, setFormMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [submittingReq, setSubmittingReq] = useState(false);

  // Usage form
  const [usageRequestId, setUsageRequestId] = useState('');
  const [amountSpent, setAmountSpent] = useState('');
  const [purpose, setPurpose] = useState('');
  const [billReference, setBillReference] = useState('');
  const [usageDesc, setUsageDesc] = useState('');
  const [billFile, setBillFile] = useState<File | null>(null);
  const [usageMsg, setUsageMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [submittingUsage, setSubmittingUsage] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [dash, reqs, don, pub] = await Promise.all([
        apiRequest<{
          accountStatus: typeof accountStatus;
          rejectionReason: string;
          verificationDocs: DocumentMeta[];
          stats: typeof stats;
        }>('/api/beneficiary/dashboard'),
        apiRequest<{ requests: DonationRequestItem[]; usageRecords: UsageRecordItem[] }>(
          '/api/beneficiary/requests'
        ),
        apiRequest<{ donations: ReceivedDonation[] }>('/api/beneficiary/donations'),
        apiRequest<{ categories: CategoryItem[] }>('/api/public/overview'),
      ]);
      setAccountStatus(dash.accountStatus);
      setRejectionReason(dash.rejectionReason);
      setVerificationDocs(dash.verificationDocs);
      setStats(dash.stats);
      setRequests(reqs.requests);
      setUsageRecords(reqs.usageRecords);
      setReceivedDonations(don.donations);
      setCategories(pub.categories);
      if (pub.categories.length > 0 && !categoryId) {
        setCategoryId(pub.categories[0]._id);
      }
      const eligibleForUsage = reqs.requests.filter((r) => ['approved', 'completed'].includes(r.status));
      if (eligibleForUsage.length > 0 && !usageRequestId) {
        setUsageRequestId(eligibleForUsage[0]._id);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const resetRequestForm = () => {
    setEditingId(null);
    setTitle('');
    setRequiredAmount('');
    setDeadline('');
    setDescription('');
    setCoverImage(null);
    setSupportingDocs(null);
  };

  const handleSaveRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReq(true);
    setFormMsg(null);
    try {
      if (editingId) {
        await apiRequest(`/api/beneficiary/requests/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify({
            title,
            categoryId,
            city,
            urgency,
            requiredAmount,
            deadline,
            description,
          }),
        });
        setFormMsg({ type: 'ok', text: 'Donation request updated and resubmitted for verification.' });
      } else {
        const fd = new FormData();
        fd.append('title', title);
        fd.append('categoryId', categoryId);
        fd.append('city', city);
        fd.append('urgency', urgency);
        fd.append('requiredAmount', requiredAmount);
        fd.append('deadline', deadline);
        fd.append('description', description);
        if (coverImage) fd.append('coverImage', coverImage);
        if (supportingDocs) {
          Array.from(supportingDocs).forEach((f) => fd.append('supportingDocs', f));
        }

        await apiRequest('/api/beneficiary/requests', { method: 'POST', body: fd });
        setFormMsg({ type: 'ok', text: 'Donation request submitted and awaiting admin verification.' });
      }
      resetRequestForm();
      await loadData();
      setTab('requests');
    } catch (err) {
      setFormMsg({ type: 'err', text: (err as Error).message });
    } finally {
      setSubmittingReq(false);
    }
  };

  const handleEditStart = (req: DonationRequestItem) => {
    setEditingId(req._id);
    setTitle(req.title);
    setCategoryId(req.categoryId?._id || '');
    setCity(req.city);
    setUrgency(req.urgency);
    setRequiredAmount(String(req.requiredAmount));
    setDeadline(new Date(req.deadline).toISOString().slice(0, 10));
    setDescription(req.description);
    setFormMsg(null);
    setTab('create');
  };

  const handleWithdraw = async (id: string) => {
    try {
      await apiRequest(`/api/beneficiary/requests/${id}`, { method: 'DELETE' });
      await loadData();
    } catch (err) {
      setFormMsg({ type: 'err', text: (err as Error).message });
    }
  };

  const handlePostUsage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usageRequestId) return;
    setSubmittingUsage(true);
    setUsageMsg(null);
    try {
      const fd = new FormData();
      fd.append('amountSpent', amountSpent);
      fd.append('purpose', purpose);
      fd.append('billReference', billReference);
      fd.append('description', usageDesc);
      if (billFile) fd.append('billFile', billFile);

      const res = await apiRequest<{ message: string }>(`/api/beneficiary/requests/${usageRequestId}/usage`, {
        method: 'POST',
        body: fd,
      });
      setUsageMsg({ type: 'ok', text: res.message });
      setAmountSpent('');
      setPurpose('');
      setBillReference('');
      setUsageDesc('');
      setBillFile(null);
      await loadData();
    } catch (err) {
      setUsageMsg({ type: 'err', text: (err as Error).message });
    } finally {
      setSubmittingUsage(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            {user?.role === 'ngo' ? 'NGO / Organization Portal' : 'Beneficiary Portal'}
          </p>
          <h1 className="text-2xl font-bold text-[#0F2942] mt-1">
            {user?.organizationName || user?.name}
          </h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate('/profile')}
            className="px-4 py-2 text-xs font-semibold text-[#0F2942] border border-slate-300 hover:bg-white rounded-md inline-flex items-center gap-1.5 cursor-pointer"
          >
            <UserCog className="w-4 h-4" /> Edit Profile & Password
          </button>
          {accountStatus === 'active' && (
            <button
              type="button"
              onClick={() => {
                resetRequestForm();
                setTab('create');
              }}
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Submit Donation Request
            </button>
          )}
        </div>
      </div>

      {/* Account Verification Banner */}
      {accountStatus !== 'active' ? (
        <div className="bg-amber-50 border border-amber-200 rounded-lg p-5 space-y-2">
          <div className="flex items-center gap-2 text-amber-900 font-bold text-sm">
            <ShieldAlert className="w-5 h-5" />
            Account Verification Status: {accountStatus.replace('_', ' ').toUpperCase()}
          </div>
          <p className="text-xs text-amber-900 leading-relaxed">
            {accountStatus === 'pending_verification'
              ? 'Your CNIC and verification documents are currently in the Administrator Verification Queue. You will receive an in-app notification once verified, after which you can create donation requests.'
              : `Verification rejected: ${rejectionReason || 'Please contact support for re-verification.'}`}
          </p>
          {verificationDocs.length > 0 && (
            <div className="text-xs text-amber-900 pt-1">
              Uploaded docs: {verificationDocs.map((d) => `${d.docType} (${d.status})`).join(' · ')}
            </div>
          )}
        </div>
      ) : (
        <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-3 flex items-center gap-2 text-xs font-semibold text-emerald-900">
          <ShieldCheck className="w-4 h-4 text-emerald-700" />
          Verified Account — You are authorized to submit donation requests and post fund usage bills.
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">Submitted Requests</p>
          <p className="text-2xl font-bold text-[#0F2942] font-mono-tabular mt-1">{stats.totalRequests}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">Active Approved</p>
          <p className="text-2xl font-bold text-emerald-700 font-mono-tabular mt-1">{stats.approvedRequests}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">Total Collected</p>
          <p className="text-2xl font-bold text-[#0F2942] font-mono-tabular mt-1">
            {formatPKR(stats.totalCollectedPKR)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <p className="text-xs text-slate-500">Reported Spent</p>
          <p className="text-2xl font-bold text-amber-700 font-mono-tabular mt-1">
            {formatPKR(stats.totalSpentPKR)}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {(
          [
            { key: 'requests', label: `My Requests (${requests.length})` },
            { key: 'create', label: editingId ? 'Edit Request' : 'New Request' },
            { key: 'donations', label: `Donations Received (${receivedDonations.length})` },
            { key: 'usage', label: 'Post Fund Usage Update' },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-4 py-2 text-xs font-semibold rounded-md cursor-pointer ${
              tab === t.key ? 'bg-white text-[#0F2942] shadow-sm' : 'text-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-56 bg-white border border-slate-200 rounded-lg animate-pulse" />
      ) : tab === 'requests' ? (
        <div className="space-y-4">
          {requests.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-600">
              You have not created any donation requests yet.
            </div>
          ) : (
            requests.map((r) => (
              <div key={r._id} className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="text-xs text-slate-500">
                      {r.categoryId?.name} · {r.city} · Due {formatDate(r.deadline)}
                    </p>
                    <h3 className="text-lg font-bold text-[#0F2942]">{r.title}</h3>
                  </div>
                  <div className="text-xs font-semibold">
                    Status:{' '}
                    <span
                      className={
                        r.status === 'approved' || r.status === 'completed'
                          ? 'text-emerald-700'
                          : r.status === 'rejected' || r.status === 'suspended'
                          ? 'text-red-700'
                          : 'text-amber-700'
                      }
                    >
                      {r.status.replace('_', ' ').toUpperCase()}
                    </span>
                  </div>
                </div>

                <p className="text-sm text-slate-600">{r.description}</p>

                {(r.adminNotes || r.rejectionReason) && (
                  <div className="bg-amber-50 border border-amber-200 rounded p-3 text-xs text-amber-900">
                    <strong>Administrator Feedback:</strong> {r.rejectionReason || r.adminNotes}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-slate-100 text-xs font-mono-tabular">
                  <span>
                    Required: <strong>{formatPKR(r.requiredAmount)}</strong> · Collected:{' '}
                    <strong className="text-emerald-700">{formatPKR(r.collectedAmount)}</strong> · Spent:{' '}
                    <strong>{formatPKR(r.spentAmount)}</strong>
                  </span>
                  <div className="flex gap-2">
                    {['pending', 'changes_requested'].includes(r.status) && (
                      <button
                        type="button"
                        onClick={() => handleEditStart(r)}
                        className="px-3 py-1.5 font-semibold text-[#0F2942] border border-slate-300 rounded hover:bg-slate-50 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" /> Edit
                      </button>
                    )}
                    {r.collectedAmount === 0 && r.status !== 'completed' && (
                      <button
                        type="button"
                        onClick={() => handleWithdraw(r._id)}
                        className="px-3 py-1.5 font-semibold text-red-700 border border-red-200 rounded hover:bg-red-50 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Withdraw
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      ) : tab === 'create' ? (
        <div className="bg-white border border-slate-200 rounded-lg p-6 max-w-3xl">
          {accountStatus !== 'active' ? (
            <p className="text-sm text-amber-800">
              Your account must be verified by an administrator before submitting a new donation request.
            </p>
          ) : (
            <form onSubmit={handleSaveRequest} className="space-y-4">
              <h2 className="text-lg font-bold text-[#0F2942]">
                {editingId ? 'Edit Donation Request' : 'Submit New Donation Request'}
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Request Title</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Emergency Cardiac Surgery Support"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c._id} value={c._id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">City</label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Required Amount (PKR)</label>
                  <input
                    type="number"
                    min={500}
                    required
                    value={requiredAmount}
                    onChange={(e) => setRequiredAmount(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Deadline Date</label>
                  <input
                    type="date"
                    required
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Urgency</label>
                  <select
                    value={urgency}
                    onChange={(e) => setUrgency(e.target.value as typeof urgency)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="normal">Normal</option>
                    <option value="urgent">Urgent</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Detailed Need & Story (include breakdown of costs)
                </label>
                <textarea
                  rows={5}
                  required
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>

              {!editingId && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Campaign Photo (JPG/PNG — Optional)
                    </label>
                    <input
                      type="file"
                      accept=".jpg,.jpeg,.png"
                      onChange={(e) => setCoverImage(e.target.files?.[0] || null)}
                      className="w-full text-xs text-slate-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Supporting Documents (Hospital quote, fee challan — PDF/JPG/PNG)
                    </label>
                    <input
                      type="file"
                      multiple
                      accept=".jpg,.jpeg,.png,.pdf"
                      onChange={(e) => setSupportingDocs(e.target.files)}
                      className="w-full text-xs text-slate-600"
                    />
                  </div>
                </div>
              )}

              {formMsg && (
                <p
                  className={`text-xs p-3 rounded border ${
                    formMsg.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  {formMsg.text}
                </p>
              )}

              <div className="flex gap-3">
                <button
                  type="submit"
                  disabled={submittingReq}
                  className="px-6 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md cursor-pointer"
                >
                  {submittingReq ? 'Saving...' : editingId ? 'Update & Resubmit' : 'Submit Request for Verification'}
                </button>
                {editingId && (
                  <button
                    type="button"
                    onClick={() => {
                      resetRequestForm();
                      setTab('requests');
                    }}
                    className="px-4 py-2.5 text-sm font-medium border border-slate-300 rounded-md cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      ) : tab === 'donations' ? (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="p-5 border-b border-slate-200">
            <h2 className="text-base font-bold text-[#0F2942]">Donations Received</h2>
            <p className="text-xs text-slate-500">
              Donors who opted for anonymity appear as &ldquo;Anonymous Donor&rdquo;.
            </p>
          </div>
          {receivedDonations.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">No donations received yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#F8FAF9] border-b border-slate-200 text-left text-xs text-slate-500">
                    <th className="py-3 px-4">Transaction ID</th>
                    <th className="py-3 px-4">Request</th>
                    <th className="py-3 px-4">Donor</th>
                    <th className="py-3 px-4">Method</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {receivedDonations.map((d) => (
                    <tr key={d._id} className="border-b border-slate-100">
                      <td className="py-3 px-4 font-mono-tabular text-xs">{d.transactionId}</td>
                      <td className="py-3 px-4 font-medium">{d.request?.title || '-'}</td>
                      <td className="py-3 px-4">{d.donorName}</td>
                      <td className="py-3 px-4 text-xs">{formatPaymentMethod(d.paymentMethod)}</td>
                      <td className="py-3 px-4 font-mono-tabular font-semibold text-emerald-700">
                        {formatPKR(d.amount)}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold">{d.status.replace('_', ' ')}</td>
                      <td className="py-3 px-4 text-xs text-slate-500">{formatDate(d.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6">
            <h2 className="text-lg font-bold text-[#0F2942] mb-1">Post Fund Usage Update</h2>
            <p className="text-xs text-slate-500 mb-4">
              Reported expenses must not exceed collected funds and must include a unique invoice/bill reference.
            </p>
            <form onSubmit={handlePostUsage} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Approved Request</label>
                <select
                  required
                  value={usageRequestId}
                  onChange={(e) => setUsageRequestId(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  <option value="">Select a request...</option>
                  {requests
                    .filter((r) => ['approved', 'completed'].includes(r.status))
                    .map((r) => (
                      <option key={r._id} value={r._id}>
                        {r.title} (Unspent: {formatPKR(Math.max(0, r.collectedAmount - r.spentAmount))})
                      </option>
                    ))}
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Amount Spent (PKR)</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={amountSpent}
                    onChange={(e) => setAmountSpent(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono-tabular"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Bill / Invoice Ref #</label>
                  <input
                    type="text"
                    required
                    value={billReference}
                    onChange={(e) => setBillReference(e.target.value)}
                    placeholder="INV-2026-001"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono-tabular"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Expense Purpose</label>
                <input
                  type="text"
                  required
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="e.g. Hospital Pharmacy Medicines"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Detailed Breakdown</label>
                <textarea
                  rows={3}
                  required
                  value={usageDesc}
                  onChange={(e) => setUsageDesc(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Bill / Receipt Scan (JPG, PNG, PDF)
                </label>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.pdf"
                  onChange={(e) => setBillFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-slate-600"
                />
              </div>

              {usageMsg && (
                <p
                  className={`text-xs p-3 rounded border ${
                    usageMsg.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  {usageMsg.text}
                </p>
              )}

              <button
                type="submit"
                disabled={submittingUsage}
                className="px-6 py-2.5 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md cursor-pointer"
              >
                {submittingUsage ? 'Recording...' : 'Record Fund Usage'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#0F2942]">Posted Usage History</h2>
            {usageRecords.length === 0 ? (
              <p className="text-sm text-slate-500">No usage updates posted yet.</p>
            ) : (
              <div className="space-y-3">
                {usageRecords.map((u) => (
                  <div key={u._id} className="border border-slate-200 rounded p-3.5 bg-[#F8FAF9] space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="font-semibold text-sm text-[#0F2942]">{u.purpose}</span>
                      <span className="font-mono-tabular text-sm font-bold text-emerald-700">
                        {formatPKR(u.amountSpent)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{u.description}</p>
                    <div className="flex justify-between text-xs text-slate-500 pt-1">
                      <span className="font-mono-tabular">
                        Ref: {u.billReference} · {u.status.toUpperCase()}
                      </span>
                      {u.billDocId && (
                        <a
                          href={`/api/documents/${u.billDocId}/file`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#0F2942] font-semibold hover:underline"
                        >
                          <Receipt className="w-3.5 h-3.5" /> View Bill
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
