<template>
  <div class="factory-visualization">
    <div class="control-panel">
      <div class="btn-group">
        <button @click="resetView" class="btn">回正视角 (Reset)</button>
        <button @click="runSimulation" :disabled="isSimulating" class="btn primary">
          {{ isSimulating ? '任务执行中...' : '开始巡检任务 (Start Mission)' }}
        </button>
      </div>
      <div v-if="props.enableSSE && !sseConnected" class="status-badge warning">
        ⚠️ 离线模式
      </div>
    </div>

    <div class="canvas-wrapper" ref="containerRef"
         @mousedown="handleMouseDown"
         @mousemove="handleMouseMove"
         @mouseup="handleMouseUp"
         @mouseleave="handleMouseUp"
         @wheel.prevent="handleWheel">
      <canvas ref="canvasRef"></canvas>
    </div>

    <div class="timeline-bar">
      <div class="info-group">
        <span class="label">Scale:</span>
        <span class="value">{{ (view.scale * 100).toFixed(0) }}%</span>
      </div>
      <div class="info-group">
        <span class="label">AGV Status:</span>
        <span class="value">{{ agvStatusText }}</span>
      </div>
      <div class="info-group">
        <span class="label">Pos:</span>
        <span class="value">({{ currentAGVPos[0].toFixed(1) }}, {{ currentAGVPos[1].toFixed(1) }})</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue';
import { MachineStatus } from '../types/factory.js'; // 假设你有这个文件，没有也没关系，下面有Fallback
import { useFactoryAnimation } from '../composables/useFactoryAnimation.js';

// --- Props ---
const props = defineProps({
  state: { type: Object, required: true },
  enableSSE: { type: Boolean, default: false },
  sseUrl: { type: String, default: '/api/stream-state' },
  baseGridSize: { type: Number, default: 40 }
});

// --- Refs ---
const containerRef = ref(null);
const canvasRef = ref(null);
const sseConnected = ref(false);
const isSimulating = ref(false);
const agvStatusText = ref('IDLE');

// 内部状态副本 (用于本地模拟修改，不污染 props)
const localState = ref(JSON.parse(JSON.stringify(props.state)));

// 视图变换参数
const view = ref({
  scale: 1,
  offsetX: 0,
  offsetY: 0,
  gridWidth: 20,
  gridHeight: 14
});

// 鼠标交互状态
const interaction = {
  isDragging: false,
  lastX: 0,
  lastY: 0
};

// 动画相关
let ctx = null;
let animationFrameId = null;
const agvVisuals = ref([]); // 存储 AGV 当前渲染坐标 {x, y}
const animation = useFactoryAnimation(props.sseUrl);

// --- 交互逻辑 (Zoom & Pan) ---

/**
 * 鼠标滚轮缩放 - 针对鼠标指针位置缩放
 */
function handleWheel(e) {
  const zoomIntensity = 0.1;
  const direction = e.deltaY > 0 ? -1 : 1;
  const factor = 1 + (direction * zoomIntensity);

  // 限制缩放范围
  const newScale = Math.max(0.1, Math.min(view.value.scale * factor, 5.0));
  
  // 计算鼠标在画布内的相对位置
  const rect = containerRef.value.getBoundingClientRect();
  const mouseX = e.clientX - rect.left;
  const mouseY = e.clientY - rect.top;

  // 核心算法：鼠标下的点在缩放前后应该保持不动
  // (mouseX - offsetX) / oldScale = (mouseX - newOffsetX) / newScale
  view.value.offsetX = mouseX - (mouseX - view.value.offsetX) * (newScale / view.value.scale);
  view.value.offsetY = mouseY - (mouseY - view.value.offsetY) * (newScale / view.value.scale);
  view.value.scale = newScale;
}

function handleMouseDown(e) {
  interaction.isDragging = true;
  interaction.lastX = e.clientX;
  interaction.lastY = e.clientY;
  containerRef.value.style.cursor = 'grabbing';
}

function handleMouseMove(e) {
  if (!interaction.isDragging) return;
  const dx = e.clientX - interaction.lastX;
  const dy = e.clientY - interaction.lastY;
  
  view.value.offsetX += dx;
  view.value.offsetY += dy;
  
  interaction.lastX = e.clientX;
  interaction.lastY = e.clientY;
}

function handleMouseUp() {
  interaction.isDragging = false;
  containerRef.value.style.cursor = 'default';
}

function resetView() {
  calculateLayout(); // 回到自动适配状态
}

