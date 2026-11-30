// GoogleMapsProvider.tsx
import * as React from 'react';
import { Alert } from '@mui/material';
import { useJsApiLoader, type Libraries } from '@react-google-maps/api';
import StartupMessage from './StartupMessage';

const libraries: Libraries = ['places'];

export default function GoogleMapsProvider({ children }: { children: React.ReactNode }) {
  const googleMapsApiKey =
    (window as any).__ENV__?.GOOGLE_MAPS_API_KEY ?? '';
  const { isLoaded, loadError } = useJsApiLoader({
    id: 'google-maps-script',
    googleMapsApiKey,
    libraries,
  });

  // Google calls window.gm_authFailure when it rejects the key (bad key, or a
  // website restriction that doesn't allow this site). The script still loads,
  // but location search stops working.
  const [authFailed, setAuthFailed] = React.useState(false);
  React.useEffect(() => {
    (window as any).gm_authFailure = () => setAuthFailed(true);
    return () => { delete (window as any).gm_authFailure; };
  }, []);

  if (loadError) {
    return (
      <StartupMessage
        title="Couldn't load Google Maps."
        detail="Location search needs it. Check your connection and reload."
      />
    );
  }
  if (!isLoaded) return <div>Loading maps…</div>;

  return (
    <>
      {authFailed && (
        <Alert severity="warning" sx={{ borderRadius: 0 }}>
          Google rejected this site's Maps key, so location search won't work. Saved locations still do.
        </Alert>
      )}
      {children}
    </>
  );
}
