import React, { useState, useEffect } from 'react';
import { GitBranch, Server, Link2, AlertCircle } from 'lucide-react';
import axios from 'axios';

function ClusterTopology({ socket }) {
  const [topology, setTopology] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedNode, setSelectedNode] = useState(null);

  useEffect(() => {
    fetchTopology();
    
    socket.emit('monitor:start');
    
    socket.on('monitor:update', (data) => {
      if (data.topology) {
        setTopology(data.topology);
      }
    });
    
    return () => {
      socket.emit('monitor:stop');
      socket.off('monitor:update');
    };
  }, [socket]);

  const fetchTopology = async () => {
    try {
      const response = await axios.get('/api/cluster/topology');
      setTopology(response.data);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching topology:', error);
      setLoading(false);
    }
  };

  const simulateFailover = async (nodeAddress) => {
    if (!window.confirm(`Are you sure you want to simulate failover for node ${nodeAddress}?`)) {
      return;
    }
    
    try {
      await axios.post('/api/test/failover', {
        targetNode: nodeAddress,
        monitorDuration: 30000,
        checkInterval: 1000
      });
      alert('Failover test initiated. Check the Test Results tab for details.');
    } catch (error) {
      alert('Error initiating failover: ' + error.message);
    }
  };

  const calculateNodePosition = (index, total, isMaster) => {
    const centerX = 600;
    const centerY = 250;
    const radius = isMaster ? 150 : 250;
    const angle = (2 * Math.PI * index) / total;
    
    return {
      x: centerX + radius * Math.cos(angle),
      y: centerY + radius * Math.sin(angle)
    };
  };

  if (loading) {
    return (
      <div className="card">
        <div style={{ textAlign: 'center', padding: '50px' }}>
          <div className="loading-spinner"></div>
          <p style={{ marginTop: '20px', color: '#666' }}>Loading cluster topology...</p>
        </div>
      </div>
    );
  }

  if (!topology) {
    return (
      <div className="card">
        <div className="alert alert-error">
          <AlertCircle size={20} />
          Unable to load cluster topology
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="card">
        <h2>
          <GitBranch size={24} />
          Cluster Topology
        </h2>
        
        <div className="topology-container">
          {/* Render connections */}
          {topology.connections.map((conn, index) => {
            const fromNode = [...topology.masters, ...topology.slaves].find(n => n.id === conn.from);
            const toNode = [...topology.masters, ...topology.slaves].find(n => n.id === conn.to);
            
            if (fromNode && toNode) {
              const fromIndex = topology.slaves.findIndex(n => n.id === fromNode.id);
              const toIndex = topology.masters.findIndex(n => n.id === toNode.id);
              
              if (fromIndex !== -1 && toIndex !== -1) {
                const fromPos = calculateNodePosition(fromIndex, topology.slaves.length, false);
                const toPos = calculateNodePosition(toIndex, topology.masters.length, true);
                
                const dx = toPos.x - fromPos.x;
                const dy = toPos.y - fromPos.y;
                const length = Math.sqrt(dx * dx + dy * dy);
                const angle = Math.atan2(dy, dx) * (180 / Math.PI);
                
                return (
                  <div
                    key={index}
                    className="connection-line"
                    style={{
                      left: `${fromPos.x + 75}px`,
                      top: `${fromPos.y + 40}px`,
                      width: `${length}px`,
                      transform: `rotate(${angle}deg)`
                    }}
                  />
                );
              }
            }
            return null;
          })}
          
          {/* Render master nodes */}
          {topology.masters.map((node, index) => {
            const pos = calculateNodePosition(index, topology.masters.length, true);
            
            return (
              <div
                key={node.id}
                className={`node master ${node.status !== 'connected' ? 'disconnected' : ''}`}
                style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
                onClick={() => setSelectedNode(node)}
              >
                <div className="node-header">
                  <Server size={20} />
                  <span className="node-type">MASTER</span>
                </div>
                <div className="node-address">{node.address}</div>
                <div className="node-stats">
                  <span>Slots: {node.slots || 'None'}</span>
                  <span>Status: {node.status}</span>
                </div>
              </div>
            );
          })}
          
          {/* Render slave nodes */}
          {topology.slaves.map((node, index) => {
            const pos = calculateNodePosition(index, topology.slaves.length, false);
            
            return (
              <div
                key={node.id}
                className={`node slave ${node.status !== 'connected' ? 'disconnected' : ''}`}
                style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
                onClick={() => setSelectedNode(node)}
              >
                <div className="node-header">
                  <Link2 size={20} />
                  <span className="node-type">SLAVE</span>
                </div>
                <div className="node-address">{node.address}</div>
                <div className="node-stats">
                  <span>Master: {node.masterId?.substring(0, 8)}...</span>
                  <span>Status: {node.status}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      
      {selectedNode && (
        <div className="card">
          <h2>
            <Server size={24} />
            Node Details: {selectedNode.address}
          </h2>
          
          <div className="test-results">
            <div className="result-item">
              <span className="result-label">Node ID:</span>
              <span className="result-value">{selectedNode.id}</span>
            </div>
            <div className="result-item">
              <span className="result-label">Type:</span>
              <span className="result-value">{selectedNode.flags?.includes('master') ? 'Master' : 'Slave'}</span>
            </div>
            <div className="result-item">
              <span className="result-label">Address:</span>
              <span className="result-value">{selectedNode.address}</span>
            </div>
            <div className="result-item">
              <span className="result-label">Status:</span>
              <span className="result-value">{selectedNode.status}</span>
            </div>
            {selectedNode.slots && (
              <div className="result-item">
                <span className="result-label">Slots:</span>
                <span className="result-value">{selectedNode.slots}</span>
              </div>
            )}
            {selectedNode.masterId && (
              <div className="result-item">
                <span className="result-label">Master ID:</span>
                <span className="result-value">{selectedNode.masterId}</span>
              </div>
            )}
          </div>
          
          <div className="button-group">
            <button 
              className="btn btn-danger"
              onClick={() => simulateFailover(selectedNode.address)}
            >
              Simulate Failover
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default ClusterTopology;
