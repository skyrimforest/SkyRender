<template>
  <div class="factory-visualization">
    <!-- SSE 连接状态提示 -->
    <div v-if="props.enableSSE && !sseConnected" class="sse-warning">
      <span class="warning-icon">⚠️</span>
      <span class="warning-text">
        SSE 连接失败 - 已自动降级为本地数据模式
        <br />
        <small>确保后端服务在 {{ props.sseUrl }} 运行</small>
      </span>
    </div>
    
    <div class="canvas-container" ref="containerRef">
      <canvas ref="canvasRef"></canvas>
    </div>
    <div class="timeline-info">
      <span v-if="state">时间步: {{ getCurrentState().env_timeline }}</span>
      <span class="connection-status" v-if="props.enableSSE">
        {{ sseConnected ? '✓ SSE 已连接' : '✗ SSE 已断开' }}
      </span>
    </div>
  </div>
</template>

<script setup>
import { ref, watch, onMounted, onBeforeUnmount } from 'vue';
import { MachineStatus } from '../types/factory.js';
import { useFactoryAnimation } from '../composables/useFactoryAnimation.js';

// Props
const props = defineProps({
  state: {
    type: Object,
    required: true,
    // 应包含: grid_state, machines, env_timeline
  },
  tileSize: {
    type: Number,
    default: 40
  },
  enableSSE: {
    type: Boolean,
    default: false
  },
  sseUrl: {
    type: String,
    default: '/api/stream-state'
  }
});

// Refs
const canvasRef = ref(null);
const containerRef = ref(null);
const sseConnected = ref(false);
let ctx = null;
let animationFrameId = null;

// 动画 Composable
const animation = useFactoryAnimation(props.sseUrl);

// 监听 SSE 连接状态
const sseStatusCheckInterval = ref(null);

// 配置项
const config = {
  tileSize: props.tileSize,
  gridColor: '#e0e0e0',
  gridLineWidth: 1,
  agvRadius: 8,
  agvColor: '#2196F3',
  agvInactiveColor: '#999999',
  finishMarkerSize: 12,
  finishMarkerColor: '#FF9800',
  machineWidth: 30,
  machineHeight: 30,
  padding: 20,
  
  // 机器状态颜色映射
  statusColors: {
    [MachineStatus.IDLE]: '#4CAF50',           // 绿色 - 空闲
    [MachineStatus.WORKING]: '#2196F3',        // 蓝色 - 工作中
    [MachineStatus.BROKEN]: '#F44336',         // 红色 - 故障
    [MachineStatus.MAINTENANCE]: '#FFC107'     // 黄色 - 维护
  }
};

/**
 * 获取当前应该使用的状态
 * 如果启用 SSE 且连接成功，使用 animation 的逻辑状态；否则使用 props.state
 */
function getCurrentState() {
  // 如果启用 SSE 且已连接，使用 SSE 数据
  if (props.enableSSE && sseConnected.value && animation.logicalState.value?.grid_state?.positions_xy?.length > 0) {
    return animation.logicalState.value;
  }
  
  // Fallback：使用本地 props 数据
  return props.state;
}

/**
 * 初始化 Canvas
 */
function initCanvas() {
  const canvas = canvasRef.value;
  const container = containerRef.value;
  
  if (!canvas || !container) return;
  
  const rect = container.getBoundingClientRect();
  canvas.width = rect.width;
  canvas.height = rect.height;
  
  ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  
  // 初始化本地数据到 animation 的逻辑状态
  animation.updateLogicalState(props.state);
  
  // 如果不启用 SSE，启动游戏循环用于数据插值
  if (!props.enableSSE) {
    animation.startGameLoop();
  }
  
  drawFrame();
}

/**
 * 绘制整个场景
 */
function drawFrame() {
  if (!ctx) return;
  
  const canvas = canvasRef.value;
  const currentState = getCurrentState();
  
  // 清空画布
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  
  // 绘制网格背景
  drawGrid();
  
  // 绘制任务流（虚线箭头）
  if (currentState?.active_transfers) {
    drawActiveTransfers();
  }
  
  // 绘制机器
  if (currentState?.machines) {
    drawMachines();
  }
  
  // 绘制 AGV
  if (currentState?.grid_state) {
    drawAGVs();
    
    // 绘制终点
    drawFinishMarkers();
  }
}

/**
 * 绘制网格背景
 */
