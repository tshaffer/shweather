import React from 'react';
import { Box, Button, Typography } from '@mui/material';

interface State {
  error: Error | null;
}

/**
 * Catches errors thrown while rendering, so one bad piece of forecast data
 * shows a message and a way out instead of a blank white page.
 */
export default class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Shweather render error:', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;

    return (
      <Box sx={{ p: 4, maxWidth: 560 }}>
        <Typography variant="h6" gutterBottom>
          Something went wrong showing the forecast.
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {this.state.error.message}
        </Typography>
        <Button variant="contained" onClick={() => window.location.reload()}>
          Reload
        </Button>
      </Box>
    );
  }
}
