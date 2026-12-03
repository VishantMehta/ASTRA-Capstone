import { createSlice } from '@reduxjs/toolkit';

const savedChildMode = localStorage.getItem('astra_child_mode') === 'true';

const uiSlice = createSlice({
  name: 'ui',
  initialState: {
    childMode: savedChildMode,
  },
  reducers: {
    setChildMode: (state, action) => {
      state.childMode = Boolean(action.payload);
      localStorage.setItem('astra_child_mode', String(state.childMode));
      document.documentElement.setAttribute(
        'data-mode',
        state.childMode ? 'child' : 'caregiver'
      );
    },
    toggleChildMode: (state) => {
      state.childMode = !state.childMode;
      localStorage.setItem('astra_child_mode', String(state.childMode));
      document.documentElement.setAttribute(
        'data-mode',
        state.childMode ? 'child' : 'caregiver'
      );
    },
  },
});

export const { setChildMode, toggleChildMode } = uiSlice.actions;
export default uiSlice.reducer;
