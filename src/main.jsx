import React from 'react';
import ReactDOM from 'react-dom/client';
import NexusOS from './NexusOS';
import UpdatePrompt from './components/UpdatePrompt';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <NexusOS />
    <UpdatePrompt />
  </React.StrictMode>
);
