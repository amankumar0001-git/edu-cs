import React, { useState } from 'react';
import { googleAvailable, googleLoginUrl } from '../../api';
import { beginGoogle } from '../../session';
import { Alert, Button } from '../../ui';

/** Full-page navigation to the backend Google login (which 302s to Google). */
export const GoogleButton: React.FC<{
  label: string;
  shared: boolean;
  disabled: boolean;
  onPending: (pending: boolean) => void;
}> = ({ label, shared, disabled, onPending }) => {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  const start = async () => {
    setError('');
    onPending(true);
    setPending(true);
    try {
      if (await googleAvailable()) {
        try {
          beginGoogle(shared);
        } catch {
          setError('Google sign-in needs browser storage. Allow site data or use email instead.');
          return;
        }
        window.location.assign(googleLoginUrl(shared));
      } else {
        setError('Google sign-in isn’t set up here. Use email or continue as a guest.');
      }
    } catch {
      setError('We couldn’t reach Google sign-in. Check your connection and try again.');
    } finally {
      onPending(false);
      setPending(false);
    }
  };

  return <>
  <Button
    variant="outline"
    onClick={start}
    disabled={disabled}
    loading={pending}
    className="w-full inline-flex items-center justify-center gap-3 rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm font-semibold text-[#1A1A1A] shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-gray-300 hover:bg-gray-50"
  >
    <svg className="w-5 h-5" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3c-1.6 4.7-6.1 8-11.3 8a12 12 0 1 1 0-24c3 0 5.8 1.1 7.9 3l5.7-5.7A20 20 0 1 0 24 44a20 20 0 0 0 19.6-23.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8A12 12 0 0 1 24 12c3 0 5.8 1.1 7.9 3l5.7-5.7A20 20 0 0 0 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2A12 12 0 0 1 12.7 28l-6.5 5A20 20 0 0 0 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3a12 12 0 0 1-4.1 5.6l6.2 5.2C41 35.6 44 30.3 44 24c0-1.2-.1-2.4-.4-3.5z" />
    </svg>
    {label}
  </Button>
  {error && <Alert className="mt-2" tone="error">{error}</Alert>}
  </>;
};
