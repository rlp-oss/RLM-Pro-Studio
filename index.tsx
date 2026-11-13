
/**
 * Entry point for the RLM Pro Studio React application.
 * 
 * This file is responsible for bootstrapping the React application by
 * finding the root DOM element and rendering the main App component
 * inside a React.StrictMode wrapper for additional development checks.
 */
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { ErrorBoundary } from './src/components/ErrorBoundary';

// Safeguard against browser performance profiling errors, extension errors, and React re-entrancy warnings
if (typeof window !== 'undefined') {
  // Safe wrapper around window.performance.measure to prevent DataCloneError / out of memory exceptions
  if (window.performance && typeof window.performance.measure === 'function') {
    const origMeasure = window.performance.measure.bind(window.performance);
    window.performance.measure = function (...args: any[]) {
      try {
        return origMeasure(...args);
      } catch (e) {
        return undefined as any;
      }
    };
  }

  if (window.performance && typeof window.performance.mark === 'function') {
    const origMark = window.performance.mark.bind(window.performance);
    window.performance.mark = function (...args: any[]) {
      try {
        return origMark(...args);
      } catch (e) {
        return undefined as any;
      }
    };
  }

  const isBenignError = (msg: string = ''): boolean => {
    const lower = msg.toLowerCase();
    return (
      lower.includes('metamask') ||
      lower.includes('ethereum') ||
      lower.includes('wallet') ||
      lower.includes('web3') ||
      lower.includes('chrome-extension://') ||
      lower.includes('moz-extension://') ||
      lower.includes('solana') ||
      lower.includes('phantom') ||
      lower.includes('coinbase') ||
      lower.includes('error restoring session') ||
      lower.includes('failed to connect to metamask') ||
      lower.includes('websocket') ||
      lower.includes('websocket closed') ||
      lower.includes('[vite]') ||
      lower.includes('datacloneerror') ||
      lower.includes("failed to execute 'measure'") ||
      lower.includes('should not already be working')
    );
  };

  window.addEventListener('unhandledrejection', (event) => {
    const reasonStr = event.reason?.message || event.reason?.toString() || '';
    if (isBenignError(reasonStr)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);

  window.addEventListener('error', (event) => {
    const errorStr = event.message || event.error?.message || '';
    const filename = event.filename || '';
    if (isBenignError(errorStr) || isBenignError(filename)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  }, true);
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>
);
