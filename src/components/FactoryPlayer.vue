<template>
  <div class="factory-player">
    <!-- 可视化组件 -->
    <FactoryVisualization :state="currentState" :tileSize="40" />

    <!-- 控制栏 -->
    <div class="control-panel">
      <div class="control-left">
        <button 
          class="play-btn" 
          :class="{ playing: isPlaying }"
          @click="togglePlayPause"
        >
          {{ isPlaying ? '⏸ 暂停' : '▶ 播放' }}
        </button>

        <div class="slider-container">
          <input
            v-model.number="currentIndex"
            type="range"
            :min="0"
            :max="historyData.length - 1"
            class="timeline-slider"
          />
        </div>
      </div>

      <div class="control-right">
        <span class="timeline-display">
          时间步: <strong>{{ currentState.env_timeline }}</strong>
          <span class="step-info">( {{ currentIndex + 1 }} / {{ historyData.length }} )</span>
        </span>
        <button class="reset-btn" @click="resetPlayback">
          ↻ 重置
        </button>
      </div>
    </div>

    <!-- 信息面板 -->
    <div class="info-panel">
      <div class="info-item">
        <span class="label">活跃AGV:</span>
        <span class="value">{{ activeAGVCount }} / {{ totalAGVCount }}</span>
      </div>
      <div class="info-item">
        <span class="label">工作中的机器:</span>
        <span class="value">{{ workingMachineCount }}</span>
      </div>
      <div class="info-item">
        <span class="label">故障机器:</span>
        <span class="value" :style="{ color: brokenMachineCount > 0 ? '#F44336' : '#4CAF50' }">
          {{ brokenMachineCount }}
        </span>
      </div>
      <div class="info-item">
        <span class="label">活跃任务:</span>
        <span class="value">{{ activeTransferCount }}</span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, watch, onBeforeUnmount } from 'vue'
import FactoryVisualization from './FactoryVisualization.vue'

// Props
const props = defineProps({
  historyData: {
    type: Array,
    required: true,
    // 包含多个 FactoryState 对象的数组
  }
})

// State
const currentIndex = ref(0)
const isPlaying = ref(false)
let playbackInterval = null

// 计算属性
const currentState = computed(() => {
  if (props.historyData && props.historyData.length > 0) {
    return props.historyData[currentIndex.value] || props.historyData[0]
  }
  return {}
})

const totalAGVCount = computed(() => {
  return currentState.value?.grid_state?.positions_xy?.length || 0
})

const activeAGVCount = computed(() => {
  const { grid_state } = currentState.value
  if (!grid_state) return 0
  const { is_active } = grid_state
  if (Array.isArray(is_active)) {
    return is_active.filter(Boolean).length
  }
  return is_active ? totalAGVCount.value : 0
})

const workingMachineCount = computed(() => {
  const machines = currentState.value?.machines || []
  const machineList = Array.isArray(machines) ? machines : Object.values(machines)
  return machineList.filter(m => m.status === 'WORKING').length
})

const brokenMachineCount = computed(() => {
  const machines = currentState.value?.machines || []
  const machineList = Array.isArray(machines) ? machines : Object.values(machines)
  return machineList.filter(m => m.status === 'BROKEN').length
})

const activeTransferCount = computed(() => {
  return currentState.value?.active_transfers?.length || 0
})

// 方法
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
    if (currentIndex.value < props.historyData.length - 1) {
      currentIndex.value++
    } else {
      // 到达末尾，自动停止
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

// 监听 currentIndex 变化，如果手动调整滑块则暂停播放
watch(currentIndex, () => {
  // 如果用户手动拖动滑块，则暂停自动播放
  // (这会在拖动时触发，但用户松开时播放继续)
})

// 清理
onBeforeUnmount(() => {
  pausePlayback()
})
</script>

<style scoped>
.factory-player {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  background: #f5f5f5;
  gap: 10px;
}

/* 控制栏 */
.control-panel {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 15px 20px;
  background: white;
  border: 1px solid #ddd;
  border-radius: 4px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.control-left {
  display: flex;
  align-items: center;
  gap: 15px;
  flex: 1;
}

.control-right {
  display: flex;
  align-items: center;
  gap: 20px;
}

/* 播放按钮 */
.play-btn {
  padding: 8px 16px;
  font-size: 14px;
  font-weight: bold;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  color: white;
  border: none;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.3s ease;
  min-width: 100px;
}

.play-btn:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 8px rgba(102, 126, 234, 0.4);
}

.play-btn.playing {
  background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
}

.reset-btn {
  padding: 8px 12px;
  font-size: 14px;
  background: #f0f0f0;
  color: #333;
  border: 1px solid #ddd;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.3s ease;
}

.reset-btn:hover {
  background: #e0e0e0;
  border-color: #bbb;
}

/* 滑块容器 */
.slider-container {
  flex: 1;
  min-width: 300px;
}

.timeline-slider {
  width: 100%;
  height: 6px;
  border-radius: 3px;
  background: linear-gradient(to right, #ddd, #ccc);
  outline: none;
  -webkit-appearance: none;
  appearance: none;
  cursor: pointer;
}

.timeline-slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(102, 126, 234, 0.4);
  transition: all 0.2s ease;
}

.timeline-slider::-webkit-slider-thumb:hover {
  width: 24px;
  height: 24px;
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.6);
}

.timeline-slider::-moz-range-thumb {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  cursor: pointer;
  border: none;
  box-shadow: 0 2px 6px rgba(102, 126, 234, 0.4);
  transition: all 0.2s ease;
}

.timeline-slider::-moz-range-thumb:hover {
  width: 24px;
  height: 24px;
  box-shadow: 0 4px 12px rgba(102, 126, 234, 0.6);
}

/* 时间步显示 */
.timeline-display {
  font-size: 14px;
  color: #333;
  font-weight: 500;
}

.timeline-display strong {
  color: #667eea;
  font-size: 16px;
  font-weight: bold;
}

.step-info {
  font-size: 12px;
  color: #999;
  margin-left: 8px;
}

/* 信息面板 */
.info-panel {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 12px;
  padding: 12px 20px;
  background: white;
  border: 1px solid #ddd;
  border-radius: 4px;
}

.info-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  background: #f9f9f9;
  border-radius: 4px;
  border-left: 3px solid #667eea;
}

.info-item .label {
  font-size: 12px;
  color: #666;
  font-weight: 500;
}

.info-item .value {
  font-size: 16px;
  font-weight: bold;
  color: #333;
  margin-left: 10px;
}

@media (max-width: 768px) {
  .control-panel {
    flex-direction: column;
    gap: 12px;
  }

  .control-left,
  .control-right {
    width: 100%;
    justify-content: space-between;
  }

  .info-panel {
    grid-template-columns: repeat(2, 1fr);
  }
}
</style>
