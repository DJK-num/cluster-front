module.exports = {
  redis: {
    clusterNodes: process.env.REDIS_CLUSTER_NODES 
      ? process.env.REDIS_CLUSTER_NODES.split(',').map(node => {
          const [host, port] = node.trim().split(':');
          return { host, port: parseInt(port) };
        })
      : [
          { host: '127.0.0.1', port: 7000 },
          { host: '127.0.0.1', port: 7001 },
          { host: '127.0.0.1', port: 7002 },
          { host: '127.0.0.1', port: 7003 },
          { host: '127.0.0.1', port: 7004 },
          { host: '127.0.0.1', port: 7005 }
        ],
    password: process.env.REDIS_PASSWORD || undefined,
    retryDelayOnFailover: parseInt(process.env.REDIS_CLUSTER_RETRY_DELAY) || 100,
    retryDelayOnClusterDown: parseInt(process.env.REDIS_CLUSTER_RETRY_DELAY) || 100,
    maxRetriesPerRequest: parseInt(process.env.REDIS_CLUSTER_RETRY_ATTEMPTS) || 3,
    enableReadyCheck: true,
    showFriendlyErrorStack: true
  },
  server: {
    port: process.env.PORT || 5000,
    env: process.env.NODE_ENV || 'development'
  },
  performance: {
    defaultTestDuration: parseInt(process.env.DEFAULT_TEST_DURATION) || 60000,
    defaultConcurrentClients: parseInt(process.env.DEFAULT_CONCURRENT_CLIENTS) || 10,
    defaultPipelineSize: parseInt(process.env.DEFAULT_PIPELINE_SIZE) || 10
  }
};
