# 🚀 快速启动指南

## 前端开发环境

### 1. 安装依赖
```bash
cd sky-render
npm install
```

### 2. 启动开发服务器
```bash
npm run dev
```

访问：http://localhost:5173

## 后端 SSE 服务器（可选）

### 方案 A：使用提供的 Python 示例服务器

1. **安装 Python 依赖**
   ```bash
   pip install flask flask-cors
   ```

2. **运行 SSE 服务器**
   ```bash
   python backend_sse_example.py
   ```

3. **验证服务运行**
   ```bash
   curl http://localhost:5000/api/health
   # 输出: {"status":"ok"}
   ```

### 方案 B：使用自己的后端

确保你的后端实现了 `/api/stream-state` 的 SSE 端点：

```javascript
// 数据格式
{
  grid_state: {
    positions_xy: [[x1, y1], [x2, y2], ...],   // AGV 位置
    finishes_xy: [[fx1, fy1], ...],              // 终点
    is_active: [true, false, ...]                // AGV 激活状态
  },
  machines: [
    {
      id: 'M1',
      type: 'ASSEMBLY',
      status: 'IDLE' | 'WORKING' | 'BROKEN' | 'MAINTENANCE',
      location: [x, y],
      name: 'Assembly-1'
    },
    ...
  ],
  active_transfers: [
    { from_loc: [x1, y1], to_loc: [x2, y2] },
    ...
  ],
  env_timeline: 42
}
```

### 方案 C：禁用 SSE（纯历史回放模式）

如果没有后端服务，使用 `FactoryPlayer` 组件进行历史回放：

```vue
<template>
  <FactoryPlayer :historyData="stateHistory" />
</template>
```

## 文件结构说明

```
sky-render/
├── src/
│   ├── App.vue                              # 应用入口
│   ├── main.js                              # Vue 应用初始化
│   ├── composables/
│   │   └── useFactoryAnimation.js           # Game Loop + Lerp + SSE
│   ├── components/
│   │   ├── FactoryVisualization.vue         # Canvas 绘制组件
│   │   ├── FactoryPlayer.vue                # 历史回放播放器
│   │   └── FactoryPlayerSSE.vue             # SSE 实时播放器
│   ├── types/
│   │   └── factory.js                       # 数据类型定义
│   └── assets/
│       └── main.css
├── backend_sse_example.py                   # Python SSE 服务器示例
├── ANIMATION_GUIDE.md                       # 动画系统详细文档
└── package.json

```

## 功能说明

### FactoryVisualization.vue

**核心 Canvas 渲染组件**

Props：
```javascript
{
  state: Object,              // 工厂状态数据
  tileSize: Number = 40,      // 网格尺寸
  enableSSE: Boolean = false,  // 是否启用 SSE
  sseUrl: String = '/api/stream-state'  // SSE 端点
}
```

**两种工作模式：**

1. **历史回放模式** `enableSSE=false`
   - 接收固定的历史数据数组
   - 支持暂停、播放、快进等操作
   - 用于分析过去的工厂运行数据

2. **实时 SSE 模式** `enableSSE=true`
   - 连接后端 SSE 服务获取实时数据
   - Game Loop 自动进行 Lerp 插值
   - 平滑的动画效果
   - 自动错误处理和 fallback

### FactoryPlayer.vue

**历史数据回放播放器**

```vue
<FactoryPlayer :historyData="stateHistory" />
```

功能：
- ▶ 播放/⏸ 暂停
- 📊 时间轴滑块
- 🔢 时间步显示
- ↻ 重置
- 📈 实时信息面板

### FactoryPlayerSSE.vue

**实时 SSE 数据播放器**

```vue
<FactoryPlayerSSE />
```

自动处理：
- SSE 连接建立和错误处理
- Game Loop 动画循环
- Lerp 插值
- 机器呼吸效果

## 性能考虑

### 推荐配置

```javascript
// useFactoryAnimation.js
animationConfig = {
  lerpFactor: 0.1,           // AGV 平滑程度（0.05-0.2）
  breathingSpeed: 0.05,      // 呼吸频率（低值=慢）
  breathingAmplitude: 0.15   // 呼吸强度（0-1）
}
```

### FPS 目标

- **目标帧率**: 60 FPS
- **更新频率**: 10-30 Hz（0.1-0.03s）
- **Lerp 因子**: 0.1 时，约 10 帧平滑过渡

## 常见问题

### Q: SSE 连接失败怎么办？

A: 
1. 检查后端服务是否运行
2. 检查 CORS 配置
3. 查看浏览器控制台的错误信息
4. 组件会自动降级为本地数据模式

### Q: 动画不平滑怎么办？

A:
1. 调整 `lerpFactor` 参数（默认 0.1）
2. 确保后端数据更新频率合适
3. 检查浏览器是否支持 requestAnimationFrame

### Q: 如何与现有的后端系统集成？

A:
1. 在你的后端实现 `/api/stream-state` SSE 端点
2. 按照 `backend_sse_example.py` 的数据格式返回 JSON
3. 前端会自动连接并进行动画渲染

## 调试技巧

### 浏览器控制台

```javascript
// 查看 SSE 连接日志
// 在 useFactoryAnimation.js 中会打印：
// [SSE] Connection established successfully
// [SSE] Failed to parse message
// 等等
```

### 网络标签

1. 打开 Chrome DevTools
2. 转到 Network 标签
3. 筛选 stream-state
4. 查看 EventStream 数据流

## 生产部署

### 前端构建

```bash
npm run build
```

输出到 `dist/` 目录

### 后端部署

使用生产级的 WSGI 服务器（如 Gunicorn）：

```bash
pip install gunicorn
gunicorn -w 4 -b 0.0.0.0:5000 backend_sse_example:app
```

### Nginx 反向代理配置

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:5173;
    }

    location /api/ {
        proxy_pass http://localhost:5000;
        proxy_buffering off;
        proxy_cache off;
    }
}
```

## 许可证

MIT

## 支持

遇到问题？查看 `ANIMATION_GUIDE.md` 获取详细技术文档。
