import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface ContactGroup {
  id: string;
  name: string;
}

interface ContactGroupsState {
  groups: ContactGroup[];
  contactGroupAssignments: Record<string, string[]>; // contactId -> groupIds[]
}

const initialState: ContactGroupsState = {
  groups: [
    { id: 'group-1', name: 'Family' },
    { id: 'group-2', name: 'Work' },
  ],
  contactGroupAssignments: {},
};

export const contactGroupsSlice = createSlice({
  name: 'contactGroups',
  initialState,
  reducers: {
    createGroup: (state, action: PayloadAction<{ name: string; id?: string }>) => {
      const id = action.payload.id || `group-${Date.now()}`;
      if (!state.groups.some((g) => g.name.toLowerCase() === action.payload.name.toLowerCase())) {
        state.groups.push({ id, name: action.payload.name });
      }
    },
    renameGroup: (state, action: PayloadAction<{ id: string; name: string }>) => {
      const group = state.groups.find((g) => g.id === action.payload.id);
      if (group) {
        group.name = action.payload.name;
      }
    },
    removeGroup: (state, action: PayloadAction<string>) => {
      const groupId = action.payload;
      state.groups = state.groups.filter((g) => g.id !== groupId);
      Object.keys(state.contactGroupAssignments).forEach((contactId) => {
        state.contactGroupAssignments[contactId] = (
          state.contactGroupAssignments[contactId] || []
        ).filter((id) => id !== groupId);
      });
    },
    assignContactToGroup: (
      state,
      action: PayloadAction<{ contactId: string; groupId: string }>
    ) => {
      const { contactId, groupId } = action.payload;
      if (!state.contactGroupAssignments[contactId]) {
        state.contactGroupAssignments[contactId] = [];
      }
      if (!state.contactGroupAssignments[contactId].includes(groupId)) {
        state.contactGroupAssignments[contactId].push(groupId);
      }
    },
    removeContactFromGroup: (
      state,
      action: PayloadAction<{ contactId: string; groupId: string }>
    ) => {
      const { contactId, groupId } = action.payload;
      if (state.contactGroupAssignments[contactId]) {
        state.contactGroupAssignments[contactId] = state.contactGroupAssignments[
          contactId
        ].filter((id) => id !== groupId);
      }
    },
  },
});

export const {
  createGroup,
  renameGroup,
  removeGroup,
  assignContactToGroup,
  removeContactFromGroup,
} = contactGroupsSlice.actions;

export default contactGroupsSlice.reducer;
