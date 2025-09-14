import React, { useState } from 'react';
import { Play, StopCircle, Zap, Clock, GitBranch } from 'lucide-react';
import axios from 'axios';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

function PerformanceTest({ socket, activeTests }) {
  const [testConfig, setTestConfig] = useState({
    throughput: {
      duration: 60000,
      concurrentClients: 10,
      pipelineSize: 10,
      dataSize: 100,
      operation: 'mixed'
    },
    latency: {
      duration: 60000,
      interval: 100,
      dataSize: 100,
      operation: 'mixed'
    },
    failover: {
      targetNode: '',
      monitorDuration: 30000,
      checkInterval: 1000
    }
  });

  const [runningTests, setRunningTests] = useState({
    throughput: null,
    latency: null,
    failover: null
  });

  const startThroughputTest = async () => {
    try {
      const response = await axios.post('/api/test/throughput', testConfig.throughput);
      setRunningTests(prev => ({ ...prev, throughput: response.data.testId }));
    } catch (error) {
      alert('Error starting throughput test: ' + error.message);
    }
  };

  const startLatencyTest = async () => {
    try {
      const response = await axios.post('/api/test/latency', testConfig.latency);
      setRunningTests(prev => ({ ...prev, latency: response.data.testId }));
    } catch (error) {
      alert('Error starting latency test: ' + error.message);
    }
  };

  const startFailoverTest = async () => {
    if (!testConfig.failover.targetNode) {
      alert('Please enter a target node address (e.g., 127.0.0.1:7000)');
      return;
    }
    
    try {
      const response = await axios.post('/api/test/failover', testConfig.failover);
      setRunningTests(prev => ({ ...prev, failover: response.data.testId }));
    } catch (error) {
      alert('Error starting failover test: ' + error.message);
    }
  };

  const stopTest = async (testId, testType) => {
    try {
      await axios.post(`/api/test/${testId}/stop`);
      setRunningTests(prev => ({ ...prev, [testType]: null }));
    } catch (error) {
      alert('Error stopping test: ' + error.message);
    }
  };

  const updateConfig = (testType, field, value) => {
    setTestConfig(prev => ({
      ...prev,
      [testType]: {
        ...prev[testType],
        [field]: value
      }
    }));
  };

  // Get active test data for charts
  const throughputData = runningTests.throughput && activeTests.get(runningTests.throughput);
  const latencyData = runningTests.latency && activeTests.get(runningTests.latency);

  return (
    <div>
      {/* Throughput Test */}
      <div className="card">
        <h2>
          <Zap size={24} />
          Throughput Test
        </h2>
        
        <div className="test-controls">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
            <div className="form-group">
              <label>Duration (ms)</label>
              <input
                type="number"
                value={testConfig.throughput.duration}
                onChange={(e) => updateConfig('throughput', 'duration', parseInt(e.target.value))}
                disabled={!!runningTests.throughput}
              />
            </div>
            
            <div className="form-group">
              <label>Concurrent Clients</label>
              <input
                type="number"
                value={testConfig.throughput.concurrentClients}
                onChange={(e) => updateConfig('throughput', 'concurrentClients', parseInt(e.target.value))}
                disabled={!!runningTests.throughput}
              />
            </div>
            
            <div className="form-group">
              <label>Pipeline Size</label>
              <input
                type="number"
                value={testConfig.throughput.pipelineSize}
                onChange={(e) => updateConfig('throughput', 'pipelineSize', parseInt(e.target.value))}
                disabled={!!runningTests.throughput}
              />
            </div>
            
            <div className="form-group">
              <label>Data Size (bytes)</label>
              <input
                type="number"
                value={testConfig.throughput.dataSize}
                onChange={(e) => updateConfig('throughput', 'dataSize', parseInt(e.target.value))}
                disabled={!!runningTests.throughput}
              />
            </div>
            
            <div className="form-group">
              <label>Operation Type</label>
              <select
                value={testConfig.throughput.operation}
                onChange={(e) => updateConfig('throughput', 'operation', e.target.value)}
                disabled={!!runningTests.throughput}
              >
                <option value="mixed">Mixed (Read/Write)</option>
                <option value="write">Write Only</option>
                <option value="read">Read Only</option>
              </select>
            </div>
          </div>
          
          <div className="button-group">
            {!runningTests.throughput ? (
              <button className="btn btn-primary" onClick={startThroughputTest}>
                <Play size={20} />
                Start Test
              </button>
            ) : (
              <button className="btn btn-danger" onClick={() => stopTest(runningTests.throughput, 'throughput')}>
                <StopCircle size={20} />
                Stop Test
              </button>
            )}
          </div>
        </div>
        
        {throughputData && (
          <div className="test-results">
            <h3>Live Results</h3>
            <div className="metrics-grid">
              <div className="metric-item">
                <h4>Current Ops/sec</h4>
                <p>{throughputData.metrics?.currentOps || 0}</p>
              </div>
              <div className="metric-item">
                <h4>Total Operations</h4>
                <p>{throughputData.metrics?.totalOperations || 0}</p>
              </div>
              <div className="metric-item">
                <h4>Success Rate</h4>
                <p>
                  {throughputData.metrics?.totalOperations > 0
                    ? ((throughputData.metrics.successfulOperations / throughputData.metrics.totalOperations) * 100).toFixed(2)
                    : 0}%
                </p>
              </div>
              <div className="metric-item">
                <h4>Progress</h4>
                <p>{(throughputData.metrics?.progress || 0).toFixed(1)}%</p>
              </div>
            </div>
            
            <div className="progress-bar">
              <div 
                className="progress-bar-fill" 
                style={{ width: `${throughputData.metrics?.progress || 0}%` }}
              />
            </div>
            
            {throughputData.metrics?.operationsPerSecond?.length > 0 && (
              <div className="chart-container">
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={throughputData.metrics.operationsPerSecond.slice(-30)}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="timestamp" display="none" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="value" stroke="#667eea" name="Ops/sec" />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Latency Test */}
      <div className="card">
        <h2>
          <Clock size={24} />
          Latency Test
        </h2>
        
        <div className="test-controls">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
            <div className="form-group">
              <label>Duration (ms)</label>
              <input
                type="number"
                value={testConfig.latency.duration}
                onChange={(e) => updateConfig('latency', 'duration', parseInt(e.target.value))}
                disabled={!!runningTests.latency}
              />
            </div>
            
            <div className="form-group">
              <label>Interval (ms)</label>
              <input
                type="number"
                value={testConfig.latency.interval}
                onChange={(e) => updateConfig('latency', 'interval', parseInt(e.target.value))}
                disabled={!!runningTests.latency}
              />
            </div>
            
            <div className="form-group">
              <label>Data Size (bytes)</label>
              <input
                type="number"
                value={testConfig.latency.dataSize}
                onChange={(e) => updateConfig('latency', 'dataSize', parseInt(e.target.value))}
                disabled={!!runningTests.latency}
              />
            </div>
            
            <div className="form-group">
              <label>Operation Type</label>
              <select
                value={testConfig.latency.operation}
                onChange={(e) => updateConfig('latency', 'operation', e.target.value)}
                disabled={!!runningTests.latency}
              >
                <option value="mixed">Mixed (Read/Write)</option>
                <option value="write">Write Only</option>
                <option value="read">Read Only</option>
              </select>
            </div>
          </div>
          
          <div className="button-group">
            {!runningTests.latency ? (
              <button className="btn btn-primary" onClick={startLatencyTest}>
                <Play size={20} />
                Start Test
              </button>
            ) : (
              <button className="btn btn-danger" onClick={() => stopTest(runningTests.latency, 'latency')}>
                <StopCircle size={20} />
                Stop Test
              </button>
            )}
          </div>
        </div>
        
        {latencyData && (
          <div className="test-results">
            <h3>Live Results</h3>
            <div className="metrics-grid">
              <div className="metric-item">
                <h4>Current (ms)</h4>
                <p>{(latencyData.metrics?.currentLatency || 0).toFixed(2)}</p>
              </div>
              <div className="metric-item">
                <h4>Min (ms)</h4>
                <p>{(latencyData.metrics?.min || 0).toFixed(2)}</p>
              </div>
              <div className="metric-item">
                <h4>Max (ms)</h4>
                <p>{(latencyData.metrics?.max || 0).toFixed(2)}</p>
              </div>
              <div className="metric-item">
                <h4>Samples</h4>
                <p>{latencyData.metrics?.count || 0}</p>
              </div>
            </div>
            
            <div className="progress-bar">
              <div 
                className="progress-bar-fill" 
                style={{ width: `${latencyData.metrics?.progress || 0}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Failover Test */}
      <div className="card">
        <h2>
          <GitBranch size={24} />
          Failover Test
        </h2>
        
        <div className="test-controls">
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '15px' }}>
            <div className="form-group">
              <label>Target Node Address</label>
              <input
                type="text"
                placeholder="e.g., 127.0.0.1:7000"
                value={testConfig.failover.targetNode}
                onChange={(e) => updateConfig('failover', 'targetNode', e.target.value)}
                disabled={!!runningTests.failover}
              />
            </div>
            
            <div className="form-group">
              <label>Monitor Duration (ms)</label>
              <input
                type="number"
                value={testConfig.failover.monitorDuration}
                onChange={(e) => updateConfig('failover', 'monitorDuration', parseInt(e.target.value))}
                disabled={!!runningTests.failover}
              />
            </div>
            
            <div className="form-group">
              <label>Check Interval (ms)</label>
              <input
                type="number"
                value={testConfig.failover.checkInterval}
                onChange={(e) => updateConfig('failover', 'checkInterval', parseInt(e.target.value))}
                disabled={!!runningTests.failover}
              />
            </div>
          </div>
          
          <div className="button-group">
            {!runningTests.failover ? (
              <button className="btn btn-primary" onClick={startFailoverTest}>
                <Play size={20} />
                Start Test
              </button>
            ) : (
              <button className="btn btn-danger" onClick={() => stopTest(runningTests.failover, 'failover')}>
                <StopCircle size={20} />
                Stop Test
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default PerformanceTest;
