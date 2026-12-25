import React from 'react';
import ReactDOM from 'react-dom/client';
import '../index.css';
import KktcApp from './KktcApp';
import { installViteChunkRecovery } from '../utils/chunkRecovery';

installViteChunkRecovery();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <KktcApp />
  </React.StrictMode>
);