function drawGrid() {
  const canvas = canvasRef.value;
  const { tileSize, gridColor, gridLineWidth, padding } = config;
  
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = gridLineWidth;
  
  // 竖线
  for (let x = padding; x <= canvas.width; x += tileSize) {
    ctx.beginPath();
    ctx.moveTo(x, padding);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  
  // 横线
  for (let y = padding; y <= canvas.height; y += tileSize) {
    ctx.beginPath();
    ctx.moveTo(padding, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }
}

/**
 * 绘制机器
 */
function drawMachines() {
  const currentState = getCurrentState();
  const { machines } = currentState;
  const { tileSize, machineWidth, machineHeight, statusColors, padding } = config;
  
  // 如果 machines 是数组或对象，统一处理
  const machineList = Array.isArray(machines) ? machines : Object.values(machines || {});
  
  machineList.forEach((machine, index) => {
    const [gridX, gridY] = machine.location || [0, 0];
    const canvasX = padding + gridX * tileSize + (tileSize - machineWidth) / 2;
    const canvasY = padding + gridY * tileSize + (tileSize - machineHeight) / 2;
    
    // 获取机器状态对应的颜色
    const status = machine.status || MachineStatus.IDLE;
    const color = statusColors[status] || statusColors[MachineStatus.IDLE];
    
    // 计算呼吸效果
    const machineId = machine.id || index;
    const breathingEffect = animation.renderState.value.machineBreathings?.[machineId] || 0;
    
    // 应用呼吸效果到透明度（1.0 到 1.0 - breathingAmplitude）
    const baseAlpha = 1.0;
    const alpha = baseAlpha - Math.abs(breathingEffect);
    
    // 保存画布状态
    ctx.save();
    ctx.globalAlpha = alpha;
    
    // 绘制矩形

    ctx.fillStyle = color;
    ctx.fillRect(canvasX, canvasY, machineWidth, machineHeight);
    
    // 绘制边框
    ctx.strokeStyle = '#333333';
    ctx.lineWidth = 1;
    ctx.strokeRect(canvasX, canvasY, machineWidth, machineHeight);
    
    // 如果机器处于 WORKING 状态，添加高亮边框
    if (status === MachineStatus.WORKING) {
      ctx.strokeStyle = '#FFD700';
      ctx.lineWidth = 3;
      ctx.shadowColor = 'rgba(255, 215, 0, 0.8)';
      ctx.shadowBlur = 10;
      ctx.strokeRect(canvasX - 2, canvasY - 2, machineWidth + 4, machineHeight + 4);
      ctx.shadowColor = 'transparent';
    }
    
    // 绘制机器 ID 标签（可选）
    if (machine.name || machine.id) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px Arial';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label = machine.name || machine.id;
      ctx.fillText(String(label).substring(0, 3), canvasX + machineWidth / 2, canvasY + machineHeight / 2);
    }
    
    // 恢复画布状态
    ctx.restore();
  });
}

/**
 * 绘制活跃的任务流（虚线箭头）
 */
function drawActiveTransfers() {
  const currentState = getCurrentState();
  const { active_transfers = [] } = currentState;
  const { tileSize, padding } = config;
  
  active_transfers.forEach(transfer => {
    const [fromX, fromY] = transfer.from_loc || [0, 0];
    const [toX, toY] = transfer.to_loc || [0, 0];
    
    // 转换为画布坐标（网格中心）
    const startX = padding + fromX * tileSize + tileSize / 2;
    const startY = padding + fromY * tileSize + tileSize / 2;
    const endX = padding + toX * tileSize + tileSize / 2;
    const endY = padding + toY * tileSize + tileSize / 2;
    
    // 绘制虚线
    ctx.strokeStyle = '#FF6B6B';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(endX, endY);
    ctx.stroke();
    ctx.setLineDash([]);
    
    // 绘制箭头
    drawArrow(startX, startY, endX, endY, '#FF6B6B');
  });
}

/**
 * 绘制箭头
 */
function drawArrow(fromX, fromY, toX, toY, color) {
  const arrowSize = 8;
  const angle = Math.atan2(toY - fromY, toX - fromX);
  
  // 箭头顶点
  const arrowX = toX - arrowSize * Math.cos(angle);
  const arrowY = toY - arrowSize * Math.sin(angle);
  
  // 绘制三角形箭头
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(toX, toY);
  ctx.lineTo(arrowX - arrowSize * Math.sin(angle), arrowY + arrowSize * Math.cos(angle));
  ctx.lineTo(arrowX + arrowSize * Math.sin(angle), arrowY - arrowSize * Math.cos(angle));
  ctx.closePath();
  ctx.fill();
}

/**
 * 绘制 AGV（自动导引车）
 */
function drawAGVs() {
  const currentState = getCurrentState();
  const { grid_state } = currentState;
  const { positions_xy = [], is_active = true } = grid_state;
  const { tileSize, agvRadius, agvColor, agvInactiveColor, padding } = config;
  
  // 选择要使用的 AGV 位置
  // 优先使用插值后的渲染位置（SSE 模式 + 成功连接）
  // 如果没有，则使用原始位置（本地模式或 SSE 失败降级）
  let agvPositions = positions_xy;
  
  if (props.enableSSE && animation.renderState.value.agvPositions?.length > 0) {
    agvPositions = animation.renderState.value.agvPositions;
  }
  
  agvPositions.forEach((position, index) => {
    const [gridX, gridY] = position;
    const canvasX = padding + gridX * tileSize + tileSize / 2;
    const canvasY = padding + gridY * tileSize + tileSize / 2;
    
    // 判断 AGV 是否激活
    const active = Array.isArray(is_active) ? is_active[index] : is_active;
    const color = active ? agvColor : agvInactiveColor;
    
    // 绘制圆形
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(canvasX, canvasY, agvRadius, 0, 2 * Math.PI);
    ctx.fill();
    
    // 绘制边框
    ctx.strokeStyle = '#333333';
    ctx.lineWidth = 2;
    ctx.stroke();
    
    // 绘制 AGV 编号
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(index + 1), canvasX, canvasY);
  });
}

