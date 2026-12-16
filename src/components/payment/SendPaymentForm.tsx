'use client';

import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { sendPaymentSchema, validateSendPayment, sanitizePaymentInput, getPaymentFailureMessage } from '@/utils/validation';
import { SendPaymentRequest, ContactSelection } from '@/types';
import { TOKEN_TYPES } from '@/constants';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import ContactPicker from './ContactPicker';
import {
  Send,
  User,
  X,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import { cn } from '@/utils/cn';
import toast from 'react-hot-toast';
import { useT } from "@/lib/i18n/useT";
import { LiveAnnouncer, SILENT_TOAST, type Announcement } from '@/components/ui/LiveAnnouncer';

interface SendPaymentFormProps {
  onSubmit: (data: SendPaymentRequest) => Promise<void>;
  contacts: any[];
  senderAddress?: string;
  initialContactId?: string;
  isOnline?: boolean;
  isLoading?: boolean;
  defaultTokenType?: 'XLM' | 'USDC' | 'USDT' | 'BTC' | 'ETH' | 'AQUA';
}

const SUPPORTED_ASSETS = Object.values(TOKEN_TYPES);

const normalizeAddress = (address?: string) => address?.trim().toLowerCase() ?? '';

export const SendPaymentForm: React.FC<SendPaymentFormProps> = ({
  onSubmit,
  contacts,
  isLoading = false,
  defaultTokenType = 'XLM',
}) => {
  const [selectedContact, setSelectedContact] = useState<ContactSelection | null>(null);
  const [isContactPickerOpen, setIsContactPickerOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSelfTransfer, setIsSelfTransfer] = useState(false);
  const [selfTransferAcknowledged, setSelfTransferAcknowledged] = useState(false);
  const recipientFieldId = 'recipient-address';
  const selfTransferWarningId = 'self-transfer-warning';
  // Translated workflow strings (#292)
  const { t, tv } = useT();
  // Screen-reader status for submission (#307)
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
    reset,
    clearErrors,
    trigger,
  } = useForm<SendPaymentRequest>({
    resolver: zodResolver(sendPaymentSchema),
    shouldFocusError: true,
    defaultValues: {
      tokenType: defaultTokenType,
      memoType: 'none',
    },
  });

  // Preselect contact when initialContactId is provided and contacts are loaded
  useEffect(() => {
    if (!initialContactId || contacts.length === 0 || selectedContact) return;
    const match = contacts.find((c) => c.id === initialContactId);
    if (match) {
      const selection: ContactSelection = {
        id: match.id,
        name: match.name,
        address: match.address,
        tokenType: match.tokenType,
        avatar: match.avatar,
        isFavorite: match.isFavorite,
        lastUsed: match.lastUsed,
      };
      setSelectedContact(selection);
      setValue('recipientAddress', selection.address);
      setValue('tokenType', selection.tokenType);
    }
  }, [initialContactId, contacts, selectedContact, setValue]);

  const watchedToken = watch('tokenType');
  const watchedMemoType = watch('memoType');
  const memoTypeRegistration = register('memoType');

  const handleMemoTypeChange = async (event: React.ChangeEvent<HTMLSelectElement>) => {
    await memoTypeRegistration.onChange(event);
    clearErrors(['memo', 'memoType']);
    if (event.target.value === 'none') {
      setValue('memo', '', { shouldValidate: false });
    } else {
      await trigger(['memo', 'memoType']);
    }
  };

  // Check self-transfer on every address field change
  const handleRecipientChange = (value: string) => {
    if (senderAddress && value.trim().length > 0) {
      const isSelf =
        normalizeAddress(value) === normalizeAddress(senderAddress);
      setIsSelfTransfer(isSelf);
      if (!isSelf) setSelfTransferAcknowledged(false);
    } else {
      setIsSelfTransfer(false);
      setSelfTransferAcknowledged(false);
    }
  };

  const handleContactSelect = (contact: ContactSelection) => {
    setSelectedContact(contact);
    setValue('recipientAddress', contact.address);
    setValue('tokenType', contact.tokenType);
    handleRecipientChange(contact.address);

    // Prefill memo preset only when the contact carries one.
    // The user remains free to edit or clear these values before submitting.
    if (contact.defaultMemo && contact.defaultMemoType && contact.defaultMemoType !== 'none') {
      setValue('memo', contact.defaultMemo);
      setValue('memoType', contact.defaultMemoType);
    } else {
      setValue('memo', '');
      setValue('memoType', 'none');
    }

    toast.success(`Selected ${contact.name}`);
  };

  const handleClearContact = () => {
    setSelectedContact(null);
    setValue('recipientAddress', '');
    setIsSelfTransfer(false);
    setSelfTransferAcknowledged(false);
  };

  const handleFormSubmit = async (data: SendPaymentRequest) => {
    // Guard: warn user about self-transfer but allow them to proceed after
    // acknowledging.  This is a UX safeguard only — the backend is the
    // authoritative check.
    if (isSelfTransfer && !selfTransferAcknowledged) {
      toast.error(tv('Please read and acknowledge the self-transfer warning before sending.'));
      return;
    }

    try {
      setIsSubmitting(true);
      setAnnouncement({ text: 'Sending payment…', tone: 'polite' });
      
      // Sanitize input
      const sanitizedData = sanitizePaymentInput(data);
      
      // Add contact reference if selected
      if (selectedContact) {
        sanitizedData.recipientContactId = selectedContact.id;
      }
      
      // Validate again (defensive programming)
      const validation = validateSendPayment(sanitizedData, language);
      if (!validation.isValid) {
        validation.errors.forEach((error) => toast.error(tv(error), SILENT_TOAST));
        setAnnouncement({ text: `Payment not sent: ${tv(validation.errors[0]) ?? 'invalid details'}`, tone: 'assertive' });
        return;
      }
      
      await onSubmit(sanitizedData);
      
      setAnnouncement({ text: 'Payment sent.', tone: 'polite' });
      // Reset form on success
      reset();
      setSelectedContact(null);
      setIsSelfTransfer(false);
      setSelfTransferAcknowledged(false);
    } catch (error: unknown) {
      console.error('Payment submission error:', error);
      const rawMessage = getPaymentFailureMessage(error, language);
      const message = tv(rawMessage);
      toast.error(message, SILENT_TOAST);
      setAnnouncement({ text: `Payment failed: ${message}`, tone: 'assertive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <LiveAnnouncer announcement={announcement} />
      {/* Contact Selection */}
      <Card className="p-4">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-white">Recipient</h3>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsContactPickerOpen(true)}
            className="text-blue-400 hover:text-blue-300"
          >
            <User className="h-4 w-4 mr-1" aria-hidden="true" />
            {t("payment.selectContact")}
          </Button>
        </div>

        {selectedContact ? (
          <div className="flex items-center justify-between p-3 bg-blue-500/10 border border-blue-500/30 rounded-lg">
            <div className="flex items-center space-x-3">
              <div
                aria-hidden="true"
                className="w-8 h-8 rounded-full bg-blue-500 flex items-center justify-center text-white font-semibold text-sm"
              >
                {selectedContact.name.slice(0, 2).toUpperCase()}
              </div>
              <div>
                <p className="font-medium text-white">{selectedContact.name}</p>
                <p className="text-xs text-gray-400">{selectedContact.tokenType}</p>
                {selectedContact.defaultMemo && selectedContact.defaultMemoType && selectedContact.defaultMemoType !== 'none' && (
                  <p className="text-xs text-blue-300 mt-0.5">
                    Memo preset applied — you can edit it below
                  </p>
                )}
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClearContact}
              className="text-gray-400 hover:text-white"
              aria-label={`Remove ${selectedContact.name} as recipient`}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        ) : (
          <div className="text-center py-4 text-gray-500 text-sm">
            {t("payment.selectContactHint")}
          </div>
        )}
      </Card>

      {/* Payment Form */}
      <Card className="p-6">
        <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6" noValidate>
          {/* Recipient Address */}
          <div>
            <label htmlFor="recipient-address" className="block text-sm font-medium text-gray-300 mb-2">
              {t("payment.recipientAddress")}
            </label>
            <Input
              id="recipient-address"
              {...register('recipientAddress', {
                onChange: (event) => handleRecipientChange(event.target.value),
              })}
              placeholder="GABCD1234567890ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890"
              className={cn(
                'w-full min-w-0 font-mono text-sm',
                selectedContact && 'bg-blue-500/5 border-blue-500/30'
              )}
              disabled={!!selectedContact}
              aria-invalid={Boolean(errors.recipientAddress)}
              aria-describedby={errors.recipientAddress ? `${recipientFieldId}-error` : undefined}
            />
            {errors.recipientAddress && (
              <p
                id="recipient-address-error"
                role="alert"
                className="mt-1 text-xs text-red-400"
              >
                {tv(errors.recipientAddress.message)}
              </p>
            )}

            {/* Self-transfer warning — advisory, not a hard block */}
            {isSelfTransfer && (
              <div
                id={selfTransferWarningId}
                role="alert"
                className="mt-2 p-3 rounded-lg bg-yellow-500/10 border border-yellow-500/40 space-y-2"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle
                    className="h-4 w-4 text-yellow-400 mt-0.5 shrink-0"
                    aria-hidden="true"
                  />
                  <p className="text-xs text-yellow-300">
                    <strong>Sending to yourself?</strong> The recipient address
                    matches your own wallet. Double-check before continuing — most
                    self-transfers are accidental.
                  </p>
                </div>
                <label className="flex items-center gap-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={selfTransferAcknowledged}
                    onChange={(e) => setSelfTransferAcknowledged(e.target.checked)}
                    className="rounded border-yellow-500 accent-yellow-400"
                  />
                  <span className="text-xs text-yellow-300">
                    {t("payment.ownAddressConfirm")}
                  </span>
                </label>
              </div>
            )}
          </div>

          {/* Amount */}
          <div>
            <label htmlFor="send-amount" className="block text-sm font-medium text-gray-300 mb-2">
              {t("payment.amount")}
            </label>
            <div className="form-row-wrap">
              <Input
                id="send-amount"
                {...register('amount')}
                placeholder="0.00"
                type="number"
                step="0.0000001"
                className="flex-1"
              />
              <select
                id="token-type-select"
                {...register('tokenType')}
                className="px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                aria-label={t("payment.tokenType")}
              >
                {SUPPORTED_ASSETS.map((token) => (
                  <option key={token} value={token}>
                    {token}
                  </option>
                ))}
              </select>
            </div>
            {errors.amount && (
              <p role="alert" className="mt-1 text-xs text-red-400">
                {tv(errors.amount.message)}
              </p>
            )}
            {errors.tokenType && (
              <p role="alert" className="mt-1 text-xs text-red-400">
                {tv(errors.tokenType.message)}
              </p>
            )}
          </div>

          {/* Memo */}
          <div>
            <label htmlFor="memo-type-select" className="block text-sm font-medium text-gray-300 mb-2">
              {t("payment.memoOptional")}
            </label>
            <div className="space-y-2">
              <select
                id="memo-type-select"
                {...memoTypeRegistration}
                onChange={handleMemoTypeChange}
                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                aria-label={t("payment.memoType")}
                aria-invalid={Boolean(errors.memoType)}
                aria-describedby={errors.memoType ? 'memo-type-error' : undefined}
              >
                <option value="none">No Memo</option>
                <option value="text">Text Memo</option>
                <option value="id">ID Memo</option>
                <option value="hash">Hash Memo</option>
              </select>

              {watchedMemoType !== 'none' && (
                <Input
                  id="memo-value-input"
                  aria-label={t("payment.memoValue")}
                  {...register('memo')}
                  aria-invalid={Boolean(errors.memo)}
                  aria-describedby={errors.memo ? 'memo-value-error' : undefined}
                  placeholder={
                    watchedMemoType === 'text'
                      ? 'Enter memo text (max 28 characters)'
                      : watchedMemoType === 'id'
                      ? 'Enter numeric ID'
                      : 'Enter 64-character hex hash'
                  }
                  className={cn(
                    'font-mono text-sm',
                    watchedMemoType === 'hash' && 'uppercase'
                  )}
                  maxLength={watchedMemoType === 'hash' ? 64 : 28}
                />
              )}
            </div>
            {errors.memo && (
              <p id="memo-value-error" role="alert" className="mt-1 text-xs text-red-400">
                {tv(errors.memo.message)}
              </p>
            )}
            {errors.memoType && (
              <p id="memo-type-error" role="alert" className="mt-1 text-xs text-red-400">
                {tv(errors.memoType.message)}
              </p>
            )}
          </div>

          {/* Submit Button */}
          <Button
            type="submit"
            disabled={isSubmitting || isLoading}
            className="w-full"
            size="lg"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" aria-hidden="true" />
                {t("payment.sending")}
              </>
            ) : (
              <>
                <Send className="h-4 w-4 mr-2" aria-hidden="true" />
                {t("payment.sendPayment")}
                <Send className="h-4 w-4 mr-2" />
                {t("payment.sendPayment")}
              </>
            )}
          </Button>
        </form>
      </Card>

      {/* Contact Picker Modal */}
      <ContactPicker
        contacts={contacts}
        onSelect={handleContactSelect}
        onClose={() => setIsContactPickerOpen(false)}
        isOpen={isContactPickerOpen}
        tokenType={watchedToken}
      />
    </div>
  );
};

export default SendPaymentForm;
