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
  const numMachines = 5
  const numAGVs = 3
  
  for (let step = 0; step < numSteps; step++) {
    // 生成机器数据
    const machines = []
    const machineLocations = [
      [3, 2], [6, 3], [4, 5], [8, 4], [10, 2]
    ]
    const machineTypes = ['ASSEMBLY', 'TESTING', 'WELDING', 'PAINTING', 'STORAGE']
    const statuses = ['IDLE', 'WORKING', 'BROKEN', 'MAINTENANCE']
    
    for (let i = 0; i < numMachines; i++) {
      const statusIndex = (step + i) % statuses.length
      machines.push({
        id: `M${i + 1}`,
        type: machineTypes[i],
        status: statuses[statusIndex],
        location: machineLocations[i],
        name: `${machineTypes[i]}-${i + 1}`
      })
    }
    
    // 生成 AGV 位置
    const positions_xy = []
    for (let i = 0; i < numAGVs; i++) {
      const baseX = 2 + i * 3
      const noise = Math.sin(step / 10 + i) * 2
      positions_xy.push([
        Math.max(0, Math.min(12, baseX + noise)),
        Math.max(0, Math.min(12, 2 + Math.cos(step / 8 + i) * 3))
      ])
    }
    
    const is_active = [
      step % 30 < 20,
      step % 25 < 18,
      step % 40 < 30
    ]
    
    const finishes_xy = [[10, 10], [12, 8]]
    
    const active_transfers = []
    if (step % 5 < 3) {
      const fromIndex = Math.floor(step / 5) % numMachines
      const toIndex = (fromIndex + 1) % numMachines
      active_transfers.push({
        from_loc: machineLocations[fromIndex],
        to_loc: machineLocations[toIndex]
      })
      
      if (step % 7 < 4) {
        const fromIndex2 = (fromIndex + 2) % numMachines
        const toIndex2 = (fromIndex2 + 2) % numMachines
        active_transfers.push({
          from_loc: machineLocations[fromIndex2],
          to_loc: machineLocations[toIndex2]
        })
      }
    }
    
    history.push({
      grid_state: {
        positions_xy,
        finishes_xy,
        is_active
      },
      machines,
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
  height: 100%;
  overflow: hidden;
  padding: 12px;
  gap: 12px;
}

/* 右侧可视化区域 */
.visualization-section {
  flex: 1;
  display: flex;
  height: 100%;
  overflow: hidden;
  padding: 12px;
  gap: 12px;
}
</style>
