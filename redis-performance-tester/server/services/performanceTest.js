const { v4: uuidv4 } = require('uuid');
const EventEmitter = require('events');

class PerformanceTestService extends EventEmitter {
  constructor(redisCluster) {
    super();
    this.redisCluster = redisCluster;
    this.activeTests = new Map();
  }

  // Generate a key that ensures all keys in pipeline belong to same slot
  generateClusterSafeKey(prefix, clientId, timestamp, index) {
    // Use hash tag to ensure all keys for this client go to the same slot
    return `{${prefix}_${clientId}}_${timestamp}_${index}`;
  }

  async runThroughputTest(options = {}) {
    const testId = uuidv4();
    const {
      duration = 60000,
      concurrentClients = 10,
      pipelineSize = 10,
      dataSize = 100,
      operation = 'mixed' // 'write', 'read', 'mixed'
    } = options;

    const test = {
      id: testId,
      type: 'throughput',
      status: 'running',
      startTime: Date.now(),
      duration,
      concurrentClients,
      pipelineSize,
      dataSize,
      operation,
      metrics: {
        totalOperations: 0,
        successfulOperations: 0,
        failedOperations: 0,
        getOperations: 0,
        setOperations: 0,
        successfulGets: 0,
        successfulSets: 0,
        failedGets: 0,
        failedSets: 0,
        operationsPerSecond: [],
        getOpsPerSecond: [],
        setOpsPerSecond: [],
        averageOps: 0,
        averageGetOps: 0,
        averageSetOps: 0
      },
      shouldStop: false
    };

    this.activeTests.set(testId, test);
    this.emit('testStarted', { testId, type: 'throughput' });

    try {
      const promises = [];
      
      for (let i = 0; i < concurrentClients; i++) {
        promises.push(this.runClient(test, i));
      }

      // Start metrics collection
      const metricsInterval = setInterval(() => {
        if (test.shouldStop) {
          clearInterval(metricsInterval);
          return;
        }

        const elapsed = Date.now() - test.startTime;
        const totalOpsPerSecond = (test.metrics.totalOperations / (elapsed / 1000)).toFixed(2);
        const getOpsPerSecond = (test.metrics.getOperations / (elapsed / 1000)).toFixed(2);
        const setOpsPerSecond = (test.metrics.setOperations / (elapsed / 1000)).toFixed(2);
        
        test.metrics.operationsPerSecond.push({
          timestamp: Date.now(),
          value: parseFloat(totalOpsPerSecond)
        });
        
        test.metrics.getOpsPerSecond.push({
          timestamp: Date.now(),
          value: parseFloat(getOpsPerSecond)
        });
        
        test.metrics.setOpsPerSecond.push({
          timestamp: Date.now(),
          value: parseFloat(setOpsPerSecond)
        });

        this.emit('testProgress', {
          testId,
          metrics: {
            ...test.metrics,
            currentOps: parseFloat(totalOpsPerSecond),
            currentGetOps: parseFloat(getOpsPerSecond),
            currentSetOps: parseFloat(setOpsPerSecond),
            elapsed,
            progress: (elapsed / duration) * 100
          }
        });
      }, 1000);

      // Stop test after duration
      setTimeout(() => {
        test.shouldStop = true;
        clearInterval(metricsInterval);
      }, duration);

      await Promise.all(promises);

      // Calculate final metrics
      test.status = 'completed';
      test.endTime = Date.now();
      test.metrics.averageOps = test.metrics.operationsPerSecond.reduce((sum, item) => sum + item.value, 0) / test.metrics.operationsPerSecond.length;
      test.metrics.averageGetOps = test.metrics.getOpsPerSecond.reduce((sum, item) => sum + item.value, 0) / test.metrics.getOpsPerSecond.length;
      test.metrics.averageSetOps = test.metrics.setOpsPerSecond.reduce((sum, item) => sum + item.value, 0) / test.metrics.setOpsPerSecond.length;
      
      this.emit('testCompleted', { testId, metrics: test.metrics });
      
      return test;
    } catch (error) {
      test.status = 'failed';
      test.error = error.message;
      this.emit('testFailed', { testId, error: error.message });
      throw error;
    }
  }

