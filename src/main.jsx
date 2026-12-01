import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { SiteContentProvider } from './content/SiteContentContext';
import { fetchSavedContent } from './content/cmsApi';
import './index.css';

// Load content saved in /admin before the first paint, so visitors never see
// the built-in text/images flash and then change. If the server is slow or
// unreachable, the site renders with its built-in content after a short wait.
fetchSavedContent().then(({ content, features }) => {
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <SiteContentProvider initialSaved={content} initialFeatures={features}>
        <App />
      </SiteContentProvider>
    </React.StrictMode>
  );
});
