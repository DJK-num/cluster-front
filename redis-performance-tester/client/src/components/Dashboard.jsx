import React, { useState, useEffect } from 'react';
import { Activity, Server, Database, Cpu, HardDrive, Zap } from 'lucide-react';
import axios from 'axios';

function Dashboard({ socket }) {
  const [clusterInfo, setClusterInfo] = useState(null);
  const [nodeStats, setNodeStats] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchClusterInfo();
    fetchNodeStats();
    
    // Start monitoring
    socket.emit('monitor:start');
    
    socket.on('monitor:update', (data) => {
      if (data.stats) {
        setNodeStats(data.stats);
      }
    });
    
    return () => {
      socket.emit('monitor:stop');
      socket.off('monitor:update');
    };
  }, [socket]);

  const fetchClusterInfo = async () => {
    try {
      const response = await axios.get('/api/cluster/info');
      setClusterInfo(response.data);
    } catch (error) {
      console.error('Error fetching cluster info:', error);
    }
  };

  const fetchNodeStats = async () => {
    try {
      const response = await axios.get('/api/cluster/stats');
      setNodeStats(response.data);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching node stats:', error);
      setLoading(false);
    }
  };

  const calculateTotalMetrics = () => {
    if (!nodeStats.length) return { memory: 0, connections: 0, commands: 0, ops: 0 };
    
    return nodeStats.reduce((acc, node) => {
      if (!node.error) {
        acc.connections += node.stats?.totalConnections || 0;
        acc.commands += node.stats?.totalCommands || 0;
        acc.ops += node.stats?.instantaneousOps || 0;
      }
      return acc;
    }, { memory: 0, connections: 0, commands: 0, ops: 0 });
  };

  const totals = calculateTotalMetrics();

  if (loading) {
    return (
      <div className="card">
        <div style={{ textAlign: 'center', padding: '50px' }}>
          <div className="loading-spinner"></div>
          <p style={{ marginTop: '20px', color: '#666' }}>Loading cluster information...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard">
      <div className="card">
        <h2>
          <Activity size={24} />
          Cluster Overview
        </h2>
        <div className="metrics-grid">
          <div className="metric-item">
            <h4>Total Nodes</h4>
            <p>{nodeStats.length}</p>
          </div>
          <div className="metric-item">
            <h4>Active Nodes</h4>
            <p>{nodeStats.filter(n => !n.error).length}</p>
          </div>
          <div className="metric-item">
            <h4>Total Connections</h4>
            <p>{totals.connections}</p>
          </div>
          <div className="metric-item">
            <h4>Total Commands</h4>
            <p>{totals.commands.toLocaleString()}</p>
          </div>
          <div className="metric-item">
            <h4>Ops/sec</h4>
            <p>{totals.ops}</p>
          </div>
        </div>
      </div>

      {nodeStats.map((node, index) => (
        <div key={index} className="card">
          <h2>
            <Server size={24} />
            Node: {node.address}
            {node.error && <span style={{ color: '#f44336', fontSize: '0.9rem' }}> (Error)</span>}
          </h2>
          
          {!node.error ? (
            <>
              <div className="metrics-grid">
                <div className="metric-item">
                  <h4><Database size={16} /> Role</h4>
                  <p>{node.replication?.role || 'Unknown'}</p>
                </div>
                <div className="metric-item">
                  <h4><HardDrive size={16} /> Memory</h4>
                  <p>{node.memory?.used || 'N/A'}</p>
                </div>
                <div className="metric-item">
                  <h4><Cpu size={16} /> CPU User</h4>
                  <p>{node.cpu?.usedCpuUser || 0}s</p>
                </div>
                <div className="metric-item">
                  <h4><Zap size={16} /> Ops/sec</h4>
                  <p>{node.stats?.instantaneousOps || 0}</p>
                </div>
              </div>
              
              <div style={{ marginTop: '15px' }}>
                <div className="result-item">
                  <span className="result-label">Total Connections:</span>
                  <span className="result-value">{node.stats?.totalConnections || 0}</span>
                </div>
                <div className="result-item">
                  <span className="result-label">Total Commands:</span>
                  <span className="result-value">{(node.stats?.totalCommands || 0).toLocaleString()}</span>
                </div>
                <div className="result-item">
                  <span className="result-label">Keyspace Hits:</span>
                  <span className="result-value">{(node.stats?.keyspaceHits || 0).toLocaleString()}</span>
                </div>
                <div className="result-item">
                  <span className="result-label">Keyspace Misses:</span>
                  <span className="result-value">{(node.stats?.keyspaceMisses || 0).toLocaleString()}</span>
                </div>
                <div className="result-item">
                  <span className="result-label">Peak Memory:</span>
                  <span className="result-value">{node.memory?.peak || 'N/A'}</span>
                </div>
              </div>
            </>
          ) : (
            <div className="alert alert-error">
              Node is currently unavailable: {node.error}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export default Dashboard;
