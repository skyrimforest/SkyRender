# 🎮 工厂可视化系统 - 实时动画实现指南

## 📋 概述

本次重构实现了 **Game Loop 模式** 和 **平滑插值动画**，支持实时 SSE 通信和历史数据回放。

---

## 🏗️ 核心架构

### 1. **useFactoryAnimation Composable**

位置：`src/composables/useFactoryAnimation.js`

#### 关键概念

**状态分离模型：**
```
┌─────────────────────────────────────────────┐
│           后端 (SSE / 数据源)               │
└────────────────┬────────────────────────────┘
                 │
                 ↓
         ┌───────────────────┐
         │  logicalState     │  ← 整数坐标、离散数据
         │  (后端原始数据)    │
         └────────┬──────────┘
                  │
      ┌───────────┴──────────┐
      │  Game Loop (RAF)    │  ← requestAnimationFrame
      │  & Lerp 插值        │
      └───────────┬──────────┘
                  │
                  ↓
         ┌───────────────────┐
         │  renderState      │  ← 浮点坐标、平滑动画
         │  (渲染用数据)      │
         └────────┬──────────┘
                  │
                  ↓
         Canvas 绘制与显示
```

#### 导出的接口

```javascript
export function useFactoryAnimation(apiUrl = '/api/stream-state') {
  return {
    // 状态
    logicalState,        // 后端数据（整数）
    renderState,         // 渲染数据（浮点数，已插值）
    animationConfig,     // 动画配置

    // 方法
    initializeSSE(),     // 初始化 SSE 连接
    updateLogicalState(), // 更新逻辑状态（手动或通过 SSE）
    startGameLoop(),     // 启动 requestAnimationFrame 循环
    stopGameLoop(),      // 停止循环
    closeSSE(),          // 关闭 SSE 连接

    // 工具
    lerp(),              // 线性插值函数
    lerpPoint()          // 2D 点插值
  }
}
```

---

## 🎬 Game Loop 流程

```
每一帧 (60fps)：
1. requestAnimationFrame 触发
2. 调用 updateRenderState(deltaTime)
   └─ 对每个 AGV：renderPos = lerp(currentPos, targetPos, 0.1)
   └─ 对每个 WORKING 机器：呼吸效果 = sin(frameCount * speed)
3. Canvas 组件监听 renderState 变化
4. 触发重绘 (drawFrame)
```

### Lerp 插值算法

```javascript
// 简单线性插值
current = current + (target - current) * factor

// 例子：
// current = 5, target = 10, factor = 0.1
// 下一帧：5 + (10-5) * 0.1 = 5.5
// 再下一帧：5.5 + (10-5.5) * 0.1 = 5.95
// 平滑逼近 target，每帧前进 factor 比例
```

**factor 取值建议：**
- `0.05`：超平滑，适合慢速运动
- `0.1`：标准平滑（推荐）
- `0.2`：较快响应
- `0.5`：快速跟踪

---

## 📊 可视化组件 (FactoryVisualization.vue)

### Props

```javascript
{
  state: Object,           // 数据源
  tileSize: Number,        // 网格大小 (default: 40)
  enableSSE: Boolean,      // 是否启用 SSE 实时模式 (default: false)
  sseUrl: String           // SSE 端点 (default: '/api/stream-state')
}
```

### 工作模式

#### 模式 1：历史回放（FactoryPlayer）

```vue
<FactoryVisualization 
  :state="factoryState" 
  :tileSize="40"
  :enableSSE="false"
/>
```

- 接收 `props.state`
- 监听数据变化，自动重绘
- 不使用 Lerp，数据变化直接体现

#### 模式 2：实时 SSE + 动画（FactoryPlayerSSE）

```vue
<FactoryVisualization 
  :state="dummyState"
  :tileSize="40"
  enableSSE
  sseUrl="/api/stream-state"
/>
```

- 启动 SSE 连接接收后端数据
- 启动 Game Loop
- 使用 Lerp 插值实现平滑动画
- AGV 平滑移动，机器呼吸效果

---

## ✨ 视觉效果

### 1. AGV 平滑移动

**原理：** 每帧对 AGV 位置进行 Lerp 插值

```javascript
// 后端跳跃数据
step 0: AGV 在 (2, 2)
step 1: AGV 在 (3, 2)  ← 直接跳跃

// 前端平滑插值（10 帧左右平滑过渡）
frame 0: (2.0, 2.0)
frame 1: (2.1, 2.0)
frame 2: (2.19, 2.0)
...
frame 10: (2.999..., 2.0)  ≈ (3, 2)
```

### 2. 机器呼吸效果

**原理：** 使用正弦波改变 WORKING 状态机器的透明度

```javascript
// 呼吸函数
breathingEffect = sin(frameCount * breathingSpeed) * breathingAmplitude
// 透明度 = 1.0 - |breathingEffect| ∈ [0.85, 1.0]
```

**效果：** WORKING 机器的矩形轻微闪烁，吸引视线

### 3. 任务流虚线箭头

