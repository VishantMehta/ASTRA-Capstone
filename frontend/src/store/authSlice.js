import { createSlice } from '@reduxjs/toolkit';

const savedUser = (() => {
  try {
    return JSON.parse(localStorage.getItem('astra_user'));
  } catch {
    return null;
  }
})();

const savedToken = localStorage.getItem('astra_token') || null;

const authSlice = createSlice({
  name: 'auth',
  initialState: {
    user: savedUser,
    token: savedToken,
  },
  reducers: {
    setCredentials: (state, action) => {
      const { user, token } = action.payload;
      state.user = user;
      state.token = token;
      localStorage.setItem('astra_user', JSON.stringify(user));
      localStorage.setItem('astra_token', token);
    },
    logout: (state) => {
      state.user = null;
      state.token = null;
      localStorage.removeItem('astra_user');
      localStorage.removeItem('astra_token');
    },
  },
});

export const { setCredentials, logout } = authSlice.actions;
export default authSlice.reducer;
