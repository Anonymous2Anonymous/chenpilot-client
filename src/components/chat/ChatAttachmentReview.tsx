'use client';

import { useRef, useState } from 'react';
import { Paperclip, Trash2 } from 'lucide-react';

export const MAX_CHAT_ATTACHMENT_SIZE = 10 * 1024 * 1024;
export const MAX_CHAT_ATTACHMENT_TOTAL_SIZE = 20 * 1024 * 1024;
export const MAX_CHAT_ATTACHMENTS = 5;

/** Supported MIME types and the label shown for each in the review list (#669). */
const ATTACHMENT_TYPE_LABELS: Record<string, string> = {
  'image/jpeg': 'JPEG image',
  'image/png': 'PNG image',
  'image/webp': 'WebP image',
  'application/pdf': 'PDF document',
  'text/plain': 'Text file',
  'text/csv': 'CSV file',
};

const SUPPORTED_ATTACHMENT_TYPES = new Set(Object.keys(ATTACHMENT_TYPE_LABELS));

/** Human-readable file type, e.g. "PDF document"; falls back to the extension. */
export function describeAttachmentType(file: Pick<File, 'name' | 'type'>): string {
  const known = ATTACHMENT_TYPE_LABELS[file.type];
  if (known) return known;
  const extension = file.name.includes('.') ? file.name.split('.').pop()?.trim().toUpperCase() : '';
  return extension ? `${extension} file` : 'Unknown type';
}

interface ChatAttachmentReviewProps {
  onConfirm: (files: File[]) => Promise<void> | void;
}

export function formatFileSize(bytes: number): string {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.ceil(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ChatAttachmentReview({ onConfirm }: ChatAttachmentReviewProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const addFiles = (selectedFiles: File[]) => {
    const accepted: File[] = [];
    const errors: string[] = [];
    let totalSize = files.reduce((total, file) => total + file.size, 0);

    for (const file of selectedFiles) {
      if (!SUPPORTED_ATTACHMENT_TYPES.has(file.type)) {
        errors.push(`${file.name}: unsupported file type.`);
      } else if (file.size > MAX_CHAT_ATTACHMENT_SIZE) {
        errors.push(`${file.name}: exceeds the 10 MB per-file limit.`);
      } else if (files.length + accepted.length >= MAX_CHAT_ATTACHMENTS) {
        errors.push(`You can attach up to ${MAX_CHAT_ATTACHMENTS} files.`);
      } else if (totalSize + file.size > MAX_CHAT_ATTACHMENT_TOTAL_SIZE) {
        errors.push('Attachments exceed the 20 MB total limit.');
      } else {
        accepted.push(file);
        totalSize += file.size;
      }
    }

    if (accepted.length) setFiles((current) => [...current, ...accepted]);
    setError(errors.join(' '));
  };

  const confirm = async () => {
    if (!files.length || isSending) return;
    setIsSending(true);
    setError('');
    try {
      await onConfirm(files);
      setFiles([]);
    } catch (confirmError) {
      setError(confirmError instanceof Error ? confirmError.message : 'Attachments could not be sent. Please try again.');
    } finally {
      setIsSending(false);
    }
  };

  const totalSize = files.reduce((total, file) => total + file.size, 0);

  return (
    <section
      aria-label="Attachment review"
      className={`mb-3 space-y-2 rounded-md border border-dashed p-3 transition-colors ${isDragging ? 'border-blue-400 bg-blue-500/10' : 'border-transparent'}`}
      onDragEnter={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragOver={(event) => {
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragging(false);
      }}
      onDrop={(event) => {
        event.preventDefault();
        setIsDragging(false);
        addFiles(Array.from(event.dataTransfer.files));
      }}
    >
      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,application/pdf,text/plain,text/csv"
        className="sr-only"
        aria-label="Choose chat attachments"
        onChange={(event) => {
          addFiles(Array.from(event.currentTarget.files ?? []));
          event.currentTarget.value = '';
        }}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="inline-flex items-center gap-2 rounded-md border border-gray-700 px-3 py-2 text-sm text-gray-200 hover:bg-gray-800"
      >
        <Paperclip aria-hidden="true" className="h-4 w-4" />
        Add files
      </button>
      <span className="ml-2 text-xs text-gray-500">or drop files here</span>
      <p className="text-xs text-amber-300">This chat service currently accepts text only; selected file contents cannot be uploaded.</p>

      {files.length > 0 && (
        <div className="rounded-md border border-gray-700 p-3" aria-label="Files to review">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h3 className="text-sm font-medium text-white">Review attachments</h3>
            <button
              type="button"
              onClick={() => {
                setFiles([]);
                setError('');
              }}
              disabled={isSending}
              className="text-xs text-gray-400 hover:text-white disabled:opacity-50"
            >
              Remove all
            </button>
          </div>
          <p className="mb-2 text-xs text-gray-400" data-testid="attachment-summary">
            {files.length} of {MAX_CHAT_ATTACHMENTS} files · {formatFileSize(totalSize)} of 20 MB. Nothing is sent until you confirm.
          </p>
          <ul className="space-y-2">
            {files.map((file, index) => (
              <li key={`${file.name}-${file.lastModified}-${index}`} className="flex min-w-0 items-center gap-2 text-sm">
                <span className="min-w-0 flex-1 truncate text-gray-200" title={file.name}>{file.name}</span>
                <span className="shrink-0 text-xs text-gray-400">{describeAttachmentType(file)}</span>
                <span className="shrink-0 text-xs text-gray-400">{formatFileSize(file.size)}</span>
                <button
                  type="button"
                  aria-label={`Remove ${file.name}`}
                  title={`Remove ${file.name}`}
                  disabled={isSending}
                  onClick={() => setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))}
                  className="shrink-0 p-1 text-gray-400 hover:text-white disabled:opacity-50"
                >
                  <Trash2 aria-hidden="true" className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => void confirm()}
            disabled={isSending}
            className="mt-3 rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50"
          >
            {isSending ? 'Sending attachments...' : 'Confirm and send attachments'}
          </button>
        </div>
      )}

      {error && <p role="alert" className="text-sm text-red-300">{error}</p>}
    </section>
  );
}