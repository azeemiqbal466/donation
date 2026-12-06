import { KeyRound, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../services/api.ts';
import type { UserProfile } from '../types/index.ts';

export function LoginPage() {
  const { setSession, navigate } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setSession(res.user, res.token);
      navigate(res.user.role === 'donor' ? '/donor' : '/beneficiary');
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-white border border-slate-200 rounded-lg p-8 space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Account Sign In</p>
          <h1 className="text-2xl font-bold text-[#0F2942] mt-1">Sign in to your account</h1>
          <p className="text-sm text-slate-600 mt-1">
            Access your Donor, Beneficiary, or NGO dashboard.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-700"
            />
          </div>

          {error && <p className="text-xs text-red-700 bg-red-50 border border-red-200 p-3 rounded">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0F2942] hover:bg-[#173a5c] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
          >
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <button
            type="button"
            onClick={() => navigate('/forgot-password')}
            className="text-[#0F2942] font-semibold hover:underline cursor-pointer"
          >
            Forgot Password?
          </button>
          <button
            type="button"
            onClick={() => navigate('/signup')}
            className="text-emerald-700 font-semibold hover:underline cursor-pointer"
          >
            Create an Account
          </button>
        </div>
      </div>
    </div>
  );
}

export function ForgotPasswordPage() {
  const { navigate } = useAuth();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [sendingCode, setSendingCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string; previewUrl?: string } | null>(
    null
  );

  const handleSendCode = async () => {
    if (!email) {
      setFeedback({ type: 'err', text: 'Enter your email address first.' });
      return;
    }
    setSendingCode(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ message: string; previewUrl?: string }>('/api/auth/send-code', {
        method: 'POST',
        body: JSON.stringify({ email, purpose: 'password_reset' }),
      });
      setFeedback({ type: 'ok', text: res.message, previewUrl: res.previewUrl });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setSendingCode(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email, code, newPassword, confirmPassword }),
      });
      setFeedback({ type: 'ok', text: res.message });
      setTimeout(() => navigate('/login'), 1500);
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-white border border-slate-200 rounded-lg p-8 space-y-6">
        <div>
          <KeyRound className="w-7 h-7 text-[#0F2942] mb-2" />
          <h1 className="text-2xl font-bold text-[#0F2942]">Reset Password</h1>
          <p className="text-sm text-slate-600 mt-1">
            Request a verification code on your registered email to set a new password.
          </p>
        </div>

        <form onSubmit={handleReset} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Registered Email</label>
            <div className="flex gap-2">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-700"
              />
              <button
                type="button"
                onClick={handleSendCode}
                disabled={sendingCode}
                className="px-3 py-2 text-xs font-semibold text-[#0F2942] border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap cursor-pointer"
              >
                {sendingCode ? 'Sending...' : 'Send Code'}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">6-Digit Verification Code</label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono-tabular"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">New Password (min 8 chars)</label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm New Password</label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
            />
          </div>

          {feedback && (
            <div
              className={`text-xs p-3 rounded border space-y-1 ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              <p>{feedback.text}</p>
              {feedback.previewUrl && (
                <a
                  href={feedback.previewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block underline font-semibold text-[#0F2942]"
                >
                  Open Sandbox Test Email Inbox
                </a>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md cursor-pointer"
          >
            {submitting ? 'Resetting...' : 'Reset Password'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function SignupPage() {
  const { setSession, navigate } = useAuth();
  const [roleTab, setRoleTab] = useState<'donor' | 'beneficiary' | 'ngo'>('donor');

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('Sheikhupura');
  const [email, setEmail] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // NGO fields
  const [organizationName, setOrganizationName] = useState('');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [missionStatement, setMissionStatement] = useState('');

  // Files
  const [cnicFile, setCnicFile] = useState<File | null>(null);
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [ngoCertFile, setNgoCertFile] = useState<File | null>(null);

  const [sendingCode, setSendingCode] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string; previewUrl?: string } | null>(
    null
  );

  const handleSendCode = async () => {
    if (!email) {
      setFeedback({ type: 'err', text: 'Please enter your email address before requesting a code.' });
      return;
    }
    setSendingCode(true);
    setFeedback(null);
    try {
      const res = await apiRequest<{ message: string; previewUrl?: string }>('/api/auth/send-code', {
        method: 'POST',
        body: JSON.stringify({ email, purpose: 'signup' }),
      });
      setFeedback({ type: 'ok', text: res.message, previewUrl: res.previewUrl });
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setSendingCode(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      if (roleTab === 'donor') {
        const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/signup/donor', {
          method: 'POST',
          body: JSON.stringify({
            name,
            phone,
            address,
            city,
            email,
            password,
            confirmPassword,
            verificationCode,
          }),
        });
        setSession(res.user, res.token);
        navigate('/donor');
      } else {
        const fd = new FormData();
        fd.append('role', roleTab);
        fd.append('name', name);
        fd.append('phone', phone);
        fd.append('address', address);
        fd.append('city', city);
        fd.append('email', email);
        fd.append('password', password);
        fd.append('confirmPassword', confirmPassword);
        fd.append('verificationCode', verificationCode);
        if (roleTab === 'ngo') {
          fd.append('organizationName', organizationName);
          fd.append('registrationNumber', registrationNumber);
          fd.append('missionStatement', missionStatement);
        }
        if (cnicFile) fd.append('cnic', cnicFile);
        if (proofFile) fd.append('proofOfNeed', proofFile);
        if (ngoCertFile) fd.append('ngoCertificate', ngoCertFile);

        const res = await apiRequest<{ token: string; user: UserProfile }>('/api/auth/signup/recipient', {
          method: 'POST',
          body: fd,
        });
        setSession(res.user, res.token);
        navigate('/beneficiary');
      }
    } catch (err) {
      setFeedback({ type: 'err', text: (err as Error).message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-12">
      <div className="bg-white border border-slate-200 rounded-lg p-6 sm:p-8 space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Create Account</p>
          <h1 className="text-2xl font-bold text-[#0F2942] mt-1">Join Transparent Donation System</h1>
          <p className="text-sm text-slate-600 mt-1">
            Select your account type. Beneficiary and NGO accounts require administrator document verification.
          </p>
        </div>

        {/* Role Selector Tabs */}
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
          {(
            [
              { key: 'donor', label: 'Donor' },
              { key: 'beneficiary', label: 'Beneficiary' },
              { key: 'ngo', label: 'NGO / Organization' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => {
                setRoleTab(tab.key);
                setFeedback(null);
              }}
              className={`py-2 px-3 text-xs sm:text-sm font-semibold rounded-md transition-colors cursor-pointer ${
                roleTab === tab.key
                  ? 'bg-white text-[#0F2942] shadow-sm'
                  : 'text-slate-600 hover:text-[#0F2942]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Phone Number</label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+92 300 0000000"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Street Address</label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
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
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
              <div className="flex gap-2">
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
                <button
                  type="button"
                  onClick={handleSendCode}
                  disabled={sendingCode}
                  className="px-3 py-2 text-xs font-semibold text-[#0F2942] border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap cursor-pointer"
                >
                  {sendingCode ? 'Sending...' : 'Send Code'}
                </button>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Verification Code</label>
              <input
                type="text"
                required
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value)}
                placeholder="6-digit code"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md font-mono-tabular"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password (min 8 chars)</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>

          {roleTab === 'ngo' && (
            <div className="border-t border-slate-200 pt-4 space-y-4">
              <h3 className="text-sm font-bold text-[#0F2942]">NGO / Organization Details</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Organization Name</label>
                  <input
                    type="text"
                    required
                    value={organizationName}
                    onChange={(e) => setOrganizationName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Registration Number</label>
                  <input
                    type="text"
                    required
                    value={registrationNumber}
                    onChange={(e) => setRegistrationNumber(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Mission Statement</label>
                <textarea
                  rows={2}
                  value={missionStatement}
                  onChange={(e) => setMissionStatement(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            </div>
          )}

          {roleTab !== 'donor' && (
            <div className="border-t border-slate-200 pt-4 space-y-3 bg-[#F8FAF9] p-4 rounded-md border">
              <h3 className="text-sm font-bold text-[#0F2942]">
                Required Verification Documents (JPG, PNG, or PDF up to 5 MB)
              </h3>
              <p className="text-xs text-slate-600">
                Sensitive identity documents are stored privately and reviewed strictly by system administrators.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">CNIC Copy *</label>
                  <input
                    type="file"
                    required
                    accept=".jpg,.jpeg,.png,.pdf"
                    onChange={(e) => setCnicFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-slate-600"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Proof of Need / Audit Letter *</label>
                  <input
                    type="file"
                    required
                    accept=".jpg,.jpeg,.png,.pdf"
                    onChange={(e) => setProofFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-slate-600"
                  />
                </div>
              </div>
              {roleTab === 'ngo' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    NGO Registration Certificate *
                  </label>
                  <input
                    type="file"
                    required
                    accept=".jpg,.jpeg,.png,.pdf"
                    onChange={(e) => setNgoCertFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-slate-600"
                  />
                </div>
              )}
            </div>
          )}

          {feedback && (
            <div
              className={`text-xs p-3 rounded border space-y-1 ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              <p>{feedback.text}</p>
              {feedback.previewUrl && (
                <a
                  href={feedback.previewUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block underline font-semibold text-[#0F2942]"
                >
                  Open Sandbox Test Email Inbox to View Code
                </a>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 rounded-md cursor-pointer"
          >
            {submitting
              ? 'Creating Account...'
              : roleTab === 'donor'
              ? 'Create Donor Account'
              : 'Submit Registration for Verification'}
          </button>
        </form>

        <p className="text-xs text-center text-slate-600">
          Already have an account?{' '}
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="text-[#0F2942] font-semibold hover:underline cursor-pointer"
          >
            Sign in here
          </button>
        </p>
      </div>
    </div>
  );
}

export function AdminLoginPage() {
  const { setSession, navigate, user } = useAuth();
  const [needsSetup, setNeedsSetup] = useState(false);
  const [checking, setChecking] = useState(true);

  const [name, setName] = useState('System Administrator');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user?.role === 'admin') {
      navigate('/admin');
      return;
    }
    apiRequest<{ needsSetup: boolean }>('/api/admin/bootstrap-status')
      .then((res) => setNeedsSetup(res.needsSetup))
      .catch(() => setNeedsSetup(false))
      .finally(() => setChecking(false));
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (needsSetup) {
        const res = await apiRequest<{ token: string; user: UserProfile }>('/api/admin/bootstrap', {
          method: 'POST',
          body: JSON.stringify({ name, email, password, confirmPassword }),
        });
        setSession(res.user, res.token);
        navigate('/admin');
      } else {
        const res = await apiRequest<{ token: string; user: UserProfile }>('/api/admin/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setSession(res.user, res.token);
        navigate('/admin');
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[80vh] bg-[#0F2942] flex items-center justify-center px-4 py-12">
      <div className="bg-white border border-slate-200 rounded-lg max-w-md w-full p-8 space-y-6 shadow-xl">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-amber-700 uppercase tracking-wider">
            {needsSetup ? <ShieldAlert className="w-4 h-4" /> : <ShieldCheck className="w-4 h-4" />}
            {needsSetup ? 'First-Run Admin Setup' : 'Restricted Administrator Access'}
          </div>
          <h1 className="text-2xl font-bold text-[#0F2942]">
            {needsSetup ? 'Claim Administrator Account' : 'Administrator Sign In'}
          </h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            {needsSetup
              ? 'No administrator account is configured yet. Create the initial admin account below (this setup form permanently locks once claimed).'
              : 'Sign in with your administrator credentials to manage verifications, requests, and financial audits.'}
          </p>
        </div>

        {checking ? (
          <div className="h-32 bg-slate-100 rounded animate-pulse" />
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {needsSetup && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Administrator Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Admin Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Password</label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
            {needsSetup && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm Password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>
            )}

            {error && <p className="text-xs text-red-700 bg-red-50 border border-red-200 p-3 rounded">{error}</p>}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#0F2942] hover:bg-[#173a5c] disabled:opacity-60 rounded-md cursor-pointer"
            >
              {submitting ? 'Authenticating...' : needsSetup ? 'Initialize Admin Account' : 'Sign In to Admin Panel'}
            </button>
          </form>
        )}

        <div className="pt-3 border-t border-slate-200 text-center">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="text-xs text-slate-500 hover:text-[#0F2942] cursor-pointer"
          >
            Return to Public Website
          </button>
        </div>
      </div>
    </div>
  );
}
