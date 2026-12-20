'use client';

import React, { useState, useEffect, useRef } from 'react';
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
  Download,
  Upload,
} from 'lucide-react';
import { formatAddress } from '@/utils/format';
import { Contact, CreateContactRequest, SUPPORTED_ASSETS } from '@/types';
import { BIDI_LTR_INPUT_PROPS, LtrText } from '@/components/ui/LtrText';
import toast from 'react-hot-toast';
import { useT } from "@/lib/i18n/useT";
import { buildLoginUrl, getCurrentPath } from '@/utils/authRedirect';
import { matchesContactAlias } from '@/utils/contactPreferences';
import { parseImportFile, SUPPORTED_IMPORT_VERSION, type ContactsImportPreview } from '@/utils/contactsImport';
import { buildSelectedContactExport } from '@/utils/selectedContactExport';
import { downloadTextFile } from '@/utils/format';
import { ImportPreviewModal } from '@/components/contacts/ImportPreviewModal';

const MAX_CONTACT_IMPORT_SIZE_BYTES = 2 * 1024 * 1024;

export default function ContactsPage() {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { isAuthenticated } = useAppSelector((state) => state.auth);
  const { list: contacts, isLoading } = useAppSelector((state) => state.contacts);
  
  const [searchTerm, setSearchTerm] = useState('');
  const resultCountId = 'contacts-search-results';
  // Translated workflow strings (#292)
  const { t } = useT();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<Contact | null>(null);
  const [selectedContactIds, setSelectedContactIds] = useState<string[]>([]);
  const [importPreview, setImportPreview] = useState<ContactsImportPreview | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const importFileRef = useRef<HTMLInputElement>(null);
  const [formData, setFormData] = useState<CreateContactRequest>({
  const [formData, setFormData] = useState<CreateContactRequest & { labelsInput?: string }>({
    name: '',
    address: '',
    tokenType: 'XLM',
    labels: [],
    labelsInput: '',
  })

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

  const filteredContacts = contacts.filter((contact) => matchesContactAlias(contact, searchTerm));

  const handleCreateContact = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      const contactPayload = {
        ...formData,
        labels: formData.labelsInput ? formData.labelsInput.split(',').map(s => s.trim()).filter(Boolean) : (formData.labels || []),
      };
      await dispatch(createContact(contactPayload)).unwrap();
      toast.success('Contact created successfully!');
      setIsCreateModalOpen(false);
      setFormData({ name: '', address: '', tokenType: 'XLM', labels: [], labelsInput: '' });
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : String(error ?? 'Failed to create contact'));
    }
  };

  const handleUpdateContact = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingContact) return;
    try {
      const contactPayload = {
        ...formData,
        labels: formData.labelsInput ? formData.labelsInput.split(',').map(s => s.trim()).filter(Boolean) : (formData.labels || []),
      };
      await dispatch(updateContact({ id: editingContact.id, data: contactPayload })).unwrap();
      toast.success('Contact updated successfully!');
      setIsEditModalOpen(false);
      setEditingContact(null);
      setFormData({ name: '', address: '', tokenType: 'XLM', labels: [], labelsInput: '' });
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : String(error ?? 'Failed to update contact'));
    }
  };

  const handleTokenTypeChange = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const tokenType = SUPPORTED_ASSETS.find((asset) => asset === event.currentTarget.value);
    if (!tokenType) {
      toast.error('Unsupported token type selected.');
      return;
    }

    setFormData((current) => ({ ...current, tokenType }));
  };

  const handleDeleteContact = async (contact: Contact) => {
    if (!window.confirm(`Are you sure you want to delete ${contact.name}?`)) return;

    try {
      await dispatch(deleteContact(contact.id)).unwrap();
      toast.success('Contact deleted successfully!');
    } catch (error: unknown) {
      toast.error(error instanceof Error ? error.message : String(error ?? 'Failed to delete contact'));
    }
  };

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    input.value = '';

    if (file.size > MAX_CONTACT_IMPORT_SIZE_BYTES) {
      toast.error('Contact import files must be 2 MB or smaller.');
      return;
    }

    try {
      const result = parseImportFile(await file.text(), contacts);
      if (!result.ok) {
        toast.error(result.error.message);
        return;
      }
      setImportPreview(result.preview);
    } catch {
      toast.error('Could not read this contact file.');
    }
  };

  const handleConfirmImport = async () => {
    if (!importPreview || isImporting) return;
    setIsImporting(true);
    let importedCount = 0;
    let failedCount = 0;

    try {
      for (const row of importPreview.rows) {
        if (row.status !== 'valid') continue;
        try {
          await dispatch(createContact(row.data)).unwrap();
          importedCount += 1;
        } catch {
          failedCount += 1;
        }
      }
      await dispatch(getContacts(undefined));
      setImportPreview(null);
      setSelectedContactIds([]);
      if (failedCount > 0) {
        toast.error(`Imported ${importedCount}; ${failedCount} contact${failedCount === 1 ? '' : 's'} could not be added.`);
      } else {
        toast.success(`Imported ${importedCount} contacts.`);
      }
    } finally {
      setIsImporting(false);
    }
  };

  const handleExportSelected = () => {
    if (selectedContactIds.length === 0) return;
    const result = buildSelectedContactExport(contacts, selectedContactIds);
    downloadTextFile(result.filename, result.content, result.mimeType);
    toast.success(`Exported ${selectedContactIds.length} contacts as vCard 4.0.`);
  };

  const toggleContactSelection = (contactId: string) => {
    setSelectedContactIds((current) => current.includes(contactId)
      ? current.filter((id) => id !== contactId)
      : [...current, contactId]);
  };

  const openEditModal = (contact: Contact) => {
    setEditingContact(contact);
    setFormData({
      name: contact.name,
      address: contact.address,
      tokenType: contact.tokenType,
      note: contact.note ?? '',
      labels: contact.labels ?? [],
      labelsInput: (contact.labels ?? []).join(', '),
    });
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    toast.success(`${label} copied to clipboard`);
  };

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

  return (
    <ChatLayout>
      <div className="h-full overflow-auto bg-black text-white">
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold">{t("contacts.yourContacts")}</h1>
              <p className="text-gray-300">
                {contacts.length} contact{contacts.length !== 1 ? 's' : ''} total
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search aria-hidden="true" className="absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <Input
                aria-label="Search contacts by name or address"
                aria-describedby={resultCountId}
                placeholder={t("contacts.searchPlaceholder")}
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                className="ps-10"
              />
            </div>
          </div>
          <p
            id={resultCountId}
            className="sr-only"
            aria-live="polite"
            aria-atomic="true"
          >
            {resultCountMessage}
          </p>

          <div className="mb-6 space-y-3">
            <p className="text-xs text-gray-400">
              Import: ChenPilot Contacts JSON v{SUPPORTED_IMPORT_VERSION} (name, address, tokenType, optional note). Export: vCard 4.0 (.vcf), name and address only.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={importFileRef}
                type="file"
                accept=".json,application/json"
                aria-label="Choose contacts JSON v1 file"
                className="sr-only"
                onChange={(event) => void handleImportFile(event)}
              />
              <Button type="button" variant="secondary" onClick={() => importFileRef.current?.click()}>
                <Upload aria-hidden="true" className="mr-2 h-4 w-4" />
                Import JSON v{SUPPORTED_IMPORT_VERSION}
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={selectedContactIds.length === 0}
                onClick={handleExportSelected}
              >
                <Download aria-hidden="true" className="mr-2 h-4 w-4" />
                Export selected as vCard (.vcf){selectedContactIds.length ? ` · ${selectedContactIds.length}` : ''}
              </Button>
            </div>
          </div>

          {isLoading ? (
            <div className="py-12 text-center">
              <div className="mx-auto h-12 w-12 animate-spin rounded-full border-b-2 border-primary-600" />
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
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filteredContacts.map((contact) => (
                <Card key={contact.id} className="min-w-0">
                  <div className="mb-4 flex items-start justify-between">
                    <div>
                      <h3 className="text-lg font-semibold text-white">{contact.name}</h3>
                      <p className="text-sm text-gray-300">
                        <LtrText>{contact.tokenType}</LtrText>
                      </p>
                      {contact.labels && contact.labels.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1">
                          {contact.labels.map((label, idx) => (
                            <span key={idx} className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-gray-800 text-gray-300 border border-gray-700">
                              {label}
                            </span>
                          ))}
                    </div>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <input
                        type="checkbox"
                        aria-label={`Select ${contact.name} for export`}
                        checked={selectedContactIds.includes(contact.id)}
                        onChange={() => toggleContactSelection(contact.id)}
                        className="mr-1 h-4 w-4 rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Edit contact ${contact.name}`}
                        title={`Edit contact ${contact.name}`}
                        onClick={() => openEditModal(contact)}
                      >
                        <Edit aria-hidden="true" className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Delete contact ${contact.name}`}
                        title={`Delete contact ${contact.name}`}
                        onClick={() => handleDeleteContact(contact)}
                        className="text-red-600 hover:text-red-700"
                      >
                        <Trash2 aria-hidden="true" className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <p className="mb-1 text-sm font-medium text-gray-300">{t("contacts.address")}</p>
                      <div className="flex items-center gap-2">
                        <code
                          dir="ltr"
                          title={contact.address}
                          aria-label={`Full address: ${contact.address}`}
                          className="bidi-ltr-isolate min-w-0 flex-1 break-all rounded bg-gray-100 px-2 py-1 text-start text-sm dark:bg-gray-700"
                        >
                          <LtrText>{formatAddress(contact.address)}</LtrText>
                        </code>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          aria-label={`Copy full address for ${contact.name}`}
                          title={`Copy full address for ${contact.name}`}
                          onClick={() => copyToClipboard(contact.address, 'Address')}
                        >
                          <Copy aria-hidden="true" className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="flex items-center justify-between border-t border-gray-200 pt-3 dark:border-gray-700">
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        Added {new Date(contact.createdAt).toLocaleDateString()}
                      </span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        aria-label={`Show QR code for ${contact.name}`}
                        title={`Show QR code for ${contact.name}`}
                        onClick={() => toast('QR code generation coming soon!')}
                      >
                        <QrCode aria-hidden="true" className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </main>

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
              onChange={handleTokenTypeChange}
              className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-800 dark:border-gray-600 dark:text-white"
            >
              {SUPPORTED_ASSETS.map((asset) => (
                <option key={asset} value={asset}>{asset}</option>
              ))}
            </select>
          </div>
          
          <Input
            label="Labels (comma-separated)"
            placeholder="e.g. family, exchange"
            value={formData.labelsInput || ''}
            onChange={(e) => setFormData({ ...formData, labelsInput: e.target.value })}
          />
          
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
              onChange={handleTokenTypeChange}
              className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500 dark:bg-gray-800 dark:border-gray-600 dark:text-white"
            >
              {SUPPORTED_ASSETS.map((asset) => (
                <option key={asset} value={asset}>{asset}</option>
              ))}
            </select>
          </div>

          <Input
            label="Labels (comma-separated)"
            placeholder="e.g. family, exchange"
            value={formData.labelsInput || ''}
            onChange={(e) => setFormData({ ...formData, labelsInput: e.target.value })}
          />
          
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

      <ImportPreviewModal
        isOpen={Boolean(importPreview)}
        onClose={() => setImportPreview(null)}
        preview={importPreview}
        isImporting={isImporting}
        onConfirm={() => void handleConfirmImport()}
      />

      </div>
    </ChatLayout>
  );
}
