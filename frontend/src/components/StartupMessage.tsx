import { Box, Button, Typography } from '@mui/material';

/**
 * Full-page message for failures that stop the app from starting (config or
 * Google Maps didn't load), so the user sees what happened instead of a blank page.
 */
export default function StartupMessage({ title, detail }: { title: string; detail?: string }) {
  return (
    <Box sx={{ p: 4, maxWidth: 560 }}>
      <Typography variant="h6" gutterBottom>
        {title}
      </Typography>
      {detail && (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {detail}
        </Typography>
      )}
      <Button variant="contained" onClick={() => window.location.reload()}>
        Reload
      </Button>
    </Box>
  );
}
