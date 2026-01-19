import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import VideoCallPage from './components/VideoCallPage';
import HomePage from './components/HomePage';
import VideoRoom from './components/VideoRoom';
import VideoRoom2 from './components/VideoRoom2';

function App() {
  return (
    <Router>
      <div className="min-h-screen bg-gray-50">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/video" element={<VideoCallPage />} />
          <Route path="/video-room" element={<VideoRoom2 />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </Router>
  );
}

export default App;