  async runClient(test, clientId) {
    const client = this.redisCluster.getClient();
    const keyPrefix = `perf_test_${test.id}`;
    const value = 'x'.repeat(test.dataSize);
    
    while (!test.shouldStop) {
      try {
        // For cluster mode, use hash tags to ensure same slot
        const pipeline = client.pipeline();
        const timestamp = Date.now();
        let batchGetCount = 0;
        let batchSetCount = 0;
        
        for (let i = 0; i < test.pipelineSize; i++) {
          const key = this.generateClusterSafeKey(keyPrefix, clientId, timestamp, i);
          
          switch (test.operation) {
            case 'write':
              pipeline.set(key, value, 'EX', 60);
              batchSetCount++;
              break;
            case 'read':
              // For read operations, try to read keys that might exist
              const readKey = this.generateClusterSafeKey(keyPrefix, clientId, timestamp - 1000, i);
              pipeline.get(readKey);
              batchGetCount++;
              break;
            case 'mixed':
              if (Math.random() > 0.5) {
                pipeline.set(key, value, 'EX', 60);
                batchSetCount++;
              } else {
                const readKey = this.generateClusterSafeKey(keyPrefix, clientId, timestamp - 1000, i);
                pipeline.get(readKey);
                batchGetCount++;
              }
              break;
          }
        }
        
        const results = await pipeline.exec();
        
        // Count successful operations based on pipeline results
        let successfulGets = 0;
        let successfulSets = 0;
        let failedGets = 0;
        let failedSets = 0;
        
        if (results) {
          for (let i = 0; i < results.length; i++) {
            const [error, result] = results[i];
            if (test.operation === 'write') {
              if (error) {
                failedSets++;
              } else {
                successfulSets++;
              }
            } else if (test.operation === 'read') {
              if (error) {
                failedGets++;
              } else {
                successfulGets++;
              }
            } else { // mixed
              // For mixed operations, we need to track which operation was performed
              // This is a simplified approach - in practice you might want to track more precisely
              if (i < batchSetCount) {
                if (error) {
                  failedSets++;
                } else {
                  successfulSets++;
                }
              } else {
                if (error) {
                  failedGets++;
                } else {
                  successfulGets++;
                }
              }
            }
          }
        } else {
          // If pipeline failed completely
          failedGets = batchGetCount;
          failedSets = batchSetCount;
        }
        
        // Update metrics
        test.metrics.totalOperations += test.pipelineSize;
        test.metrics.getOperations += batchGetCount;
        test.metrics.setOperations += batchSetCount;
        test.metrics.successfulGets += successfulGets;
        test.metrics.successfulSets += successfulSets;
        test.metrics.failedGets += failedGets;
        test.metrics.failedSets += failedSets;
        test.metrics.successfulOperations += (successfulGets + successfulSets);
        test.metrics.failedOperations += (failedGets + failedSets);
        
      } catch (error) {
        // If entire pipeline failed, count all as failed
        let batchGetCount = 0;
        let batchSetCount = 0;
        
        switch (test.operation) {
          case 'write':
            batchSetCount = test.pipelineSize;
            break;
          case 'read':
            batchGetCount = test.pipelineSize;
            break;
          case 'mixed':
            // Estimate 50/50 split for mixed operations
            batchGetCount = Math.floor(test.pipelineSize / 2);
            batchSetCount = test.pipelineSize - batchGetCount;
            break;
        }
        
        test.metrics.failedGets += batchGetCount;
        test.metrics.failedSets += batchSetCount;
        test.metrics.failedOperations += test.pipelineSize;
        test.metrics.totalOperations += test.pipelineSize;
        test.metrics.getOperations += batchGetCount;
        test.metrics.setOperations += batchSetCount;
        
        console.error(`Client ${clientId} error:`, error.message);
      }
      
      // Small delay to prevent CPU overload
      await new Promise(resolve => setImmediate(resolve));
    }
  }

