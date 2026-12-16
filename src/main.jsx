import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './css/style.css';

/* Titik masuk aplikasi React Rispicy. */
createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
