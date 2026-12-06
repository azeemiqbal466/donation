import { Bell, Check, KeyRound, UserCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { apiRequest } from '../services/api.ts';
import type { NotificationItem, UserProfile } from '../types/index.ts';
import { formatDateTime } from '../utils/format.ts';

export function ProfilePage() {
  const { user, setSession } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [address, setAddress] = useState(user?.address || '');
  const [city, setCity] = useState(user?.city || '');
  const [organizationName, setOrganizationName] = useState(user?.organizationName || '');
  const [registrationNumber, setRegistrationNumber] = useState(user?.registrationNumber || '');
  const [missionStatement, setMissionStatement] = useState(user?.missionStatement || '');
  const [avatar, setAvatar] = useState<File | null>(null);
  const [profileMsg, setProfileMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwMsg, setPwMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileMsg(null);
    try {
      const fd = new FormData();
      fd.append('name', name);
      fd.append('phone', phone);
      fd.append('address', address);
      fd.append('city', city);
      if (user?.role === 'ngo') {
        fd.append('organizationName', organizationName);
        fd.append('registrationNumber', registrationNumber);
        fd.append('missionStatement', missionStatement);
      }
      if (avatar) fd.append('avatar', avatar);

      const res = await apiRequest<{ message: string; user: UserProfile }>('/api/auth/profile', {
        method: 'PUT',
        body: fd,
      });
      setSession(res.user);
      setProfileMsg({ type: 'ok', text: res.message });
    } catch (err) {
      setProfileMsg({ type: 'err', text: (err as Error).message });
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwMsg(null);
    try {
      const res = await apiRequest<{ message: string }>('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ oldPassword, newPassword, confirmPassword }),
      });
      setPwMsg({ type: 'ok', text: res.message });
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPwMsg({ type: 'err', text: (err as Error).message });
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8">
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="flex items-center gap-3 border-b border-slate-200 pb-4">
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.name}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-full object-cover border border-slate-200"
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center text-[#0F2942] font-bold text-lg">
              {user?.name?.charAt(0).toUpperCase()}
            </div>
          )}
          <div>
            <h1 className="text-xl font-bold text-[#0F2942]">Edit Profile</h1>
            <p className="text-xs text-slate-500">
              {user?.email} · Role: {user?.role?.toUpperCase()}
            </p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Profile Photo (JPG/PNG)</label>
            <input
              type="file"
              accept=".jpg,.jpeg,.png"
              onChange={(e) => setAvatar(e.target.files?.[0] || null)}
              className="w-full text-xs text-slate-600"
            />
          </div>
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
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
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

          {user?.role === 'ngo' && (
            <div className="border-t border-slate-200 pt-4 space-y-3">
              <h3 className="text-sm font-bold text-[#0F2942]">Organization Details</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Organization Name</label>
                  <input
                    type="text"
                    value={organizationName}
                    onChange={(e) => setOrganizationName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Registration Number</label>
                  <input
                    type="text"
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

          {profileMsg && (
            <p
              className={`text-xs p-3 rounded border ${
                profileMsg.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              {profileMsg.text}
            </p>
          )}

          <button
            type="submit"
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0F2942] hover:bg-[#173a5c] rounded-md inline-flex items-center gap-2 cursor-pointer"
          >
            <UserCheck className="w-4 h-4" /> Save Profile Changes
          </button>
        </form>
      </div>

      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-6 space-y-5 h-fit">
        <div className="flex items-center gap-2 border-b border-slate-200 pb-4">
          <KeyRound className="w-5 h-5 text-[#0F2942]" />
          <h2 className="text-lg font-bold text-[#0F2942]">Change Password</h2>
        </div>

        <form onSubmit={handleChangePassword} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Current Password</label>
            <input
              type="password"
              required
              value={oldPassword}
              onChange={(e) => setOldPassword(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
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

          {pwMsg && (
            <p
              className={`text-xs p-3 rounded border ${
                pwMsg.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              {pwMsg.text}
            </p>
          )}

          <button
            type="submit"
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md cursor-pointer"
          >
            Update Password
          </button>
        </form>
      </div>
    </div>
  );
}

export function NotificationsPage() {
  const { refreshUnreadCount } = useAuth();
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadNotifications = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ notifications: NotificationItem[] }>('/api/notifications');
      setNotifications(res.notifications);
      await refreshUnreadCount();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications();
  }, []);

  const markRead = async (id: string) => {
    await apiRequest(`/api/notifications/${id}/read`, { method: 'PATCH' });
    await loadNotifications();
  };

  const markAllRead = async () => {
    await apiRequest('/api/notifications/read-all', { method: 'POST' });
    await loadNotifications();
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2.5">
          <Bell className="w-6 h-6 text-[#0F2942]" />
          <div>
            <h1 className="text-2xl font-bold text-[#0F2942]">Notifications</h1>
            <p className="text-xs text-slate-500">Account updates, donation confirmations, and fund usage alerts</p>
          </div>
        </div>
        {notifications.some((n) => !n.isRead) && (
          <button
            type="button"
            onClick={markAllRead}
            className="px-4 py-2 text-xs font-semibold text-[#0F2942] border border-slate-300 hover:bg-white rounded-md inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4" /> Mark All Read
          </button>
        )}
      </div>

      {loading ? (
        <div className="h-44 bg-white border border-slate-200 rounded-lg animate-pulse" />
      ) : notifications.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-500">
          You have no notifications right now.
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((n) => (
            <div
              key={n._id}
              className={`border rounded-lg p-4 flex items-start justify-between gap-4 ${
                n.isRead ? 'bg-white border-slate-200' : 'bg-emerald-50/60 border-emerald-200'
              }`}
            >
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#0F2942]">{n.title}</p>
                <p className="text-sm text-slate-700">{n.message}</p>
                <p className="text-xs text-slate-500 font-mono-tabular">{formatDateTime(n.createdAt)}</p>
              </div>
              {!n.isRead && (
                <button
                  type="button"
                  onClick={() => markRead(n._id)}
                  className="px-3 py-1 text-xs font-semibold text-emerald-800 border border-emerald-300 rounded hover:bg-emerald-100 shrink-0 cursor-pointer"
                >
                  Mark Read
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