- 红色虚线 (#FF6B6B) 连接任务源和目标
- 箭头指示任务流向
- 支持多条并发任务流

---

## 🔗 SSE 通信集成

### 服务器端实现示例（Python Flask）

```python
from flask import Flask, Response
import json
import time

@app.route('/api/stream-state')
def stream_state():
    def generate():
        while True:
            state = {
                'grid_state': {
                    'positions_xy': [[2.5, 3.1], [5.2, 4.8], ...],
                    'finishes_xy': [[10, 10]],
                    'is_active': [True, True, False]
                },
                'machines': [...],
                'active_transfers': [...],
                'env_timeline': time.time()
            }
            yield f'data: {json.dumps(state)}\n\n'
            time.sleep(0.1)  # 100ms 更新一次
    
    return Response(
        generate(),
        mimetype='text/event-stream',
        headers={
            'Cache-Control': 'no-cache',
            'X-Accel-Buffering': 'no'
        }
    )
```

### 快速开始（使用提供的示例服务器）

1. **安装依赖**
   ```bash
   pip install flask flask-cors
   ```

2. **运行服务器**
   ```bash
   python backend_sse_example.py
   ```

3. **访问应用**
   - 打开 `http://localhost:5173`
   - 应该能看到实时的工厂可视化动画

### 客户端自动处理

组件启用 SSE 后：
1. 建立 `EventSource` 连接
2. 监听 `message` 事件
3. 解析 JSON 更新 `logicalState`
4. Game Loop 自动进行 Lerp 插值
5. 触发重绘

### 错误处理与 Fallback

如果 SSE 连接失败：

1. **自动降级机制**
   - 显示黄色警告提示
   - 自动尝试重连（最多 3 次）
   - 失败后切换为本地数据模式

2. **用户提示**
   ```
   ⚠️ SSE 连接失败 - 已自动降级为本地数据模式
   确保后端服务在 /api/stream-state 运行
   ```

3. **连接状态显示**
   - 右上角实时显示 `✓ SSE 已连接` 或 `✗ SSE 已断开`

### 调试 SSE 连接

浏览器控制台会输出详细日志：

```
[SSE] Attempting connection... (attempt 1/3)
[SSE] ✓ Connection established successfully
```

如果看到 `✗ SSE 已断开`，检查：
- 后端服务是否运行
- 端口号是否正确
- CORS 是否配置（允许跨域）

---

## 🚀 性能优化

### 1. 帧率稳定

```javascript
// requestAnimationFrame 自动同步显示刷新率
// 大多数浏览器 60fps (每 16.67ms 一帧)
animationFrameId = requestAnimationFrame(gameLoop);
```

### 2. Lerp 因子调优

- **过小**（如 0.01）：动画太平滑，反应迟钝
- **过大**（如 0.5）：抖动明显
- **推荐** 0.1：平衡视觉效果和响应速度

### 3. 机器呼吸效果

```javascript
breathingSpeed: 0.05  // 每帧增加 0.05 弧度 ≈ 4 秒完整周期
breathingAmplitude: 0.15  // 振幅 ±15%，不会造成视觉混乱
```

---

## 📱 组件使用示例

### 方式 1：历史数据回放

```vue
<template>
  <FactoryPlayer :historyData="stateHistory" />
</template>

<script setup>
import FactoryPlayer from '@/components/FactoryPlayer.vue'

const stateHistory = [
  { grid_state: {...}, machines: [...], env_timeline: 0 },
  { grid_state: {...}, machines: [...], env_timeline: 1 },
  // ...
]
</script>
```

### 方式 2：实时 SSE 动画

```vue
<template>
  <FactoryPlayerSSE />
</template>

<script setup>
import FactoryPlayerSSE from '@/components/FactoryPlayerSSE.vue'
// 组件内部自动处理 SSE 和动画
</script>
```

### 方式 3：直接使用 Composable

```vue
<script setup>
import { useFactoryAnimation } from '@/composables/useFactoryAnimation'

const animation = useFactoryAnimation('/api/custom-stream')

onMounted(() => {
  animation.initializeSSE()
  animation.startGameLoop()
})

onBeforeUnmount(() => {
  animation.stopGameLoop()
  animation.closeSSE()
})
</script>
```

---

## 🔧 配置调整

编辑 `useFactoryAnimation.js` 的 `animationConfig`：

```javascript
const animationConfig = {
  lerpFactor: 0.1,           // ← 调整 AGV 平滑度
  breathingSpeed: 0.05,      // ← 调整呼吸快速度
  breathingAmplitude: 0.15   // ← 调整呼吸强度
};
```

---

## 📚 文件结构

```
src/
├── composables/
│   └── useFactoryAnimation.js    ← Game Loop + Lerp + SSE
├── components/
│   ├── FactoryVisualization.vue  ← Canvas 渲染 (支持两种模式)
│   ├── FactoryPlayer.vue         ← 历史回放播放器
│   └── FactoryPlayerSSE.vue      ← 实时 SSE 播放器
├── types/
│   └── factory.js                ← 数据结构定义
└── App.vue                       ← 应用入口
```

---

## ✅ 已实现的功能

- ✅ SSE 实时连接与数据流
- ✅ Game Loop (requestAnimationFrame)
- ✅ AGV 位置 Lerp 插值（平滑移动）
- ✅ 机器状态呼吸效果（WORKING）
- ✅ 任务流虚线箭头可视化
- ✅ 历史数据回放播放器
- ✅ 实时数据播放器
- ✅ 响应式画布
- ✅ 性能优化

---

## 🎯 下一步优化方向

1. **WebSocket 替代 SSE**（双向通信）
2. **路径预测**（基于历史轨迹预测 AGV 下一位置）
3. **动画缓动函数**（不仅是线性 Lerp）
4. **热力图**（机器繁忙程度可视化）
5. **性能监控**（FPS 计数器、内存使用）
6. **导出录像**（Canvas → WebM / MP4）

