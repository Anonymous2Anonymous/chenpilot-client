import { render, screen, fireEvent, waitFor, within } from '@testing-library/react';
import toast from 'react-hot-toast';
import SettingsPage from './page';
import { push } from 'next/navigation';

vi.mock('@/components/layout/ChatLayout', () => ({
  ChatLayout: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/store/slices/authSlice', () => ({
  fetchProfile: vi.fn(),
  logout: vi.fn(),
}));

vi.mock('@/store', () => ({
  useAppDispatch: vi.fn(() => vi.fn((action: unknown) => action)),
  useAppSelector: vi.fn((cb: (state: { auth: { isAuthenticated: boolean; user: { name: string; email: string; address: string; authProvider: string }; isLoading: boolean }; ui: { theme: { mode: string } } }) => unknown) =>
    cb({
      auth: {
        isAuthenticated: true,
        user: { name: 'Alice', email: 'alice@example.com', address: 'G123', authProvider: 'email' },
        isLoading: false,
      },
      ui: { theme: { mode: 'dark' } },
    }),
  ),
}));

vi.mock('@/services/api', () => ({
  default: {
    deleteAccount: vi.fn(),
    exportUserData: vi.fn(),
  },
}));

vi.mock('next/navigation', () => {
  const push = vi.fn();
  return { useRouter: vi.fn(() => ({ push })), push };
});
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));

import apiService from '@/services/api';

const deleteAccountMock = vi.mocked(apiService.deleteAccount);
const pushMock = vi.mocked(push);
const toastSuccess = vi.mocked(toast.success);

const renderPage = () => render(<SettingsPage />);

beforeEach(() => {
  deleteAccountMock.mockReset();
  pushMock.mockClear();
  toastSuccess.mockClear();
});

function openDeletionReview() {
  fireEvent.change(screen.getByPlaceholderText('alice@example.com'), {
    target: { value: 'alice@example.com' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Delete Account' }));
  return screen.getByRole('dialog');
}

test('final deletion review names the account and does not default-focus confirmation', () => {
  renderPage();
  const dialog = openDeletionReview();
  expect(dialog).toBeInTheDocument();
  expect(within(dialog).getByText(/alice@example.com/)).toBeInTheDocument();
  expect(within(dialog).getByText(/all associated data/i)).toBeInTheDocument();
  expect(within(dialog).getByText(/cannot be undone/i)).toBeInTheDocument();
  expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Cancel' }));
  expect(within(dialog).getByRole('button', { name: 'Delete Account' })).toHaveAttribute('type', 'button');
  expect(within(dialog).queryByRole('form')).not.toBeInTheDocument();
  expect(deleteAccountMock).not.toHaveBeenCalled();
});

test('confirming the final review calls the delete endpoint', async () => {
  deleteAccountMock.mockResolvedValue({ api: true, removed: [], remaining: [] });
  renderPage();
  const dialog = openDeletionReview();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete Account' }));
  await waitFor(() => expect(deleteAccountMock).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
});

test('server rejection leaves the review open and announces the error', async () => {
  deleteAccountMock.mockRejectedValue(new Error('Deletion rejected'));
  renderPage();
  const dialog = openDeletionReview();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Delete Account' }));

  expect(await within(dialog).findByRole('alert')).toHaveTextContent('Deletion rejected');
  expect(screen.getByRole('dialog')).toBeInTheDocument();
});

test('canceling the review closes it without calling deleteAccount', () => {
  renderPage();
  const dialog = openDeletionReview();
  fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

  expect(deleteAccountMock).not.toHaveBeenCalled();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('Escape closes the review without calling deleteAccount', () => {
  renderPage();
  const dialog = openDeletionReview();
  fireEvent.keyDown(dialog, { key: 'Escape' });

  expect(deleteAccountMock).not.toHaveBeenCalled();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
