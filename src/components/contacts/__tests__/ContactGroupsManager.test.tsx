import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { describe, it, expect } from 'vitest';
import contactGroupsReducer from '@/store/slices/contactGroupsSlice';
import { ContactGroupsManager } from '../ContactGroupsManager';

function renderWithStore(ui: React.ReactElement) {
  const store = configureStore({
    reducer: {
      contactGroups: contactGroupsReducer,
    },
  });
  return { ...render(<Provider store={store}>{ui}</Provider>), store };
}

describe('ContactGroupsManager', () => {
  it('renders existing default groups', () => {
    renderWithStore(<ContactGroupsManager />);
    expect(screen.getByText('Family')).toBeInTheDocument();
    expect(screen.getByText('Work')).toBeInTheDocument();
  });

  it('allows creating a new group', () => {
    renderWithStore(<ContactGroupsManager />);
    const input = screen.getByPlaceholderText('New group name...');
    const addButton = screen.getByRole('button', { name: /add/i });

    fireEvent.change(input, { target: { value: 'Friends' } });
    fireEvent.click(addButton);

    expect(screen.getByText('Friends')).toBeInTheDocument();
  });

  it('allows removing a group', () => {
    renderWithStore(<ContactGroupsManager />);
    expect(screen.getByText('Family')).toBeInTheDocument();
    const removeButtons = screen.getAllByRole('button', { name: /remove group/i });
    fireEvent.click(removeButtons[0]);

    expect(screen.queryByText('Family')).not.toBeInTheDocument();
  });
});