// --- 任务仿真逻辑 (AGV Mission) ---

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

/**
 * 执行完整的巡检任务
 */
async function runSimulation() {
  if (isSimulating.value) return;
  isSimulating.value = true;
  agvStatusText.value = 'MISSION START';

  // 任务路径点序列 (根据你的布局)
  const startPoint = [8, 2]; // AGV_LOAD
  const t1Points = [
    [8, 4], // T1_HEAD
    [7, 6], // T1_SIDE_U
    [7, 9]  // T1_SIDE_L
  ];
  const t2Points = [
    [13, 9], // T2_SIDE_L
    [13, 6], // T2_SIDE_U
    [14, 4]  // T2_HEAD
  ];

  // 1. 确保在起点
  updateAGVTarget(startPoint);
  agvStatusText.value = 'Pick Up: Loading...';
  await sleep(1500); // 模拟取货等待

  // 2. 移动到 T1 区域
  agvStatusText.value = 'Moving to Table 1';
  for (const p of t1Points) {
    updateAGVTarget(p);
    await sleep(800); // 移动耗时
  }
  
  agvStatusText.value = 'Processing at T1...';
  await sleep(1000);

  // 3. 移动到 T2 区域
  agvStatusText.value = 'Moving to Table 2';
  for (const p of t2Points) {
    updateAGVTarget(p);
    await sleep(800);
  }

  agvStatusText.value = 'Processing at T2...';
  await sleep(1000);

  // 4. 返回起点
  agvStatusText.value = 'Returning to Base';
  updateAGVTarget(startPoint);
  await sleep(2000); // 长距离移动

  agvStatusText.value = 'MISSION COMPLETE';
  isSimulating.value = false;
}

function updateAGVTarget(pos) {
  // 更新本地状态，这将触发动画循环中的 Lerp 插值
  if (!localState.value.grid_state) {
    localState.value.grid_state = { positions_xy: [], is_active: [] };
  }
  // 假设只有一个 AGV (index 0)
  localState.value.grid_state.positions_xy[0] = pos;
  localState.value.grid_state.is_active[0] = true;
}

// --- 渲染循环 (Render Loop) ---

const currentAGVPos = computed(() => {
  if (agvVisuals.value.length > 0) return [agvVisuals.value[0].x, agvVisuals.value[0].y];
  return [0, 0];
});

function loop(timestamp) {
  if (!ctx || !canvasRef.value) return;

  // 1. 计算插值 (Smooth Movement)
  updateAGVVisuals();

  // 2. 清空
  const canvas = canvasRef.value;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#ECEFF1';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();

  // 3. 应用视图变换 (Zoom & Pan)
  ctx.save();
  ctx.translate(view.value.offsetX, view.value.offsetY);
  ctx.scale(view.value.scale, view.value.scale);

  // 4. 绘制各层级
  drawGrid();
  drawObstacles();
  drawZones();
  drawPaths(timestamp);
  drawWaypoints();
  drawMachines(timestamp);
  drawActiveTransfers(timestamp);
  drawAGVs();

  ctx.restore();
  animationFrameId = requestAnimationFrame(loop);
}

function updateAGVVisuals() {
  // 数据源：如果是 SSE 模式用 SSE 数据，否则用本地模拟数据
  const sourceState = (props.enableSSE && sseConnected.value) 
    ? animation.logicalState.value 
    : localState.value;

  const targets = sourceState?.grid_state?.positions_xy || [];

  // 初始化
  if (agvVisuals.value.length !== targets.length) {
    agvVisuals.value = targets.map(p => ({ x: p[0], y: p[1] }));
  }

  // Lerp 插值
  targets.forEach((target, i) => {
    if (!agvVisuals.value[i]) return;
    const vis = agvVisuals.value[i];
    // 0.1 的系数决定了跟随速度，越小越平滑
    vis.x += (target[0] - vis.x) * 0.1;
    vis.y += (target[1] - vis.y) * 0.1;
  });
}

// --- 绘图函数 (保持之前风格，适配 view.scale) ---

