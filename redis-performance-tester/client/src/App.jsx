import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from 'react-router-dom';
import io from 'socket.io-client';
import Dashboard from './components/Dashboard';
import ClusterTopology from './components/ClusterTopology';
import PerformanceTest from './components/PerformanceTest';
import TestResults from './components/TestResults';
import './App.css';

const socket = io('http://localhost:5000');

function Navigation() {
  const location = useLocation();
  
  return (
    <div className="tabs">
      <Link to="/" className={`tab ${location.pathname === '/' ? 'active' : ''}`}>
        Dashboard
      </Link>
      <Link to="/topology" className={`tab ${location.pathname === '/topology' ? 'active' : ''}`}>
        Cluster Topology
      </Link>
      <Link to="/performance" className={`tab ${location.pathname === '/performance' ? 'active' : ''}`}>
        Performance Test
      </Link>
      <Link to="/results" className={`tab ${location.pathname === '/results' ? 'active' : ''}`}>
        Test Results
      </Link>
    </div>
  );
}

function App() {
  const [clusterStatus, setClusterStatus] = useState({ connected: false });
  const [testResults, setTestResults] = useState([]);
  const [activeTests, setActiveTests] = useState(new Map());

  useEffect(() => {
    // Socket event listeners
    socket.on('cluster:status', (status) => {
      setClusterStatus(status);
    });

    socket.on('test:started', (data) => {
      console.log('Test started:', data);
    });

    socket.on('test:progress', (data) => {
      setActiveTests(prev => {
        const newMap = new Map(prev);
        newMap.set(data.testId, data);
        return newMap;
      });
    });

    socket.on('test:completed', (data) => {
      console.log('Test completed:', data);
      setTestResults(prev => [...prev, data]);
      setActiveTests(prev => {
        const newMap = new Map(prev);
        newMap.delete(data.testId);
        return newMap;
      });
    });

    socket.on('test:failed', (data) => {
      console.error('Test failed:', data);
      setActiveTests(prev => {
        const newMap = new Map(prev);
        newMap.delete(data.testId);
        return newMap;
      });
    });

    return () => {
      socket.off('cluster:status');
      socket.off('test:started');
      socket.off('test:progress');
      socket.off('test:completed');
      socket.off('test:failed');
    };
  }, []);

  return (
    <Router>
      <div className="app">
        <div className="container">
          <header className="header">
            <h1>
              Redis Cluster Performance Tester
              <span className={`status-indicator ${clusterStatus.connected ? 'connected' : 'disconnected'}`}></span>
            </h1>
            <p>Monitor, test, and analyze your Redis cluster performance in real-time</p>
          </header>
          
          <Navigation />
          
          <Routes>
            <Route path="/" element={<Dashboard socket={socket} />} />
            <Route path="/topology" element={<ClusterTopology socket={socket} />} />
            <Route path="/performance" element={
              <PerformanceTest 
                socket={socket} 
                activeTests={activeTests}
              />
            } />
            <Route path="/results" element={
              <TestResults 
                results={testResults}
                activeTests={activeTests}
              />
            } />
          </Routes>
        </div>
      </div>
    </Router>
  );
}

export default App;