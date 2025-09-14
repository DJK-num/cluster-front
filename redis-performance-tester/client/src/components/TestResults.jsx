import React, { useState, useEffect } from 'react';
import { FileText, TrendingUp, Clock, GitBranch, Download } from 'lucide-react';
import axios from 'axios';
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

function TestResults({ results, activeTests }) {
  const [allTests, setAllTests] = useState([]);
  const [selectedTest, setSelectedTest] = useState(null);

  useEffect(() => {
    fetchAllTests();
  }, [results]);

  const fetchAllTests = async () => {
    try {
      const response = await axios.get('/api/tests');
      setAllTests(response.data);
    } catch (error) {
      console.error('Error fetching tests:', error);
    }
  };

  const exportResults = (test) => {
    const dataStr = JSON.stringify(test, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    
    const exportFileDefaultName = `redis-test-${test.type}-${test.id}.json`;
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  };

  const getTestIcon = (type) => {
    switch (type) {
      case 'throughput':
        return <TrendingUp size={20} />;
      case 'latency':
        return <Clock size={20} />;
      case 'failover':
        return <GitBranch size={20} />;
      default:
        return <FileText size={20} />;
    }
  };

  const formatDuration = (ms) => {
    if (ms < 1000) return `${ms}ms`;
    if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
    return `${(ms / 60000).toFixed(1)}min`;
  };

  const renderTestDetails = (test) => {
    switch (test.type) {
      case 'throughput':
        return (
          <>
            <div className="metrics-grid">
              <div className="metric-item">
                <h4>Total Operations</h4>
                <p>{test.metrics?.totalOperations?.toLocaleString() || 0}</p>
              </div>
              <div className="metric-item">
                <h4>Successful Ops</h4>
                <p>{test.metrics?.successfulOperations?.toLocaleString() || 0}</p>
              </div>
              <div className="metric-item">
                <h4>Failed Ops</h4>
                <p>{test.metrics?.failedOperations || 0}</p>
              </div>
              <div className="metric-item">
                <h4>Avg Ops/sec</h4>
                <p>{test.metrics?.averageOps?.toFixed(2) || 0}</p>
              </div>
            </div>
            
            {test.metrics?.operationsPerSecond?.length > 0 && (
              <div className="chart-container">
                <h4>Operations Per Second Over Time</h4>
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={test.metrics.operationsPerSecond}>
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
          </>
        );
        
      case 'latency':
        return (
          <>
            <div className="metrics-grid">
              <div className="metric-item">
                <h4>Min Latency</h4>
                <p>{test.metrics?.min?.toFixed(2) || 0} ms</p>
              </div>
              <div className="metric-item">
                <h4>Max Latency</h4>
                <p>{test.metrics?.max?.toFixed(2) || 0} ms</p>
              </div>
              <div className="metric-item">
                <h4>Avg Latency</h4>
                <p>{test.metrics?.avg?.toFixed(2) || 0} ms</p>
              </div>
              <div className="metric-item">
                <h4>P50</h4>
                <p>{test.metrics?.p50?.toFixed(2) || 0} ms</p>
              </div>
              <div className="metric-item">
                <h4>P95</h4>
                <p>{test.metrics?.p95?.toFixed(2) || 0} ms</p>
              </div>
              <div className="metric-item">
                <h4>P99</h4>
                <p>{test.metrics?.p99?.toFixed(2) || 0} ms</p>
              </div>
            </div>
            
            {test.metrics?.latencies?.length > 0 && (
              <div className="chart-container">
                <h4>Latency Distribution</h4>
                <ResponsiveContainer width="100%" height={250}>
                  <LineChart data={test.metrics.latencies.slice(-100)}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="timestamp" display="none" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="value" stroke="#764ba2" name="Latency (ms)" dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
          </>
        );
        
      case 'failover':
        return (
          <>
            <div className="metrics-grid">
              <div className="metric-item">
                <h4>Failover Time</h4>
                <p>{formatDuration(test.metrics?.failoverTime || 0)}</p>
              </div>
              <div className="metric-item">
                <h4>Unavailability</h4>
                <p>{formatDuration(test.metrics?.unavailabilityPeriod || 0)}</p>
              </div>
              <div className="metric-item">
                <h4>Ops Before</h4>
                <p>{test.metrics?.operationsBeforeFailover || 0}</p>
              </div>
              <div className="metric-item">
                <h4>Ops During</h4>
                <p>{test.metrics?.operationsDuringFailover || 0}</p>
              </div>
              <div className="metric-item">
                <h4>Ops After</h4>
                <p>{test.metrics?.operationsAfterFailover || 0}</p>
              </div>
              <div className="metric-item">
                <h4>Failed Ops</h4>
                <p>{test.metrics?.failedOperations || 0}</p>
              </div>
            </div>
            
            {test.metrics?.timeline?.length > 0 && (
              <div className="chart-container">
                <h4>Failover Timeline</h4>
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={test.metrics.timeline}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="timestamp" display="none" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="latency" fill="#667eea" name="Operation Latency (ms)" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </>
        );
        
      default:
        return null;
    }
  };

  return (
    <div>
      <div className="card">
        <h2>
          <FileText size={24} />
          Test Results History
        </h2>
        
        {allTests.length === 0 && activeTests.size === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px', color: '#666' }}>
            No test results available. Run some tests to see results here.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
            {/* Active Tests */}
            {Array.from(activeTests.values()).map(test => (
              <div 
                key={test.testId}
                className="result-item"
                style={{ 
                  padding: '15px',
                  background: 'rgba(102, 126, 234, 0.05)',
                  borderRadius: '8px',
                  cursor: 'pointer'
                }}
                onClick={() => setSelectedTest(test)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {getTestIcon(test.type)}
                  <span className="result-label">
                    {test.type?.toUpperCase()} Test (Running)
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <div className="loading-spinner"></div>
                  <span className="result-value">
                    Progress: {(test.metrics?.progress || 0).toFixed(1)}%
                  </span>
                </div>
              </div>
            ))}
            
            {/* Completed Tests */}
            {allTests.filter(test => test.status === 'completed').map(test => (
              <div 
                key={test.id}
                className="result-item"
                style={{ 
                  padding: '15px',
                  background: test.status === 'failed' ? 'rgba(244, 67, 54, 0.05)' : 'rgba(76, 175, 80, 0.05)',
                  borderRadius: '8px',
                  cursor: 'pointer'
                }}
                onClick={() => setSelectedTest(test)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {getTestIcon(test.type)}
                  <span className="result-label">
                    {test.type?.toUpperCase()} Test
                  </span>
                  <span style={{ fontSize: '0.85rem', color: '#666' }}>
                    {new Date(test.startTime).toLocaleString()}
                  </span>
                </div>
                <span className="result-value">
                  Status: {test.status} | Duration: {formatDuration(test.endTime - test.startTime)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
      
      {selectedTest && (
        <div className="card">
          <h2>
            {getTestIcon(selectedTest.type)}
            {selectedTest.type?.toUpperCase()} Test Details
            {selectedTest.status === 'running' && (
              <span style={{ marginLeft: '10px', fontSize: '0.9rem', color: '#667eea' }}>
                (Running)
              </span>
            )}
          </h2>
          
          <div className="test-results">
            <div className="result-item">
              <span className="result-label">Test ID:</span>
              <span className="result-value">{selectedTest.id || selectedTest.testId}</span>
            </div>
            <div className="result-item">
              <span className="result-label">Status:</span>
              <span className="result-value">{selectedTest.status}</span>
            </div>
            {selectedTest.startTime && (
              <div className="result-item">
                <span className="result-label">Start Time:</span>
                <span className="result-value">{new Date(selectedTest.startTime).toLocaleString()}</span>
              </div>
            )}
            {selectedTest.endTime && (
              <div className="result-item">
                <span className="result-label">Duration:</span>
                <span className="result-value">{formatDuration(selectedTest.endTime - selectedTest.startTime)}</span>
              </div>
            )}
          </div>
          
          {renderTestDetails(selectedTest)}
          
          {selectedTest.status === 'completed' && (
            <div className="button-group" style={{ marginTop: '20px' }}>
              <button 
                className="btn btn-secondary"
                onClick={() => exportResults(selectedTest)}
              >
                <Download size={20} />
                Export Results
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default TestResults;
