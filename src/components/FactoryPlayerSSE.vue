<template>
  <div class="factory-player-layout">
    <!-- 左侧：控制面板 -->
    <ControlPanel
      :currentIndex="currentIndex"
      :totalSteps="historyData.length"
      :currentState="currentState"
      :isPlaying="isPlaying"
      @update:currentIndex="currentIndex = $event"
      @toggle-play="togglePlayPause"
      @reset="resetPlayback"
    />

    <!-- 右侧：工厂可视化 -->
    <div class="visualization-section">
      <FactoryVisualization 
        :state="currentState" 
        :tileSize="40"
        enableSSE
        sseUrl="/api/stream-state"
      />
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import FactoryVisualization from './FactoryVisualization.vue'
import ControlPanel from './ControlPanel.vue'

// 生成模拟历史数据
const historyData = ref(generateHistoryData())

function generateHistoryData() {
  const history = []
  const numSteps = 50
  const numAGVs = 3
  
  // 导入新的拓扑配置 (zones, machines with size, waypoints)
  const topoConfig = {
    zones: [
      {
        id: "zone_pickup",
        name: "左侧隔离/取货区",
        area: { x: 1, y: 2, w: 3, h: 10 },
        type: "restricted",
        color: "rgba(238, 238, 238, 0.5)"
      }
    ],
    machines: [
      {
        id: "TABLE_1",
        name: "作业台 01",
        location: [8, 5],
        size: [2, 6]
      },
      {
        id: "TABLE_2",
        name: "作业台 02",
        location: [14, 5],
        size: [2, 6]
      }
    ],
    waypoints: {
      "T1_HEAD": { location: [8, 4], type: "dock", name: "T1-顶" },
      "T1_SIDE_U": { location: [7, 6], type: "dock", name: "T1-左上" },
      "T1_SIDE_L": { location: [7, 9], type: "dock", name: "T1-左下" },
      "T2_HEAD": { location: [14, 4], type: "dock", name: "T2-顶" },
      "T2_SIDE_U": { location: [13, 6], type: "dock", name: "T2-左上" },
      "T2_SIDE_L": { location: [13, 9], type: "dock", name: "T2-左下" }
    }
  }
  
  for (let step = 0; step < numSteps; step++) {
    // 使用新的拓扑配置生成机器状态
    const machines = topoConfig.machines.map((m, i) => ({
      ...m,
      status: (['IDLE', 'WORKING', 'BROKEN', 'MAINTENANCE'][step % 4 + i] % 4)
    }))
    
    // 生成 AGV 位置（在产线周围移动）
    const positions_xy = []
    for (let i = 0; i < numAGVs; i++) {
      const baseX = 5 + i * 4
      const noise = Math.sin(step / 10 + i) * 1.5
      positions_xy.push([
        Math.max(1, Math.min(18, baseX + noise)),
        Math.max(2, Math.min(12, 5 + Math.cos(step / 8 + i) * 2.5))
      ])
    }
    
    const is_active = [
      step % 30 < 20,
      step % 25 < 18,
      step % 40 < 30
    ]
    
    // 模拟任务转移 (在停靠点之间)
    const active_transfers = []
    if (step % 8 < 4) {
      const fromWaypoint = Object.values(topoConfig.waypoints)[step % 6]
      const toWaypoint = Object.values(topoConfig.waypoints)[(step + 3) % 6]
      active_transfers.push({
        from_loc: fromWaypoint.location,
        to_loc: toWaypoint.location
      })
    }
    
    history.push({
      zones: topoConfig.zones,
      machines,
      waypoints: topoConfig.waypoints,
      grid_state: {
        positions_xy,
        is_active
      },
      active_transfers,
      env_timeline: step
    })
  }
  
  return history
}

// 控制状态
const currentIndex = ref(0)
const isPlaying = ref(false)
let playbackInterval = null

const currentState = computed(() => {
  return historyData.value[currentIndex.value] || historyData.value[0]
})

const isAnimating = computed(() => isPlaying.value)
const animationMode = computed(() => isPlaying.value ? '游戏循环 + Lerp' : '等待中')

function togglePlayPause() {
  if (isPlaying.value) {
    pausePlayback()
  } else {
    startPlayback()
  }
}

function startPlayback() {
  isPlaying.value = true
  playbackInterval = setInterval(() => {
    if (currentIndex.value < historyData.value.length - 1) {
      currentIndex.value++
    } else {
      pausePlayback()
    }
  }, 500)
}

function pausePlayback() {
  isPlaying.value = false
  if (playbackInterval) {
    clearInterval(playbackInterval)
    playbackInterval = null
  }
}

function resetPlayback() {
  pausePlayback()
  currentIndex.value = 0
}
</script>

<style scoped>
.factory-player-layout {
  display: flex;
  width: 100%;
  height: 100%;
  background: #f5f5f5;
}

/* 左侧控制面板 */
.factory-player-layout > :first-child {
  width: 320px;
  min-width: 320px;
  max-width: 380px;
  height: 100%;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

/* 右侧可视化区域 */
.visualization-section {
  flex: 1;
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
  padding: 12px;
  gap: 12px;
}

.visualization-section > * {
  flex: 1;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
}
</style>
