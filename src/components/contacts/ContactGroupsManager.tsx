'Use client';

import React, { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { RootState } from '@/store';
import {
  createGroup,
  renameGroup,
  removeGroup,
} from '@/store/slices/contactGroupsSlice';
import { Folder, Plus, Edit2, Trash2, Check, X } from 'lucide-react';

export function ContactGroupsManager() {
  const dispatch = useDispatch();
  const groups = useSelector((state: RootState) => state.contactGroups?.groups || []);

  const [newGroupName, setNewGroupName] = useState('');
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    dispatch(createGroup({ name: newGroupName.trim() }));
    setNewGroupName('');
  };

  const startEditing = (id: string, name: string) => {
    setEditingGroupId(id);
    setEditingName(name);
  };

  const saveEdit = (id: string) => {
    if (editingName.trim()) {
      dispatch(renameGroup({ id, name: editingName.trim() }));
    }
    setEditingGroupId(null);
    setEditingName('');
  };

  const handleDelete = (id: string) => {
    dispatch(removeGroup(id));
  };

  return (
    <div className="bg-white dark:bg-gray-900 rounded-lg shadow p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-base font-semibold text-gray-900 dark:text-white flex items-center gap-2">
          <Folder className="w-5 h-5 text-indigo-600" />
          Contact Groups
        </h3>
      </div>

      <form onSubmit={handleCreate} className="flex gap-2">
        <input
          type="text"
          placeholder="New group name..."
          value={newGroupName}
          onChange={(e) => setNewGroupName(e.target.value)}
          className="flex-1 px-3 py-1.5 text-sm border rounded-md dark:bg-gray-800 dark:border-gray-700 dark:text-white"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1 px-3 py-1.5 bg-indigo-600 text-white text-sm font-medium rounded-md hover:bg-indigo-700"
        >
          <Plus className="w-4 h-4" />
          Add
        </button>
      </form>

      <div className="space-y-2">
        {groups.length === 0 ? (
          <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-2">
            No groups created yet.
          </p>
        ) : (
          groups.map((group) => (
            <div
              key={group.id}
              className="flex items-center justify-between p-2 rounded-md hover:bg-gray-50 dark:hover:bg-gray-800 border dark:border-gray-800"
            >
              {editingGroupId === group.id ? (
                <div className="flex items-center gap-2 flex-1 mr-2">
                  <input
                    type="text"
                    value={editingName}
                    onChange={(e) => setEditingName(e.target.value)}
                    className="flex-1 px-2 py-1 text-sm border rounded-md dark:bg-gray-800 dark:border-gray-700 dark:text-white"
                  />
                  <button
                    onClick={() => saveEdit(group.id)}
                    className="p-1 text-green-600 hover:text-green-700"
                    aria-label="Save"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setEditingGroupId(null)}
                    className="p-1 text-gray-500 hover:text-gray-700"
                    aria-label="Cancel"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <span className="text-sm font-medium text-gray-800 dark:text-gray-200">
                  {group.name}
                </span>
              )}

              {editingGroupId !== group.id && (
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => startEditing(group.id, group.name)}
                    className="p-1.5 text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                    aria-label="Rename group"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(group.id)}
                    className="p-1.5 text-red-500 hover:text-red-700"
                    aria-label="Remove group"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
