import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  ChatAttachmentReview,
  MAX_CHAT_ATTACHMENT_SIZE,
  describeAttachmentType,
} from './ChatAttachmentReview';

describe('ChatAttachmentReview', () => {
  it('shows file names and sizes, allows removal, and only confirms after user action', async () => {
    const onConfirm = vi.fn();
    render(<ChatAttachmentReview onConfirm={onConfirm} />);

    const file = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    fireEvent.change(screen.getByLabelText('Choose chat attachments'), {
      target: { files: [file] },
    });

    expect(screen.getByText('notes.txt')).toBeInTheDocument();
    expect(screen.getByText('1 KB')).toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Remove notes.txt' }));
    expect(screen.queryByText('notes.txt')).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Choose chat attachments'), {
      target: { files: [file] },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm and send attachments' }));

    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith([file]));
  });

  it('rejects unsupported and oversized files without calling the upload callback', () => {
    const onConfirm = vi.fn();
    render(<ChatAttachmentReview onConfirm={onConfirm} />);

    const unsupported = new File(['x'], 'script.js', { type: 'application/javascript' });
    const oversized = new File([new Uint8Array(MAX_CHAT_ATTACHMENT_SIZE + 1)], 'large.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByLabelText('Choose chat attachments'), {
      target: { files: [unsupported, oversized] },
    });

    expect(screen.getByRole('alert')).toHaveTextContent('unsupported file type');
    expect(screen.getByRole('alert')).toHaveTextContent('10 MB per-file limit');
    expect(screen.queryByRole('button', { name: 'Confirm and send attachments' })).not.toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('shows each file type and a draft summary, and can clear the draft (#669)', () => {
    const onConfirm = vi.fn();
    render(<ChatAttachmentReview onConfirm={onConfirm} />);

    const pdf = new File(['%PDF'], 'report.pdf', { type: 'application/pdf' });
    const image = new File(['png'], 'chart.png', { type: 'image/png' });
    fireEvent.change(screen.getByLabelText('Choose chat attachments'), {
      target: { files: [pdf, image] },
    });

    expect(screen.getByText('PDF document')).toBeInTheDocument();
    expect(screen.getByText('PNG image')).toBeInTheDocument();
    expect(screen.getByTestId('attachment-summary')).toHaveTextContent('2 of 5 files');

    fireEvent.click(screen.getByRole('button', { name: 'Remove all' }));
    expect(screen.queryByText('report.pdf')).not.toBeInTheDocument();
    expect(screen.queryByText('chart.png')).not.toBeInTheDocument();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('falls back to the extension for unknown types', () => {
    expect(describeAttachmentType({ name: 'data.xyz', type: '' })).toBe('XYZ file');
    expect(describeAttachmentType({ name: 'README', type: '' })).toBe('Unknown type');
  });
});
