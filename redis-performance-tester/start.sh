#!/bin/bash

echo "🚀 Starting Redis Performance Tester..."

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo "❌ Docker is not installed. Please install Docker first."
    exit 1
fi

# Check if Docker Compose is installed
if ! command -v docker-compose &> /dev/null; then
    echo "❌ Docker Compose is not installed. Please install Docker Compose first."
    exit 1
fi

# Build and start the services
echo "📦 Building Docker images..."
docker-compose build

echo "🔧 Starting Redis cluster and application..."
docker-compose up -d

# Wait for services to be ready
echo "⏳ Waiting for services to start..."
sleep 10

# Check if services are running
if docker-compose ps | grep -q "redis-performance-tester.*Up"; then
    echo "✅ Redis Performance Tester is running!"
    echo "🌐 Open http://localhost:5000 in your browser"
    echo ""
    echo "📊 Services status:"
    docker-compose ps
    echo ""
    echo "📝 To view logs: docker-compose logs -f"
    echo "🛑 To stop: docker-compose down"
else
    echo "❌ Failed to start services. Check logs with: docker-compose logs"
    exit 1
fi
