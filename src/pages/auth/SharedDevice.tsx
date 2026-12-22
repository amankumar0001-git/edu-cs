import React from 'react';

export const SharedDevice: React.FC<{
  checked: boolean;
  disabled: boolean;
  onChange: (checked: boolean) => void;
}> = ({ checked, disabled, onChange }) => (
  <label className="flex items-start gap-2.5 text-sm cursor-pointer">
    <input
      type="checkbox"
      className="mt-0.5 size-4 shrink-0 accent-accent"
      checked={checked}
      onChange={(event) => onChange(event.target.checked)}
      disabled={disabled}
      aria-describedby="shared-device-help"
    />
    <span>
      <span className="font-semibold">I’m using a shared device</span>
      <span className="block text-xs text-ink-muted mt-1" id="shared-device-help">
        Keep local study data in this tab only. Sign out before leaving.
      </span>
    </span>
  </label>
);
