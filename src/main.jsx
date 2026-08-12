import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import 'bootstrap/dist/css/bootstrap.min.css'
import '@fortawesome/fontawesome-free/css/all.min.css'
import './index.css'

// Prevent context menu
document.addEventListener('contextmenu', (e) => e.preventDefault());

// Prevent text selection
document.addEventListener('selectstart', (e) => e.preventDefault());

// Prevent drag and drop
document.addEventListener('dragstart', (e) => e.preventDefault());

// Prevent back navigation
window.addEventListener('popstate', () => {
  window.history.pushState(null, '', window.location.pathname);
});

window.history.pushState(null, '', window.location.pathname);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)