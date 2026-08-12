import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import SetupScreen from './components//SetupScreen/SetupScreen';
import DisplayScreen from './components/DisplayScreen/DisplayScreen';
import './App.css';

function App() {
  const [isConfigured, setIsConfigured] = useState(false);

  useEffect(() => {
    const checkConfiguration = () => {
      const storeId = localStorage.getItem('selectedStoreId');
      const deviceId = localStorage.getItem('selectedDeviceId');
      const assignmentId = localStorage.getItem('selectedAssignmentId');
      setIsConfigured(!!(storeId && deviceId && assignmentId));
    };
    
    checkConfiguration();
    window.addEventListener('storage', checkConfiguration);
    
    return () => window.removeEventListener('storage', checkConfiguration);
  }, []);

  return (
    <Router>
      <div className="App">
        <Routes>
          <Route 
            path="/" 
            element={
              isConfigured ? 
              <Navigate to="/display" replace /> : 
              <Navigate to="/setup" replace />
            } 
          />
          <Route path="/setup" element={<SetupScreen />} />
          <Route path="/display" element={<DisplayScreen />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;