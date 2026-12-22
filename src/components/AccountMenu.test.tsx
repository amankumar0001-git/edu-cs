import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AccountMenu } from './AccountMenu';

const mocks = vi.hoisted(() => ({
  guest: true,
  create: vi.fn(),
  leave: vi.fn(),
  prepare: vi.fn(),
  reset: vi.fn(),
  save: vi.fn(async () => true),
  remove: vi.fn(),
  download: vi.fn(),
}));
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({
    user: { id: mocks.guest ? 0 : 7, full_name: 'Student' },
    isGuest: mocks.guest, isLocalGuest: mocks.guest, sharedDevice: false,
    upgradeGuest: mocks.create, logout: mocks.leave,
  }),
}));
vi.mock('../context/AppDataContext', () => ({
  useProgress: () => ({ notes: { math: 'synthetic' }, completed: new Set(), weak: new Set() }),
  useSync: () => ({ saveNow: mocks.save, syncLabel: 'This device' }),
}));
vi.mock('../api', () => ({
  ApiError: class extends Error {}, deleteAccount: mocks.remove, exportAccount: mocks.download,
}));
vi.mock('../context/guestTransfer', () => ({ prepareGuestTransfer: mocks.prepare }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  mocks.guest = true;
});

function showMenu() {
  render(<MemoryRouter><AccountMenu onResetProgress={mocks.reset} /></MemoryRouter>);
  fireEvent.click(screen.getByLabelText(/Account menu/));
}

describe('student control over progress', () => {
  it('asks for consent before preparing any transfer and keeps the form open on failure', async () => {
    showMenu();
    fireEvent.click(screen.getByText('Create an account'));
    const submit = screen.getByText('Create account and sync') as HTMLButtonElement;
    expect(submit.disabled).toBe(true);
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'test@example.test' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'synthetic-only' } });
    expect(mocks.prepare).not.toHaveBeenCalled();
    expect(mocks.create).not.toHaveBeenCalled();
    mocks.prepare.mockRejectedValueOnce(new Error('untrusted diagnostic'));
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(submit);
    const warning = await screen.findByRole('alert');
    expect(warning.textContent).toContain('guest progress is still here');
    expect(warning.textContent).not.toContain('untrusted diagnostic');
    expect(mocks.create).not.toHaveBeenCalled();
    const transfer = vi.fn();
    mocks.prepare.mockResolvedValueOnce(transfer);
    fireEvent.click(submit);
    await waitFor(() => expect(mocks.create).toHaveBeenCalledWith('test@example.test', 'synthetic-only', undefined, transfer));
    expect(transfer).not.toHaveBeenCalled();
  });

  it('keeps private fields out of the next guest form when cancelled', () => {
    showMenu();
    fireEvent.click(screen.getByText('Create an account'));
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'test@example.test' } });
    fireEvent.click(screen.getByText('Keep studying as a guest'));
    fireEvent.click(screen.getByText('Save progress'));
    expect((screen.getByLabelText('Email') as HTMLInputElement).value).toBe('');
    expect(mocks.prepare).not.toHaveBeenCalled();
  });

  it('requires confirmation before clearing guest progress and hides account deletion', async () => {
    showMenu();
    expect(screen.queryByText('Delete account')).toBeNull();
    const clear = screen.getByText('Clear guest progress');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    fireEvent.click(clear);
    expect(mocks.reset).not.toHaveBeenCalled();
    fireEvent.click(clear);
    expect(confirm).toHaveBeenCalledTimes(2);
    await screen.findByText('Progress cleared.');
    expect(mocks.reset).toHaveBeenCalledTimes(1);
  });

  it('downloads guest progress entirely on the device', async () => {
    const create = vi.fn(() => 'blob:test-document');
    Object.defineProperty(URL, 'createObjectURL', { value: create, configurable: true });
    Object.defineProperty(URL, 'revokeObjectURL', { value: vi.fn(), configurable: true });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    showMenu();
    fireEvent.click(screen.getByText('Download my data'));
    expect(create).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Download JSON'));
    await waitFor(() => expect(click).toHaveBeenCalledOnce());
    expect(create).toHaveBeenCalledWith(expect.any(Blob));
    expect(mocks.save).not.toHaveBeenCalled();
    expect(mocks.download).not.toHaveBeenCalled();
  });

  it('requires explicit confirmation to remove an account, then signs out', async () => {
    mocks.guest = false;
    showMenu();
    fireEvent.click(screen.getByText('Delete account'));
    const submit = screen.getAllByText('Delete account').at(-1)!;
    fireEvent.click(submit);
    expect(mocks.remove).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/Current password/), { target: { value: 'synthetic-only' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(submit);
    await waitFor(() => expect(mocks.leave).toHaveBeenCalledOnce());
    expect(mocks.remove).toHaveBeenCalledWith('synthetic-only');
  });
});
