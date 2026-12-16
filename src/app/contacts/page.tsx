'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAppDispatch, useAppSelector } from '@/store';
import { getContacts, createContact, updateContact, deleteContact } from '@/store/slices/contactsSlice';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Card } from '@/components/ui/Card';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { ChatLayout } from '@/components/layout/ChatLayout';
import { 
  Users, 
  Plus, 
  Search, 
  Edit, 
  Trash2, 
  Copy, 
  QrCode,
  ArrowLeft,
  Sparkles
} from 'lucide-react';
import { formatAddress } from '@/utils/format';
import { Contact, CreateContactRequest } from '@/types';
import { BIDI_LTR_INPUT_PROPS, LtrText } from '@/components/ui/LtrText';
import toast from 'react-hot-toast';
import { useT } from "@/lib/i18n/useT";
import { buildLoginUrl, getCurrentPath } from '@/utils/authRedirect';

export default function ContactsPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { isAuthenticated } = useAppSelector((state) => state.auth);
  const { list: contacts, isLoading } = useAppSelector((state) => state.contacts);
  
  const [searchTerm, setSearchTerm] = useState('');
  // Translated workflow strings (#292)
  const { t } = useT();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  // Edit modal
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [formData, setFormData] = useState<CreateContactRequest>({
    name: '',
    address: '',
    tokenType: 'XLM',
  });
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteConfirmContact, setDeleteConfirmContact] = useState<Contact | null>(null);

  useEffect(() => {
    if (!isAuthenticated) {
      router.replace(buildLoginUrl(getCurrentPath()));
      return;
    }

    const controller = new AbortController();
    dispatch(getContacts(undefined, { signal: controller.signal }));

    return () => {
      controller.abort();
    };
  }, [dispatch, isAuthenticated, router]);

  const filteredContacts = contacts.filter(contact =>
    contact.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    contact.address.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const favoriteCount = contacts.filter((c) => c.isFavorite).length;

  // ─── Create / Edit ───────────────────────────────────────────────────────────

  // ── Create ──────────────────────────────────────────────────────────────
  const handleCreateContact = async (e: React.FormEvent) => {
    e.preventDefault();entDefault();
    dispatch(clearCreateError());
    const addrErr = validateContactAddress(formData.address);
    if (addrErr) { setAddressError(addrErr); return; }
    setAddressError(null);
    try {
      await dispatch(createContact(formData)).unwrap();
      toast.success('Contact created successfully!');
      setIsCreateModalOpen(false);
      setFormData({ name: '', address: '', tokenType: 'XLM' });
    } catch (error: any) {
      const errorMessage = error instanceof Error ? error.message : String(error || 'Failed to create contact');
      toast.error(errorMessage);
      setFormData(blankForm());
    } catch (error: unknown) {
      // mutationError.create is already set in the slice; toast for visibility
      const msg =
        typeof error === 'string'
          ? error
          : error instanceof Error
            ? error.message
            : 'Failed to create contact';
      toast.error(msg);
    }
  };

  const handleUpdateContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingContact) return;
    dispatch(clearUpdateError(editingContact.id));
    try {
      await dispatch(updateContact({ id: editingContact.id, data: formData })).unwrap();
      setFormData(createEmptyContactForm());
      setPendingContactAction(null);
    } catch (error: unknown) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setPendingContactAction('create');
      }
      toast.error(error instanceof Error ? error.message : String(error || 'Failed to create contact'));
    }
  };

  const handleCreateContact = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isOnline) {
      setPendingContactAction('create');
      return;
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error ?? 'Failed to create contact');
      if (typeof msg === 'string' && msg.includes('already uses this address')) {
        setAddressError(msg);
      } else {
        toast.error(msg);
      }
    }
    await submitCreateContact();
  };

  // ── Update ────────────────────────────────────────────────────────────────
  const persistContactUpdate = async () => {
    if (!editingContact) return;
    try {
      await dispatch(
        updateContact({ id: editingContact.id, data: formData }),
      ).unwrap();
    const addrErr = validateContactAddress(formData.address);
    if (addrErr) { setAddressError(addrErr); return; }
    setAddressError(null);
    try {
      await dispatch(updateContact({
        id: editingContact.id,
        data: formData,
      })).unwrap();
      toast.success('Contact updated successfully!');
      setIsEditModalOpen(false);
      setEditingContact(null);
      setFormData({ name: '', address: '', tokenType: 'XLM' });
    } catch (error: any) {
      const errorMessage = error instanceof Error ? error.message : String(error || 'Failed to update contact');
      toast.error(errorMessage);
      setFormData(createEmptyContactForm());
    } 
  };

  const handleDeleteContact = async (contact: Contact) => {
    if (window.confirm(`Are you sure you want to delete ${contact.name}?`)) {
      try {
        await dispatch(deleteContact(contact.id)).unwrap();
        toast.success('Contact deleted successfully!');
      } catch (error: unknown) {
        const errorMessage =
          error instanceof Error
            ? error.message
            : String(error || 'Failed to delete contact');
        toast.error(errorMessage);
      }
    if (!window.confirm(`Are you sure you want to delete ${contact.name}?`)) return;

    try {
      await dispatch(deleteContact(contact.id)).unwrap();
      toast.success('Contact deleted successfully!');
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : String(error ?? 'Failed to delete contact');
      toast.error(msg);
    }
  };

  // ── Open edit modal ──────────────────────────────────────────────────────
  const openEditModal = (contact: Contact) => {
    setPendingContactAction(null);
    setEditingContact(contact);
    setFormData({
      name: contact.name,
      address: contact.address,
      tokenType: contact.tokenType,
    });
    setAddressError(null);
    setFormData({ name: contact.name, address: contact.address, tokenType: contact.tokenType, note: contact.note ?? '' });
    setIsEditModalOpen(true);
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard`);
  };

  /** Readable summary of the current search results for the live region. */
  const resultCountMessage = searchTerm
    ? filteredContacts.length === 0
      ? 'No contacts found.'
      : `${filteredContacts.length} contact${filteredContacts.length !== 1 ? 's' : ''} found.`
    : '';
  // ─── Loading gate ─────────────────────────────────────────────────────────────

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600 mx-auto" />
          <p className="mt-4 text-gray-300">Loading...</p>
        </div>
      </div>
    );
  }

  const tokenTypeOptions: CreateContactRequest['tokenType'][] = ['XLM', 'USDC', 'USDT', 'BTC', 'ETH', 'AQUA'];
  const emptyTitle = showFavoritesOnly
    ? 'No favorites yet'
    : searchTerm
    ? 'No contacts found'
    : 'No contacts yet';

  const emptyDescription = showFavoritesOnly
    ? 'Star a contact to add it here.'
    : searchTerm
    ? 'Try another name or address.'
    : 'Save a contact to make future transfers easier.';

  return (
    <ChatLayout>
      <OfflineIndicator
        canRetry={isOnline && pendingContactAction !== null}
        onRetry={retryPendingContactAction}
      />
      <div className="h-full overflow-auto bg-black text-white">
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold">{t("contacts.yourContacts")}</h1>
              <p className="text-gray-300">
                {contacts.length} contact{contacts.length !== 1 ? 's' : ''} total
              </p>
            </div>
            <div className="flex gap-3">
      <div className="h-full flex flex-col bg-black text-white overflow-hidden relative">
        {/* Simple Background */}
        <div className="absolute inset-0">
          {/* Grid Pattern */}
          <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.02)_1px,transparent_1px)] bg-[size:50px_50px]" />
        </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 relative z-10">
        {/* Search and Stats */}
        <div className="mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-white">
                {t("contacts.yourContacts")}
              </h2>
              <p className="text-gray-300">
                {contacts.length} contact{contacts.length !== 1 ? 's' : ''} total
              </p>
            </div>
            <div className="relative">
              <Search className="absolute start-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder={t("contacts.searchPlaceholder")}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="ps-10 w-full sm:w-64"
              />
            </div>

            {/*
              Polite live region — announces result count to screen readers
              when the search term changes, without interrupting existing
              announcements.
            */}
            <p
              id={resultCountId}
              className="sr-only"
              aria-live="polite"
              aria-atomic="true"
            >
              {resultCountMessage}
            </p>
          </div>
        </div>

        {/* Contacts Grid */}
        {isLoading ? (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600 mx-auto"></div>
            <p className="mt-4 text-gray-300">Loading contacts...</p>
          </div>
        ) : filteredContacts.length === 0 ? (
          <EmptyState
            icon={<Users aria-hidden="true" className="h-8 w-8" />}
            title={searchTerm ? 'No contacts found' : 'No contacts yet'}
            description={searchTerm ? 'Try another name or address.' : 'Save a contact to make future transfers easier.'}
            action={!searchTerm ? {
              label: 'Add your first contact',
              onClick: () => setIsCreateModalOpen(true),
              icon: <Plus aria-hidden="true" className="h-4 w-4" />,
            } : undefined}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredContacts.map((contact) => (
              <Card key={contact.id} className="min-w-0">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h3 className="text-lg font-semibold text-white">
                      {contact.name}
                    </h3>
                    <p className="text-sm text-gray-300">
                      <LtrText>{contact.tokenType}</LtrText>
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openEditModal(contact)}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label="Delete contact"
                      onClick={() => handleDeleteContact(contact)}
                      className="text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
                
                <div className="space-y-3">
                  <div>
                    <p className="text-sm font-medium text-gray-300 mb-1">
                      {t("contacts.address")}
                    </p>
                    <div className="flex items-center gap-2">
                      <code
                        dir="ltr"
                        title={contact.address}
                        aria-label={`Full address: ${contact.address}`}
                        className="bidi-ltr-isolate min-w-0 flex-1 break-all text-sm bg-gray-100 dark:bg-gray-700 px-2 py-1 rounded text-start"
                      >
                        <LtrText>{formatAddress(contact.address)}</LtrText>
                      </code>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Copy full address for ${contact.name}`}
                        onClick={() => copyToClipboard(contact.address, 'Address')}
                      >
                        <Copy className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between pt-3 border-t border-gray-200 dark:border-gray-700">
                    <span className="text-xs text-gray-500 dark:text-gray-400">
                      Added {new Date(contact.createdAt).toLocaleDateString()}
                    </span>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        // TODO: Implement QR code generation
                        toast('QR code generation coming soon!');
                      }}
                    >
                      <QrCode className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Create Contact Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title={t("contacts.addNew")}
      >
        <form onSubmit={handleCreateContact} className="space-y-4">
          <Input
            label={t("contacts.name")}
            placeholder={t("contacts.namePlaceholder")}
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
          />
          
          <Input
            label={t("contacts.address")}
            placeholder={t("contacts.addressPlaceholder")}
            value={formData.address}
            onChange={(e) => setFormData({ ...formData, address: e.target.value })}
            {...BIDI_LTR_INPUT_PROPS}
            className="font-mono"
            required
          />
          
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t("contacts.tokenType")}
            </label>
            <select
              value={formData.tokenType}
              onChange={(e) => setFormData({ ...formData, tokenType: e.target.value as any })}
              className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-800 dark:border-gray-600 dark:text-white"
            >
              <option value="STRK">STRK</option>
              <option value="ETH">ETH</option>
              <option value="DAI">DAI</option>
            </select>
          </div>
          
          <div className="flex flex-wrap justify-end gap-3 pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsCreateModalOpen(false)}
            >
              {t("contacts.cancel")}
            </Button>
            <Button type="submit">
              {t("contacts.add")}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Edit Contact Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => setIsEditModalOpen(false)}
        title={t("contacts.edit")}
      >
        <form onSubmit={handleUpdateContact} className="space-y-4">
          <Input
            label={t("contacts.name")}
            placeholder={t("contacts.namePlaceholder")}
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            required
          />
          
          <Input
            label={t("contacts.address")}
            placeholder={t("contacts.addressPlaceholder")}
            value={formData.address}
            onChange={(e) => setFormData({ ...formData, address: e.target.value })}
            {...BIDI_LTR_INPUT_PROPS}
            className="font-mono"
            required
          />
          
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t("contacts.tokenType")}
            </label>
            <select
              value={formData.tokenType}
              onChange={(e) => setFormData({ ...formData, tokenType: e.target.value as any })}
              className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-800 dark:border-gray-600 dark:text-white"
            >
              <option value="STRK">STRK</option>
              <option value="ETH">ETH</option>
              <option value="DAI">DAI</option>
            </select>
          </div>
          
          <div className="flex flex-wrap justify-end gap-3 pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsEditModalOpen(false)}
            >
              {t("contacts.cancel")}
            </Button>
            <Button type="submit">
              {t("contacts.update")}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Contact Confirmation Modal */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setDeleteConfirmContact(null);
        }}
        title="Delete Contact"
        confirmLabel="Delete"
        cancelLabel="Cancel"
        onConfirm={handleConfirmDeleteContact}
        danger
      >
        <p className="text-sm text-gray-600 dark:text-gray-300">
          This will permanently remove <strong>{deleteConfirmContact?.name}</strong> from your contacts. This action cannot be undone.
        </p>
      </Modal>
      </div>
    </ChatLayout>
  );
}
