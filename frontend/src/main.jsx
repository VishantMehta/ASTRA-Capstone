import React from 'react';
import ReactDOM from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';
import { store } from './store';
import App from './App';
import './index.css';

const initialMode = localStorage.getItem('astra_child_mode') === 'true' ? 'child' : 'caregiver';
const initialTheme = localStorage.getItem('astra_theme') === 'dark' ? 'dark' : 'light';
document.documentElement.setAttribute('data-mode', initialMode);
document.documentElement.setAttribute('data-theme', initialTheme);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Provider store={store}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </Provider>
  </React.StrictMode>
);
