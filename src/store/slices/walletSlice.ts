import { createSlice, PayloadAction } from '@reduxjs/toolkit';

export interface WalletState {
  address: string | null;
  isReadOnly: boolean;
  isConnected: boolean;
}

const initialState: WalletState = {
  address: null,
  isReadOnly: false,
  isConnected: false,
};

export const walletSlice = createSlice({
  name: 'wallet',
  initialState,
  reducers: {
    connectWallet: (
      state,
      action: PayloadAction<{ address: string; isReadOnly?: boolean }>
    ) => {
      state.address = action.payload.address;
      state.isReadOnly = !!action.payload.isReadOnly;
      state.isConnected = true;
    },
    disconnectWallet: (state) => {
      state.address = null;
      state.isReadOnly = false;
      state.isConnected = false;
    },
    setReadOnlyMode: (state, action: PayloadAction<boolean>) => {
      state.isReadOnly = action.payload;
    },
  },
});

export const { connectWallet, disconnectWallet, setReadOnlyMode } = walletSlice.actions;
export default walletSlice.reducer;
