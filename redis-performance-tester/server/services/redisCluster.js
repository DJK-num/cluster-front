const Redis = require('ioredis');
const config = require('../config');
const EventEmitter = require('events');

class RedisClusterService extends EventEmitter {
  constructor() {
    super();
    this.cluster = null;
    this.isConnected = false;
    this.connectionAttempts = 0;
    this.maxConnectionAttempts = 5;
  }

  async connect() {
    try {
      this.cluster = new Redis.Cluster(config.redis.clusterNodes, {
        redisOptions: {
          password: config.redis.password,
          showFriendlyErrorStack: config.redis.showFriendlyErrorStack
        },
        clusterRetryStrategy: (times) => {
          if (times > this.maxConnectionAttempts) {
            this.emit('error', new Error('Could not connect to Redis cluster'));
            return null;
          }
          return Math.min(times * 100, 2000);
        },
        enableReadyCheck: config.redis.enableReadyCheck,
        maxRetriesPerRequest: config.redis.maxRetriesPerRequest,
        retryDelayOnFailover: config.redis.retryDelayOnFailover,
        retryDelayOnClusterDown: config.redis.retryDelayOnClusterDown
      });

      this.cluster.on('connect', () => {
        this.isConnected = true;
        this.connectionAttempts = 0;
        this.emit('connected');
        console.log('Connected to Redis cluster');
      });

      this.cluster.on('error', (err) => {
        console.error('Redis cluster error:', err);
        this.emit('error', err);
      });

      this.cluster.on('close', () => {
        this.isConnected = false;
        this.emit('disconnected');
        console.log('Disconnected from Redis cluster');
      });

      this.cluster.on('reconnecting', () => {
        this.connectionAttempts++;
        this.emit('reconnecting', this.connectionAttempts);
        console.log(`Reconnecting to Redis cluster (attempt ${this.connectionAttempts})`);
      });

      this.cluster.on('node error', (err, node) => {
        console.error(`Node error for ${node}:`, err);
        this.emit('nodeError', { node, error: err });
      });

      // Wait for initial connection
      await this.cluster.ping();
      this.isConnected = true;
      
      return this.cluster;
    } catch (error) {
      console.error('Failed to connect to Redis cluster:', error);
      throw error;
    }
  }

  async getClusterInfo() {
    if (!this.cluster) {
      throw new Error('Redis cluster not connected');
    }

    try {
      const nodes = this.cluster.nodes('master');
      const clusterInfo = await Promise.all(
        nodes.map(async (node) => {
          try {
            const info = await node.cluster('info');
            const nodeInfo = await node.cluster('nodes');
            const address = `${node.options.host}:${node.options.port}`;
            
            return {
              address,
              info: this.parseClusterInfo(info),
              nodes: this.parseNodesInfo(nodeInfo),
              status: 'connected'
            };
          } catch (err) {
            return {
              address: `${node.options.host}:${node.options.port}`,
              status: 'disconnected',
              error: err.message
            };
          }
        })
      );

      return clusterInfo;
    } catch (error) {
      console.error('Error getting cluster info:', error);
      throw error;
    }
  }

  parseClusterInfo(info) {
    const lines = info.split('\r\n');
    const result = {};
    
    lines.forEach(line => {
      const [key, value] = line.split(':');
      if (key && value) {
        result[key] = value;
      }
    });
    
    return result;
  }

  parseNodesInfo(nodesStr) {
    const lines = nodesStr.split('\n').filter(line => line.trim());
    const nodes = [];
    
    lines.forEach(line => {
      const parts = line.split(' ');
      if (parts.length >= 8) {
        const [id, address, flags, master, pingSent, pongRecv, configEpoch, linkState, ...slots] = parts;
        
        nodes.push({
          id,
          address: address.split('@')[0],
          flags: flags.split(','),
          isMaster: flags.includes('master'),
          isSlave: flags.includes('slave'),
          master: master === '-' ? null : master,
          pingSent: parseInt(pingSent),
          pongRecv: parseInt(pongRecv),
          configEpoch: parseInt(configEpoch),
          linkState,
          slots: slots.join(' ')
        });
      }
    });
    
    return nodes;
  }

