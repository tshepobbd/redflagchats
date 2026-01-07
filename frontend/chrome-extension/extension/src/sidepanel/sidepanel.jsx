import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter as Router } from 'react-router-dom';
import App from '../App';
import '../index.css';

const SidePanel = () => {
  return (
    <Router>
      <App />
    </Router>
  );
};

// Initialize React app
console.log("[SIDEPANEL] Initializing React app...");
const container = document.getElementById('root');
const root = createRoot(container);
root.render(<SidePanel />);