  async runLatencyTest(options = {}) {
    const testId = uuidv4();
    const {
      duration = 60000,
      interval = 100,
      dataSize = 100,
      operation = 'mixed'
    } = options;

    const test = {
      id: testId,
      type: 'latency',
      status: 'running',
      startTime: Date.now(),
      duration,
      interval,
      dataSize,
      operation,
      metrics: {
        latencies: [],
        min: Infinity,
        max: 0,
        avg: 0,
        p50: 0,
        p95: 0,
        p99: 0
      },
      shouldStop: false
    };

    this.activeTests.set(testId, test);
    this.emit('testStarted', { testId, type: 'latency' });

    try {
      const client = this.redisCluster.getClient();
      const value = 'x'.repeat(dataSize);
      const endTime = Date.now() + duration;

      while (Date.now() < endTime && !test.shouldStop) {
        const timestamp = Date.now();
        const key = this.generateClusterSafeKey(`latency_test_${testId}`, 0, timestamp, 0);
        const start = process.hrtime.bigint();
        
        try {
          switch (operation) {
            case 'write':
              await client.set(key, value, 'EX', 60);
              break;
            case 'read':
              const readKey = this.generateClusterSafeKey(`latency_test_${testId}`, 0, timestamp - 1000, 0);
              await client.get(readKey);
              break;
            case 'mixed':
              if (Math.random() > 0.5) {
                await client.set(key, value, 'EX', 60);
              } else {
                const readKey = this.generateClusterSafeKey(`latency_test_${testId}`, 0, timestamp - 1000, 0);
                await client.get(readKey);
              }
              break;
          }
          
          const end = process.hrtime.bigint();
          const latency = Number(end - start) / 1000000; // Convert to milliseconds
          
          test.metrics.latencies.push({
            timestamp: Date.now(),
            value: latency
          });
          
          test.metrics.min = Math.min(test.metrics.min, latency);
          test.metrics.max = Math.max(test.metrics.max, latency);
          
          this.emit('testProgress', {
            testId,
            metrics: {
              currentLatency: latency,
              min: test.metrics.min,
              max: test.metrics.max,
              count: test.metrics.latencies.length,
              elapsed: Date.now() - test.startTime,
              progress: ((Date.now() - test.startTime) / duration) * 100
            }
          });
        } catch (error) {
          console.error('Latency test error:', error.message);
        }
        
        await new Promise(resolve => setTimeout(resolve, interval));
      }

      // Calculate percentiles
      const sortedLatencies = test.metrics.latencies.map(l => l.value).sort((a, b) => a - b);
      const len = sortedLatencies.length;
      
      if (len > 0) {
        test.metrics.avg = sortedLatencies.reduce((sum, val) => sum + val, 0) / len;
        test.metrics.p50 = sortedLatencies[Math.floor(len * 0.5)];
        test.metrics.p95 = sortedLatencies[Math.floor(len * 0.95)];
        test.metrics.p99 = sortedLatencies[Math.floor(len * 0.99)];
      }

      test.status = 'completed';
      test.endTime = Date.now();
      
      this.emit('testCompleted', { testId, metrics: test.metrics });
      
      return test;
    } catch (error) {
      test.status = 'failed';
      test.error = error.message;
      this.emit('testFailed', { testId, error: error.message });
      throw error;
    }
  }

