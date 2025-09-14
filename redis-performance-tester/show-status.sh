#!/bin/bash

echo "=============================================="
echo "🚀 Redis Performance Tester Status"
echo "=============================================="
echo ""

# Check Redis cluster
echo "📊 Redis Cluster Nodes:"
redis-cli -p 7000 cluster nodes | awk '{print "  - "$2" ("$3")"}'
echo ""

# Check backend server
if curl -s http://localhost:5000/api/health > /dev/null 2>&1; then
    echo "✅ Backend Server: Running on port 5000"
    health=$(curl -s http://localhost:5000/api/health | python3 -c "import sys, json; data=json.load(sys.stdin); print(f\"   Status: {data['status']}, Redis: {data['redis']}\")")
    echo "$health"
else
    echo "❌ Backend Server: Not running"
fi
echo ""

echo "=============================================="
echo "🌐 Access the application at:"
echo "   http://localhost:5000"
echo ""
echo "📝 Available Features:"
echo "   - Real-time cluster monitoring"
echo "   - Throughput performance testing"
echo "   - Latency performance testing"
echo "   - Failover testing"
echo "   - Test results visualization"
echo "=============================================="