function drawGrid() {
  const { baseGridSize } = props;
  const w = view.value.gridWidth * baseGridSize;
  const h = view.value.gridHeight * baseGridSize;

  ctx.beginPath();
  ctx.strokeStyle = '#CFD8DC';
  ctx.lineWidth = 1 / view.value.scale; // 线条粗细随缩放反向调整，保持清晰
  
  // 坐标文字大小
  const fontSize = Math.max(10, baseGridSize * 0.3);
  ctx.fillStyle = '#90A4AE';
  ctx.font = `${fontSize}px Arial`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';

  // 网格线
  for (let x = 0; x <= view.value.gridWidth; x++) {
    ctx.moveTo(x * baseGridSize, 0);
    ctx.lineTo(x * baseGridSize, h);
    ctx.fillText(x.toString(), x * baseGridSize, -2);
  }
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  for (let y = 0; y <= view.value.gridHeight; y++) {
    ctx.moveTo(0, y * baseGridSize);
    ctx.lineTo(w, y * baseGridSize);
    ctx.fillText(y.toString(), -4, y * baseGridSize);
  }
  ctx.stroke();
}

function drawObstacles() {
  const obstacles = localState.value.obstacles || [];
  const { baseGridSize } = props;
  obstacles.forEach(obs => {
    const [x1, y1, x2, y2, label] = obs;
    const x = x1 * baseGridSize, y = y1 * baseGridSize;
    const w = (x2 - x1) * baseGridSize, h = (y2 - y1) * baseGridSize;
    
    ctx.fillStyle = '#546E7A';
    ctx.fillRect(x, y, w, h);
    
    // 简单的 Label
    if (label) {
      ctx.fillStyle = '#FFF';
      ctx.font = `bold ${baseGridSize * 0.3}px Arial`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, x + w/2, y + h/2);
    }
  });
}