/**
 * 绘制终点标记
 */
function drawFinishMarkers() {
  const { grid_state } = props.state;
  const { finishes_xy = [] } = grid_state;
  const { tileSize, finishMarkerSize, finishMarkerColor, padding } = config;
  
  finishes_xy.forEach(position => {
    const [gridX, gridY] = position;
    const canvasX = padding + gridX * tileSize + tileSize / 2;
    const canvasY = padding + gridY * tileSize + tileSize / 2;
    
    // 绘制空心正方形
    ctx.strokeStyle = finishMarkerColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(
      canvasX - finishMarkerSize / 2,
      canvasY - finishMarkerSize / 2,
      finishMarkerSize,
      finishMarkerSize
    );
    
    // 绘制对角线（使其更明显）
    ctx.beginPath();
    ctx.moveTo(canvasX - finishMarkerSize / 2, canvasY - finishMarkerSize / 2);
    ctx.lineTo(canvasX + finishMarkerSize / 2, canvasY + finishMarkerSize / 2);
    ctx.stroke();
    
    ctx.beginPath();
    ctx.moveTo(canvasX + finishMarkerSize / 2, canvasY - finishMarkerSize / 2);
    ctx.lineTo(canvasX - finishMarkerSize / 2, canvasY + finishMarkerSize / 2);
    ctx.stroke();
  });
}

/**
 * 处理窗口resize
 */
function handleResize() {
  if (canvasRef.value && containerRef.value) {
    const rect = containerRef.value.getBoundingClientRect();
    canvasRef.value.width = rect.width;
    canvasRef.value.height = rect.height;
    drawFrame();
  }
}

// 监听 state 变化
watch(() => props.state, () => {
  // 总是更新本地数据到 animation 的逻辑状态
  // 这样即使 SSE 失败了，也能使用本地数据进行插值
  animation.updateLogicalState(props.state);
}, { deep: true });

// 监听 tileSize 变化
watch(() => props.tileSize, (newSize) => {
  config.tileSize = newSize;
});

// 监听渲染状态变化（动画 Composable 的状态更新）
watch(() => animation.renderState, () => {
  drawFrame();
}, { deep: true });

// 生命周期
onMounted(() => {
  initCanvas();
  
  // 如果启用 SSE，初始化连接并启动游戏循环
  if (props.enableSSE) {
    animation.initializeSSE();
    animation.startGameLoop();
    
    // 定期检查 SSE 连接状态（每 1 秒检查一次）
    sseStatusCheckInterval.value = setInterval(() => {
      sseConnected.value = animation.isSSEConnected();
    }, 1000);
  } else {
    // 非 SSE 模式，启动游戏循环用于数据插值
    animation.startGameLoop();
  }
  
  window.addEventListener('resize', handleResize);
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize);
  
  // 清理状态检查定时器
  if (sseStatusCheckInterval.value) {
    clearInterval(sseStatusCheckInterval.value);
  }
  
  // 清理动画循环和 SSE 连接
  animation.stopGameLoop();
  animation.closeSSE();
  
  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId);
  }
});
</script>

<style scoped>
.factory-visualization {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  background: #f5f5f5;
}

/* SSE 警告提示 */
.sse-warning {
  padding: 12px 16px;
  background: #fff3cd;
  border-left: 4px solid #ffc107;
  border-radius: 4px;
  margin-bottom: 10px;
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: #856404;
  animation: slideDown 0.3s ease-out;
  flex-shrink: 0;
}

.warning-icon {
  font-size: 18px;
  flex-shrink: 0;
}

.warning-text {
  line-height: 1.4;
}

.warning-text small {
  display: block;
  margin-top: 4px;
  font-size: 11px;
  opacity: 0.8;
}

@keyframes slideDown {
  from {
    opacity: 0;
    transform: translateY(-10px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.connection-status {
  font-size: 12px;
  margin-left: auto;
  padding: 4px 8px;
  border-radius: 3px;
  background: #f0f0f0;
  border: 1px solid #ddd;
}

.canvas-container {
  flex: 1;
  position: relative;
  background: white;
  border: 1px solid #ddd;
  border-radius: 4px;
  overflow: hidden;
  display: flex;
}

.canvas-container canvas {
  display: block;
  width: 100%;
  height: 100%;
}

.timeline-info {
  padding: 10px 15px;
  background: #f0f0f0;
  border-radius: 4px;
  font-size: 12px;
  color: #666;
  border-left: 3px solid #2196F3;
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-shrink: 0;
}
</style>
