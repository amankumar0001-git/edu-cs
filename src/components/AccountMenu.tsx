import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, User as UserIcon, ChevronDown, Sparkles, RotateCcw } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GuestUpgradeModal } from './GuestUpgradeModal';

const initialsOf = (user: { email: string | null; full_name: string | null }): string => {
  if (user.full_name) {
    return user.full_name
      .split(' ')
      .map((p) => p[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
  }
  return (user.email ?? '?').slice(0, 2).toUpperCase();
};

export const AccountMenu: React.FC<{ onResetProgress?: () => void }> = ({ onResetProgress }) => {
  const { user, isGuest, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && open) {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!user) return null;

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const label = isGuest ? 'Guest' : user.full_name || user.email || 'Account';

  return (
    <>
      {isGuest && (
        <button
          type="button"
          onClick={() => setUpgradeOpen(true)}
          className="hidden sm:inline-flex items-center gap-2 rounded-full bg-blue-600 px-3.5 py-2 text-xs font-bold uppercase tracking-wide text-white transition-colors hover:bg-blue-700"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Save progress
        </button>
      )}

      <div className="relative" ref={ref}>
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={`Account menu: ${label}`}
          className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white py-1.5 pl-1.5 pr-3 transition-colors hover:border-gray-300"
        >
          {user.avatar_url ? (
            <img src={user.avatar_url} alt="" className="w-7 h-7 rounded-full object-cover" />
          ) : (
            <span
              className={`grid h-7 w-7 place-items-center rounded-full text-[11px] font-black text-white ${
                isGuest ? 'bg-gray-400' : 'bg-[#1A1A1A]'
              }`}
            >
              {isGuest ? <UserIcon className="w-3.5 h-3.5" /> : initialsOf(user)}
            </span>
          )}
          <span className="hidden md:block max-w-[10rem] truncate text-xs font-bold text-gray-700">
            {label}
          </span>
          <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
        </button>

        {open && (
          <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-gray-200 bg-white p-2 shadow-xl">
            <div className="px-3 py-2">
              <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">
                {isGuest ? 'Guest session' : 'Signed in as'}
              </p>
              <p className="mt-0.5 truncate text-sm font-bold text-gray-800">
                {isGuest ? 'Progress saved on this device' : user.email}
              </p>
            </div>

            {isGuest && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setUpgradeOpen(true);
                }}
                className="mt-1 flex w-full items-center gap-2 rounded-xl bg-blue-50 px-3 py-2.5 text-sm font-bold text-blue-700 hover:bg-blue-100"
              >
                <Sparkles className="w-4 h-4" />
                Create an account
              </button>
            )}

            {onResetProgress && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('Reset all your progress and notes? This cannot be undone.')) {
                    onResetProgress();
                    setOpen(false);
                  }
                }}
                className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50 hover:text-amber-700"
              >
                <RotateCcw className="w-4 h-4" />
                Reset progress
              </button>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-50 hover:text-red-600"
            >
              <LogOut className="w-4 h-4" />
              {isGuest ? 'Exit guest session' : 'Log out'}
            </button>
          </div>
        )}
      </div>

      <GuestUpgradeModal open={upgradeOpen} onClose={() => setUpgradeOpen(false)} />
    </>
  );
};
