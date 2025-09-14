require('dotenv').config();
const express = require('express');
const http = require('http');
const socketIO = require('socket.io');
const cors = require('cors');
const path = require('path');
const winston = require('winston');

const config = require('./config');
const redisCluster = require('./services/redisCluster');
const PerformanceTestService = require('./services/performanceTest');

// Configure logger
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console({
      format: winston.format.simple()
    }),
    new winston.transports.File({ filename: 'error.log', level: 'error' }),
    new winston.transports.File({ filename: 'combined.log' })
  ]
});

// Initialize Express app
const app = express();
const server = http.createServer(app);
const io = socketIO(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST']
  }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// Initialize performance test service
let performanceTestService;

// Redis cluster connection
async function initializeRedisCluster() {
  try {
    await redisCluster.connect();
    performanceTestService = new PerformanceTestService(redisCluster);
    
    // Set up performance test event listeners
    performanceTestService.on('testStarted', (data) => {
      io.emit('test:started', data);
    });
    
    performanceTestService.on('testProgress', (data) => {
      io.emit('test:progress', data);
    });
    
    performanceTestService.on('testCompleted', (data) => {
      io.emit('test:completed', data);
    });
    
    performanceTestService.on('testFailed', (data) => {
      io.emit('test:failed', data);
    });
    
    performanceTestService.on('testStopped', (data) => {
      io.emit('test:stopped', data);
    });
    
    logger.info('Redis cluster connected successfully');
  } catch (error) {
    logger.error('Failed to connect to Redis cluster:', error);
    process.exit(1);
  }
}

// API Routes

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    redis: redisCluster.isConnected ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString()
  });
});

// Get cluster info
app.get('/api/cluster/info', async (req, res) => {
  try {
    const info = await redisCluster.getClusterInfo();
    res.json(info);
  } catch (error) {
    logger.error('Error getting cluster info:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get cluster topology
app.get('/api/cluster/topology', async (req, res) => {
  try {
    const topology = await redisCluster.getTopology();
    res.json(topology);
  } catch (error) {
    logger.error('Error getting cluster topology:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get node statistics
app.get('/api/cluster/stats', async (req, res) => {
  try {
    const stats = await redisCluster.getNodeStats();
    res.json(stats);
  } catch (error) {
    logger.error('Error getting node stats:', error);
    res.status(500).json({ error: error.message });
  }
});

// Start throughput test
app.post('/api/test/throughput', async (req, res) => {
  try {
    const test = await performanceTestService.runThroughputTest(req.body);
    res.json({ testId: test.id, status: 'started' });
  } catch (error) {
    logger.error('Error starting throughput test:', error);
    res.status(500).json({ error: error.message });
  }
});

// Start latency test
app.post('/api/test/latency', async (req, res) => {
  try {
    const test = await performanceTestService.runLatencyTest(req.body);
    res.json({ testId: test.id, status: 'started' });
  } catch (error) {
    logger.error('Error starting latency test:', error);
    res.status(500).json({ error: error.message });
  }
});

// Start failover test
app.post('/api/test/failover', async (req, res) => {
  try {
    const test = await performanceTestService.runFailoverTest(req.body);
    res.json({ testId: test.id, status: 'started' });
  } catch (error) {
    logger.error('Error starting failover test:', error);
    res.status(500).json({ error: error.message });
  }
});

// Stop test
app.post('/api/test/:testId/stop', async (req, res) => {
  try {
    const stopped = await performanceTestService.stopTest(req.params.testId);
    if (stopped) {
      res.json({ status: 'stopped' });
    } else {
      res.status(404).json({ error: 'Test not found' });
    }
  } catch (error) {
    logger.error('Error stopping test:', error);
    res.status(500).json({ error: error.message });
  }
});

// Get test status
app.get('/api/test/:testId', (req, res) => {
  const test = performanceTestService.getTest(req.params.testId);
  if (test) {
    res.json(test);
  } else {
    res.status(404).json({ error: 'Test not found' });
  }
});

// Get all tests
app.get('/api/tests', (req, res) => {
  const tests = performanceTestService.getAllTests();
  res.json(tests);
});

// WebSocket connection handling
io.on('connection', (socket) => {
  logger.info('Client connected:', socket.id);
  
  // Send initial cluster status
  socket.emit('cluster:status', {
    connected: redisCluster.isConnected
  });
  
  // Handle cluster monitoring requests
  socket.on('monitor:start', async () => {
    const interval = setInterval(async () => {
      try {
        const [topology, stats] = await Promise.all([
          redisCluster.getTopology(),
          redisCluster.getNodeStats()
        ]);
        
        socket.emit('monitor:update', {
          topology,
          stats,
          timestamp: Date.now()
        });
      } catch (error) {
        logger.error('Error in monitoring update:', error);
      }
    }, 2000); // Update every 2 seconds
    
    socket.on('monitor:stop', () => {
      clearInterval(interval);
    });
    
    socket.on('disconnect', () => {
      clearInterval(interval);
    });
  });
  
  socket.on('disconnect', () => {
    logger.info('Client disconnected:', socket.id);
  });
});

// Serve HTML app for all other routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../public', 'index.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
  logger.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// Start server
async function startServer() {
  await initializeRedisCluster();
  
  const PORT = config.server.port;
  server.listen(PORT, () => {
    logger.info(`Server running on port ${PORT}`);
    logger.info(`Environment: ${config.server.env}`);
  });
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully');
  await redisCluster.disconnect();
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received, shutting down gracefully');
  await redisCluster.disconnect();
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
});

// Start the application
startServer().catch((error) => {
  logger.error('Failed to start server:', error);
  process.exit(1);
});
