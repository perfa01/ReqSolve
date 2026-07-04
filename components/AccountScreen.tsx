'use client';

/**
 * AccountScreen — the signed-in user's self-service settings.
 *
 * Covers profile (display name), UI language, password change, and the
 * email-notification toggle. Each section writes to its own /api/account or
 * /api/auth endpoint and reflects success/error inline.
 */

import { useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { ThemeSwitcher } from '@/components/ThemeSwitcher';
import { useSession } from '@/lib/session';

/** Reads an image file and downscales it to a square thumbnail data URL (cover
 *  crop), so what we store and ship stays tiny regardless of the source size. */
function toThumbnail(file: File, size = 128): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read failed'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('decode failed'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return reject(new Error('no canvas'));
        const scale = Math.max(size / img.width, size / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

/** Self-service account settings screen; see file header. */
export function AccountScreen() {
  const t = useTranslations('account');
  const tc = useTranslations('common');
  const { user, setUser, refreshUsers } = useSession();
  const [name, setName] = useState(user.name);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [savingPw, setSavingPw] = useState(false);

  const fileRef = useRef<HTMLInputElement>(null);
  const [avatarMsg, setAvatarMsg] = useState<string | null>(null);
  const [avatarBusy, setAvatarBusy] = useState(false);

  async function onPickAvatar(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ''; // allow re-picking the same file
    if (!file) return;
    setAvatarMsg(null);
    setAvatarBusy(true);
    try {
      const avatar = await toThumbnail(file);
      const res = await fetch('/api/account/avatar', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatar }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.user) {
        setUser(data.user);
        refreshUsers();
      } else {
        setAvatarMsg(data.error || t('avatarFailed'));
      }
    } catch {
      setAvatarMsg(t('avatarFailed'));
    } finally {
      setAvatarBusy(false);
    }
  }

  async function removeAvatar() {
    setAvatarBusy(true);
    setAvatarMsg(null);
    const res = await fetch('/api/account/avatar', { method: 'DELETE' });
    const data = await res.json().catch(() => ({}));
    setAvatarBusy(false);
    if (res.ok && data.user) {
      setUser(data.user);
      refreshUsers();
    } else {
      setAvatarMsg(data.error || t('avatarFailed'));
    }
  }

  const [emailNotify, setEmailNotify] = useState(user.emailNotifications);
  async function toggleEmailNotify() {
    const value = !emailNotify;
    // Optimistic flip; revert local state if the PATCH fails, then sync session user.
    setEmailNotify(value);
    await fetch('/api/account/notifications', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ emailNotifications: value }),
    }).catch(() => setEmailNotify(!value));
    setUser({ ...user, emailNotifications: value });
  }

  async function saveProfile() {
    setSavingProfile(true);
    setProfileMsg(null);
    const res = await fetch('/api/auth/me', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    });
    const data = await res.json().catch(() => ({}));
    setSavingProfile(false);
    if (res.ok && data.user) {
      setUser(data.user);
      refreshUsers();
      setProfileMsg(t('saved'));
    } else {
      setProfileMsg(data.error || t('couldNotSave'));
    }
  }

  async function changePassword() {
    setPwMsg(null);
    // Confirm match is checked client-side before hitting the API.
    if (next !== confirm) {
      setPwMsg({ ok: false, text: t('passwordsNoMatch') });
      return;
    }
    setSavingPw(true);
    const res = await fetch('/api/auth/password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ current, next }),
    });
    const data = await res.json().catch(() => ({}));
    setSavingPw(false);
    if (res.ok) {
      setPwMsg({ ok: true, text: t('passwordUpdated') });
      setCurrent('');
      setNext('');
      setConfirm('');
    } else {
      setPwMsg({ ok: false, text: data.error || t('couldNotUpdatePassword') });
    }
  }

  return (
    <div className="account">
      <div className="account__head">
        <Avatar name={user.name} src={user.avatar ?? undefined} size="lg" />
        <div>
          <div className="account__name">{user.name}</div>
          <div className="account__meta">
            {user.email} · {user.role === 'admin' ? t('administrator') : t('agent')}
          </div>
          <div className="account__avatar-actions">
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={onPickAvatar} />
            <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()} loading={avatarBusy}>
              {t('changePhoto')}
            </Button>
            {user.avatar && (
              <Button variant="ghost" size="sm" onClick={removeAvatar} disabled={avatarBusy}>
                {t('removePhoto')}
              </Button>
            )}
          </div>
          {avatarMsg && <p className="settings-hint">{avatarMsg}</p>}
        </div>
      </div>

      <section className="settings-section">
        <div className="settings-section__label">{t('profile')}</div>
        <div className="form-row" style={{ alignItems: 'flex-end' }}>
          <Input label={t('displayName')} value={name} onChange={(e) => setName(e.target.value)} />
          <Button variant="secondary" onClick={saveProfile} loading={savingProfile} disabled={!name.trim() || name.trim() === user.name}>
            {tc('save')}
          </Button>
        </div>
        {profileMsg && <p className="settings-hint">{profileMsg}</p>}
      </section>

      <section className="settings-section">
        <div className="settings-section__label">{t('languageSection')}</div>
        <p className="settings-hint" style={{ marginTop: 0 }}>{t('languageDesc')}</p>
        <LanguageSwitcher />
      </section>

      <section className="settings-section">
        <div className="settings-section__label">{t('appearanceSection')}</div>
        <p className="settings-hint" style={{ marginTop: 0 }}>{t('appearanceDesc')}</p>
        <ThemeSwitcher />
      </section>

      <section className="settings-section">
        <div className="settings-section__label">{t('changePassword')}</div>
        <div className="form-grid" style={{ maxWidth: 360 }}>
          <Input label={t('currentPassword')} type="password" value={current} onChange={(e) => setCurrent(e.target.value)} />
          <Input label={t('newPassword')} type="password" value={next} onChange={(e) => setNext(e.target.value)} hint={t('passwordHint')} />
          <Input label={t('confirmNewPassword')} type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          {pwMsg && (
            <div className={pwMsg.ok ? 'account__ok' : 'auth__error'}>{pwMsg.text}</div>
          )}
          <div>
            <Button variant="primary" onClick={changePassword} loading={savingPw} disabled={!current || next.length < 8}>
              {t('updatePassword')}
            </Button>
          </div>
        </div>
      </section>

      <section className="settings-section">
        <div className="settings-section__label">{t('notifications')}</div>
        <div className="ai-feature">
          <div className="ai-feature__body">
            <div className="ai-feature__title">{t('emailNotifications')}</div>
            <div className="ai-feature__desc">{t('emailNotificationsDesc')}</div>
          </div>
          <button role="switch" aria-checked={emailNotify} className={'switch' + (emailNotify ? ' switch--on' : '')} onClick={toggleEmailNotify}>
            <span className="switch__knob" />
          </button>
        </div>
      </section>
    </div>
  );
}
