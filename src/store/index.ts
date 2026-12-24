import { configureStore } from '@reduxjs/toolkit';
import callDataReducer from './slices/callDataSlice';

export const store = configureStore({
  reducer: {
    callData: callDataReducer,
  },
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;