# Redis Cluster Performance Tester

一个功能强大的Redis集群性能测试平台，提供实时监控、性能测试和故障转移测试功能。

## 功能特性

### 📊 实时监控
- **集群拓扑可视化**: 实时展示Redis集群的主从节点关系和连接状态
- **节点健康监控**: 监控每个节点的内存使用、CPU使用、连接数等关键指标
- **实时数据更新**: 通过WebSocket实现数据的实时推送和更新

### 🚀 性能测试
- **吞吐量测试**: 测试Redis集群的读写吞吐量，支持并发客户端和管道操作
- **延迟测试**: 测量操作延迟，包括最小值、最大值、平均值和百分位数(P50/P95/P99)
- **混合负载测试**: 支持纯读、纯写和混合读写操作模式

### 🔄 故障转移测试
- **自动故障转移**: 模拟节点故障，测试集群的故障转移能力
- **可用性监控**: 记录故障转移时间和服务不可用时长
- **操作统计**: 统计故障前、故障中和故障后的操作成功率

### 📈 数据可视化
- **实时图表**: 使用Recharts展示性能指标的实时变化
- **测试结果历史**: 保存和查看历史测试结果
- **结果导出**: 支持将测试结果导出为JSON格式

## 技术栈

- **后端**: Node.js + Express + Socket.io
- **前端**: React + Vite + Recharts
- **Redis客户端**: ioredis (支持集群模式)
- **容器化**: Docker + Docker Compose

## 快速开始

### 使用Docker Compose (推荐)

1. 克隆项目并进入目录:
```bash
cd redis-performance-tester
```

2. 启动Redis集群和测试平台:
```bash
docker-compose up -d
```

3. 访问Web界面:
```
http://localhost:5000
```

### 本地开发

1. 安装依赖:
```bash
# 安装后端依赖
npm install

# 安装前端依赖
cd client
npm install
```

2. 配置Redis集群连接:
创建 `.env` 文件:
```env
REDIS_CLUSTER_NODES=127.0.0.1:7000,127.0.0.1:7001,127.0.0.1:7002,127.0.0.1:7003,127.0.0.1:7004,127.0.0.1:7005
PORT=5000
```

3. 启动开发服务器:
```bash
# 同时启动前后端
npm run dev
```

或分别启动:
```bash
# 启动后端
npm run server:dev

# 新终端启动前端
cd client
npm run dev
```

## 使用指南

### Dashboard (仪表板)
- 显示集群整体状态和各节点详细信息
- 实时更新内存使用、CPU使用、操作统计等指标

### Cluster Topology (集群拓扑)
- 可视化展示主从节点关系
- 点击节点查看详细信息
- 支持手动触发故障转移测试

### Performance Test (性能测试)
- **吞吐量测试配置**:
  - Duration: 测试持续时间(毫秒)
  - Concurrent Clients: 并发客户端数量
  - Pipeline Size: 管道操作数量
  - Data Size: 测试数据大小(字节)
  - Operation Type: 操作类型(读/写/混合)

- **延迟测试配置**:
  - Duration: 测试持续时间
  - Interval: 测试间隔
  - Data Size: 数据大小
  - Operation Type: 操作类型

- **故障转移测试配置**:
  - Target Node: 目标节点地址
  - Monitor Duration: 监控持续时间
  - Check Interval: 检查间隔

### Test Results (测试结果)
- 查看所有历史测试结果
- 实时显示正在运行的测试进度
- 导出测试结果为JSON格式

## API接口

### 集群管理
- `GET /api/health` - 健康检查
- `GET /api/cluster/info` - 获取集群信息
- `GET /api/cluster/topology` - 获取集群拓扑
- `GET /api/cluster/stats` - 获取节点统计信息

### 性能测试
- `POST /api/test/throughput` - 启动吞吐量测试
- `POST /api/test/latency` - 启动延迟测试
- `POST /api/test/failover` - 启动故障转移测试
- `POST /api/test/:testId/stop` - 停止测试
- `GET /api/test/:testId` - 获取测试状态
- `GET /api/tests` - 获取所有测试

### WebSocket事件
- `cluster:status` - 集群状态更新
- `monitor:start/stop` - 开始/停止监控
- `monitor:update` - 监控数据更新
- `test:started/progress/completed/failed` - 测试状态更新

## 项目结构

```
redis-performance-tester/
├── server/                 # 后端代码
│   ├── index.js           # 主服务器文件
│   ├── config.js          # 配置文件
│   └── services/          # 服务层
│       ├── redisCluster.js    # Redis集群管理
│       └── performanceTest.js # 性能测试服务
├── client/                # 前端代码
│   ├── src/
│   │   ├── App.jsx       # 主应用组件
│   │   ├── components/   # React组件
│   │   │   ├── Dashboard.jsx
│   │   │   ├── ClusterTopology.jsx
│   │   │   ├── PerformanceTest.jsx
│   │   │   └── TestResults.jsx
│   │   └── App.css       # 样式文件
│   └── vite.config.js    # Vite配置
├── docker-compose.yml     # Docker Compose配置
├── Dockerfile            # Docker镜像配置
└── package.json          # 项目依赖

```

## 部署建议

### 生产环境配置
1. 设置环境变量 `NODE_ENV=production`
2. 配置正确的Redis集群节点地址
3. 根据需要调整测试参数默认值
4. 考虑添加认证和访问控制

### 性能优化
1. 调整并发客户端数量以匹配硬件能力
2. 合理设置管道大小以平衡吞吐量和延迟
3. 监控Node.js进程内存使用情况
4. 考虑使用PM2或类似工具管理进程

### 监控和日志
- 应用日志保存在 `error.log` 和 `combined.log`
- 使用Winston进行日志管理
- 建议集成外部监控系统(如Prometheus)

## 故障排除

### Redis连接问题
- 确保Redis集群正在运行
- 检查网络连接和防火墙设置
- 验证Redis节点地址配置正确

### 性能测试异常
- 检查Redis集群负载情况
- 调整测试参数(减少并发数或管道大小)
- 查看应用日志获取详细错误信息

### WebSocket连接失败
- 确保前后端端口配置正确
- 检查代理配置(如使用Nginx)
- 验证CORS设置

## 贡献指南

欢迎提交Issue和Pull Request！

## 许可证

MIT License
