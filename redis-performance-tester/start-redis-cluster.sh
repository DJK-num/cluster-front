#!/bin/bash

# Create directories for Redis nodes
mkdir -p redis-cluster/{7000,7001,7002,7003,7004,7005}

# Create Redis configuration for each node
for port in 7000 7001 7002 7003 7004 7005; do
  cat > redis-cluster/${port}/redis.conf <<EOF
port ${port}
cluster-enabled yes
cluster-config-file nodes-${port}.conf
cluster-node-timeout 5000
appendonly yes
appendfilename appendonly-${port}.aof
dbfilename dump-${port}.rdb
logfile redis-${port}.log
daemonize yes
EOF
done

# Start Redis nodes
echo "Starting Redis nodes..."
for port in 7000 7001 7002 7003 7004 7005; do
  cd redis-cluster/${port}
  redis-server redis.conf
  cd ../..
  echo "Started Redis node on port ${port}"
done

sleep 2

# Create cluster
echo "Creating Redis cluster..."
redis-cli --cluster create \
  127.0.0.1:7000 \
  127.0.0.1:7001 \
  127.0.0.1:7002 \
  127.0.0.1:7003 \
  127.0.0.1:7004 \
  127.0.0.1:7005 \
  --cluster-replicas 1 \
  --cluster-yes

echo "Redis cluster created successfully!"
echo "Cluster nodes:"
redis-cli -p 7000 cluster nodes