  async getTopology() {
    if (!this.cluster) {
      throw new Error('Redis cluster not connected');
    }

    try {
      const nodes = this.cluster.nodes('all');
      const topology = {
        masters: [],
        slaves: [],
        connections: []
      };

      // Get detailed info for each node
      for (const node of nodes) {
        try {
          const address = `${node.options.host}:${node.options.port}`;
          const nodesInfo = await node.cluster('nodes');
          const parsedNodes = this.parseNodesInfo(nodesInfo);
          
          // Find current node in parsed info
          const currentNode = parsedNodes.find(n => n.address === address);
          
          if (currentNode) {
            const nodeData = {
              id: currentNode.id,
              address: currentNode.address,
              host: node.options.host,
              port: node.options.port,
              flags: currentNode.flags,
              slots: currentNode.slots,
              status: 'connected'
            };

            if (currentNode.isMaster) {
              topology.masters.push(nodeData);
            } else if (currentNode.isSlave) {
              nodeData.masterId = currentNode.master;
              topology.slaves.push(nodeData);
              
              // Add connection between slave and master
              topology.connections.push({
                from: currentNode.id,
                to: currentNode.master,
                type: 'replication'
              });
            }
          }
        } catch (err) {
          console.error(`Error getting info for node ${node.options.host}:${node.options.port}:`, err);
        }
      }

      return topology;
    } catch (error) {
      console.error('Error getting topology:', error);
      throw error;
    }
  }

  async getNodeStats() {
    if (!this.cluster) {
      throw new Error('Redis cluster not connected');
    }

    try {
      const nodes = this.cluster.nodes('all');
      const stats = [];

      for (const node of nodes) {
        try {
          const address = `${node.options.host}:${node.options.port}`;
          const info = await node.info();
          const parsedInfo = this.parseRedisInfo(info);
          
          stats.push({
            address,
            memory: {
              used: parsedInfo.used_memory_human || 'N/A',
              peak: parsedInfo.used_memory_peak_human || 'N/A',
              rss: parsedInfo.used_memory_rss_human || 'N/A'
            },
            stats: {
              totalConnections: parsedInfo.total_connections_received || 0,
              totalCommands: parsedInfo.total_commands_processed || 0,
              instantaneousOps: parsedInfo.instantaneous_ops_per_sec || 0,
              keyspaceHits: parsedInfo.keyspace_hits || 0,
              keyspaceMisses: parsedInfo.keyspace_misses || 0
            },
            replication: {
              role: parsedInfo.role || 'unknown',
              connectedSlaves: parsedInfo.connected_slaves || 0
            },
            cpu: {
              usedCpuSys: parsedInfo.used_cpu_sys || 0,
              usedCpuUser: parsedInfo.used_cpu_user || 0
            }
          });
        } catch (err) {
          stats.push({
            address: `${node.options.host}:${node.options.port}`,
            error: err.message
          });
        }
      }

      return stats;
    } catch (error) {
      console.error('Error getting node stats:', error);
      throw error;
    }
  }

  parseRedisInfo(info) {
    const lines = info.split('\r\n');
    const result = {};
    
    lines.forEach(line => {
      if (!line.startsWith('#') && line.includes(':')) {
        const [key, value] = line.split(':');
        if (key && value) {
          result[key] = value;
        }
      }
    });
    
    return result;
  }

  async simulateFailover(nodeAddress) {
    if (!this.cluster) {
      throw new Error('Redis cluster not connected');
    }

    try {
      const [host, port] = nodeAddress.split(':');
      const node = this.cluster.nodes('all').find(
        n => n.options.host === host && n.options.port === parseInt(port)
      );

      if (!node) {
        throw new Error(`Node ${nodeAddress} not found`);
      }

      // Trigger manual failover
      const result = await node.cluster('failover');
      return { success: true, result };
    } catch (error) {
      console.error('Error simulating failover:', error);
      throw error;
    }
  }

  getClient() {
    return this.cluster;
  }

  async disconnect() {
    if (this.cluster) {
      await this.cluster.quit();
      this.cluster = null;
      this.isConnected = false;
    }
  }
}

module.exports = new RedisClusterService();