  async runFailoverTest(options = {}) {
    const testId = uuidv4();
    const {
      targetNode,
      monitorDuration = 30000,
      checkInterval = 1000
    } = options;

    const test = {
      id: testId,
      type: 'failover',
      status: 'running',
      startTime: Date.now(),
      targetNode,
      monitorDuration,
      metrics: {
        failoverTime: 0,
        unavailabilityPeriod: 0,
        operationsBeforeFailover: 0,
        operationsDuringFailover: 0,
        operationsAfterFailover: 0,
        failedOperations: 0,
        timeline: []
      }
    };

    this.activeTests.set(testId, test);
    this.emit('testStarted', { testId, type: 'failover' });

    try {
      const client = this.redisCluster.getClient();
      let failoverInitiated = false;
      let failoverCompleted = false;
      let failoverStartTime = 0;
      
      // Start monitoring operations
      const monitoringPromise = new Promise(async (resolve) => {
        const endTime = Date.now() + monitorDuration;
        
        while (Date.now() < endTime) {
          const timestamp = Date.now();
          const key = this.generateClusterSafeKey(`failover_test_${testId}`, 0, timestamp, 0);
          const operationStart = Date.now();
          let success = false;
          
          try {
            await client.set(key, 'test', 'EX', 60);
            await client.get(key);
            success = true;
            
            if (!failoverInitiated) {
              test.metrics.operationsBeforeFailover++;
            } else if (!failoverCompleted) {
              test.metrics.operationsDuringFailover++;
            } else {
              test.metrics.operationsAfterFailover++;
            }
          } catch (error) {
            test.metrics.failedOperations++;
            console.error('Operation failed during failover test:', error.message);
          }
          
          test.metrics.timeline.push({
            timestamp: operationStart,
            success,
            phase: !failoverInitiated ? 'before' : (!failoverCompleted ? 'during' : 'after'),
            latency: Date.now() - operationStart
          });
          
          this.emit('testProgress', {
            testId,
            metrics: {
              ...test.metrics,
              elapsed: Date.now() - test.startTime,
              progress: ((Date.now() - test.startTime) / monitorDuration) * 100
            }
          });
          
          await new Promise(resolve => setTimeout(resolve, checkInterval));
        }
        
        resolve();
      });

      // Initiate failover after 5 seconds
      setTimeout(async () => {
        try {
          failoverInitiated = true;
          failoverStartTime = Date.now();
          
          console.log(`Initiating failover for node ${targetNode}`);
          await this.redisCluster.simulateFailover(targetNode);
          
          failoverCompleted = true;
          test.metrics.failoverTime = Date.now() - failoverStartTime;
          
          // Calculate unavailability period
          const failedDuringFailover = test.metrics.timeline.filter(
            t => t.phase === 'during' && !t.success
          );
          
          if (failedDuringFailover.length > 0) {
            const firstFailure = failedDuringFailover[0].timestamp;
            const lastFailure = failedDuringFailover[failedDuringFailover.length - 1].timestamp;
            test.metrics.unavailabilityPeriod = lastFailure - firstFailure;
          }
          
          console.log(`Failover completed in ${test.metrics.failoverTime}ms`);
        } catch (error) {
          console.error('Failover initiation failed:', error);
          test.metrics.failoverError = error.message;
        }
      }, 5000);

      await monitoringPromise;

      test.status = 'completed';
      test.endTime = Date.now();
      
      this.emit('testCompleted', { testId, metrics: test.metrics });
      
      return test;
    } catch (error) {
      test.status = 'failed';
      test.error = error.message;
      this.emit('testFailed', { testId, error: error.message });
      throw error;
    }
  }

  async stopTest(testId) {
    const test = this.activeTests.get(testId);
    if (test) {
      test.shouldStop = true;
      test.status = 'stopped';
      this.emit('testStopped', { testId });
      return true;
    }
    return false;
  }

  getTest(testId) {
    return this.activeTests.get(testId);
  }

  getAllTests() {
    return Array.from(this.activeTests.values());
  }

  clearTest(testId) {
    return this.activeTests.delete(testId);
  }
}

module.exports = PerformanceTestService;