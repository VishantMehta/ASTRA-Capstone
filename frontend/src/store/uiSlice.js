import { createSlice } from '@reduxjs/toolkit';

const savedChildMode = localStorage.getItem('astra_child_mode') === 'true';
const savedTheme = localStorage.getItem('astra_theme') === 'dark' ? 'dark' : 'light';

const syncDocumentAttributes = (childMode, theme) => {
  document.documentElement.setAttribute('data-mode', childMode ? 'child' : 'caregiver');
  document.documentElement.setAttribute('data-theme', theme);
};

const uiSlice = createSlice({
  name: 'ui',
  initialState: {
    childMode: savedChildMode,
    theme: savedTheme,
  },
  reducers: {
    setChildMode: (state, action) => {
      state.childMode = Boolean(action.payload);
      localStorage.setItem('astra_child_mode', String(state.childMode));
      syncDocumentAttributes(state.childMode, state.theme);
    },
    toggleChildMode: (state) => {
      state.childMode = !state.childMode;
      localStorage.setItem('astra_child_mode', String(state.childMode));
      syncDocumentAttributes(state.childMode, state.theme);
    },
    toggleTheme: (state) => {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      localStorage.setItem('astra_theme', state.theme);
      syncDocumentAttributes(state.childMode, state.theme);
    },
  },
});

export const { setChildMode, toggleChildMode, toggleTheme } = uiSlice.actions;
export default uiSlice.reducer;