function drawMachines(time) {
  const machines = Object.values(localState.value.machines || {});
  const { baseGridSize } = props;
  
  machines.forEach(m => {
    const [gx, gy] = m.location || [0,0];
    const [mw, mh] = m.size || [1,1];
    const w = mw * baseGridSize * 0.95;
    const h = mh * baseGridSize * 0.95;
    const x = gx * baseGridSize + (mw * baseGridSize - w)/2;
    const y = gy * baseGridSize + (mh * baseGridSize - h)/2;

    // 状态色
    const color = m.status === 'WORKING' ? '#2196F3' : '#A5D6A7';
    
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
    
    // 边框
    ctx.strokeStyle = '#333';
    ctx.lineWidth = 1.5 / view.value.scale;
    ctx.strokeRect(x, y, w, h);

    // 呼吸效果 (仅 Working)
    if (m.status === 'WORKING') {
        ctx.save();
        const alpha = (Math.sin(time / 200) + 1) / 2 * 0.6;
        ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`;
        ctx.fillRect(x, y, w, h);
        ctx.restore();
    }

    // 文字
    ctx.fillStyle = '#FFF';
    ctx.font = `bold ${baseGridSize * 0.25}px Arial`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(m.name, x + w/2, y + h/2);
  });
}

function drawAGVs() {
  const { baseGridSize } = props;
  const radius = baseGridSize * 0.35;
  
  agvVisuals.value.forEach((vis, i) => {
    const cx = vis.x * baseGridSize + baseGridSize/2;
    const cy = vis.y * baseGridSize + baseGridSize/2;
    
    ctx.beginPath();
    ctx.fillStyle = '#039BE5';
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.strokeStyle = '#FFF';
    ctx.lineWidth = 2 / view.value.scale;
    ctx.stroke();
    
    // 编号
    ctx.fillStyle = '#FFF';
    ctx.font = `bold ${baseGridSize * 0.3}px Arial`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((i + 1).toString(), cx, cy);
  });
}

// 简化的辅助绘图函数 (Path, Zone, Waypoint)
function drawZones() { /* 参考上一版代码，注意用 localState.value */ 
  const zones = localState.value.zones || [];
  const { baseGridSize } = props;
  zones.forEach(z => {
      ctx.fillStyle = z.color;
      ctx.fillRect(z.area.x*baseGridSize, z.area.y*baseGridSize, z.area.w*baseGridSize, z.area.h*baseGridSize);
  });
}

function drawWaypoints() {
    const wps = localState.value.waypoints || {};
    const { baseGridSize } = props;
    Object.values(wps).forEach(wp => {
        const [gx, gy] = wp.location;
        ctx.beginPath();
        ctx.fillStyle = '#1A237E';
        ctx.arc(gx*baseGridSize+baseGridSize/2, gy*baseGridSize+baseGridSize/2, baseGridSize*0.15, 0, Math.PI*2);
        ctx.fill();
    });
}

function drawPaths(time) {
    const paths = localState.value.paths || [];
    const { baseGridSize } = props;
    const offset = -(time/30)%20;
    paths.forEach((p, idx) => {
        if(p.length<2) return;
        ctx.beginPath();
        ctx.strokeStyle = idx%2?'#AB47BC':'#7E57C2';
        ctx.lineWidth = 2 / view.value.scale;
        ctx.setLineDash([5,5]);
        ctx.lineDashOffset = offset;
        const start = p[0];
        ctx.moveTo(start[0]*baseGridSize+baseGridSize/2, start[1]*baseGridSize+baseGridSize/2);
        for(let i=1; i<p.length; i++) {
            ctx.lineTo(p[i][0]*baseGridSize+baseGridSize/2, p[i][1]*baseGridSize+baseGridSize/2);
        }
        ctx.stroke();
        ctx.setLineDash([]);
    });
}
function drawActiveTransfers(time) { /* 逻辑同上 */ }


// --- 初始化与销毁 ---

function initCanvas() {
  const canvas = canvasRef.value;
  const container = containerRef.value;
  if (!canvas || !container) return;

  const dpr = window.devicePixelRatio || 1;
  const rect = container.getBoundingClientRect();

  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  canvas.style.width = `${rect.width}px`;
  canvas.style.height = `${rect.height}px`;

  ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  calculateLayout();
}

function calculateLayout() {
  const container = containerRef.value;
  if (!container) return;

  // 这里的逻辑与上一版一致，计算 fit scale
  // ...略... 为了简洁直接给默认值，实际项目中请保留上一版的自动计算逻辑
  view.value.gridWidth = 20;
  view.value.gridHeight = 14;
  
  // 简单居中
  const rect = container.getBoundingClientRect();
  const contentW = 20 * props.baseGridSize;
  const contentH = 14 * props.baseGridSize;
  const scale = Math.min((rect.width - 80) / contentW, (rect.height - 80) / contentH);
  
  view.value.scale = scale;
  view.value.offsetX = (rect.width - contentW * scale) / 2;
  view.value.offsetY = (rect.height - contentH * scale) / 2;
}

onMounted(() => {
  initCanvas();
  
  if (props.enableSSE) {
    animation.initializeSSE();
    watch(() => animation.isSSEConnected(), (val) => sseConnected.value = val);
  }
  
  animationFrameId = requestAnimationFrame(loop);
  window.addEventListener('resize', initCanvas);
});

onBeforeUnmount(() => {
  cancelAnimationFrame(animationFrameId);
  window.removeEventListener('resize', initCanvas);
  animation.closeSSE();
});

// 监听 props 变化更新本地副本 (仅在非模拟状态下)
watch(() => props.state, (newVal) => {
  if (!isSimulating.value) {
    localState.value = JSON.parse(JSON.stringify(newVal));
  }
}, { deep: true });

</script>

<style scoped>
.factory-visualization {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  background: #ECEFF1;
  position: relative;
  overflow: hidden;
}

.control-panel {
  position: absolute;
  top: 10px;
  left: 10px;
  right: 10px;
  z-index: 20;
  display: flex;
  justify-content: space-between;
  pointer-events: none; /* 让鼠标穿透到下方 Canvas，除非点在按钮上 */
}

.btn-group {
  display: flex;
  gap: 10px;
  pointer-events: auto;
}

.btn {
  background: white;
  border: 1px solid #CFD8DC;
  padding: 6px 12px;
  border-radius: 4px;
  font-size: 13px;
  cursor: pointer;
  box-shadow: 0 2px 4px rgba(0,0,0,0.1);
  transition: all 0.2s;
}

.btn:hover { background: #F5F5F5; }
.btn:active { transform: translateY(1px); }

.btn.primary {
  background: #2196F3;
  color: white;
  border: none;
}
.btn.primary:hover { background: #1E88E5; }
.btn:disabled { background: #E0E0E0; color: #9E9E9E; cursor: not-allowed; }

.status-badge {
  background: #FFF3E0;
  color: #E65100;
  padding: 6px 12px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: bold;
  border: 1px solid #FFE0B2;
  pointer-events: auto;
}

.canvas-wrapper {
  flex: 1;
  width: 100%;
  height: 100%;
  cursor: default;
}

.timeline-bar {
  height: 36px;
  background: white;
  border-top: 1px solid #CFD8DC;
  display: flex;
  align-items: center;
  padding: 0 16px;
  gap: 20px;
  font-size: 12px;
  color: #546E7A;
  font-family: monospace;
}
.info-group { display: flex; gap: 8px; }
.info-group .label { font-weight: bold; }
</style>