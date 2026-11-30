// index.tsx
import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { BrowserRouter } from 'react-router-dom';

import ShweatherPage from './components/ShweatherPage';
import GoogleMapsProvider from './components/GoogleMapsProvider';
import ErrorBoundary from './components/ErrorBoundary';
import StartupMessage from './components/StartupMessage';
import { initializeDiagnostics, loadEnvConfig } from './utilities';
import { store } from './redux/store';

window.React = React;

initializeDiagnostics();

const root = createRoot(document.getElementById('content')!);

loadEnvConfig().then(() => {
  root.render(
    <StrictMode>
      <ErrorBoundary>
        <Provider store={store}>
          <BrowserRouter>
            <GoogleMapsProvider>
              <ShweatherPage />
            </GoogleMapsProvider>
          </BrowserRouter>
        </Provider>
      </ErrorBoundary>
    </StrictMode>
  );
}).catch((error: unknown) => {
  // Without the config there's no Maps key, so show why instead of a blank page.
  console.error('Failed to load /env-config.json:', error);
  root.render(
    <StartupMessage
      title="Shweather couldn't start."
      detail={`Its settings didn't load from the server (${error instanceof Error ? error.message : String(error)}). Check your connection and reload.`}
    />
  );
});
