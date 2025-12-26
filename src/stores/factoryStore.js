// src/stores/factoryStore.js
import { defineStore } from 'pinia';
import { computed, ref } from 'vue';

export const useFactoryStore = defineStore('factory', () => {
    // --- State (状态) ---
    const historyData = ref([]);      // 核心数据源：存储完整的状态序列
    const currentIndex = ref(0);      // 当前时间步索引
    const isPlaying = ref(false);     // 是否正在播放
    const playbackSpeed = ref(1000);  // 播放速度 (毫秒/步)

    // --- Getters (计算属性) ---

    // 总步数 (给进度条用)
    const totalSteps = computed(() => historyData.value.length);

    // 当前帧的详细状态数据 (给画布渲染用)
    const currentState = computed(() => {
        if (historyData.value.length === 0) return {};
        // 确保索引不越界
        const index = Math.min(currentIndex.value, historyData.value.length - 1);
        return historyData.value[index] || {};
    });

    // --- Actions (动作) ---

    // 1. 加载完整的历史数据 (通常用于回放录像)
    // data 格式: Array<FactoryState>
    function loadData(data) {
        isPlaying.value = false;
        historyData.value = data;
        currentIndex.value = 0;
    }

    // 2. 加载命令队列 (用于安全巡检等仿真案例)
    // queue 格式: Array<{ x, y, label, wait? }>
    // 逻辑：将简化的坐标队列，转换为标准的 historyData 格式
    function loadCommandQueue(queue) {
        isPlaying.value = false;

        if (!queue || queue.length === 0) {
            historyData.value = [];
            return;
        }

        // 转换逻辑：将每个 Step 包装成一个标准的 FactoryState
        // 注意：这里我们只更新 grid_state 中的 AGV 位置，其他机器状态保持默认
        // 如果需要更复杂的机器状态变化，可以在这里扩展
        const convertedHistory = queue.map((step, index) => {
            return {
                env_timeline: index + 1,
                label: step.label || `Step ${index + 1}`,
                // 构造 Grid State
                grid_state: {
                    // 假设只有一个 AGV，直接使用 step.x, step.y
                    positions_xy: [[step.x, step.y]],
                    is_active: [true]
                },
                // 保留 wait 信息供以后可能的逻辑使用
                _meta: { wait: step.wait || 0 }
            };
        });

        historyData.value = convertedHistory;
        currentIndex.value = 0;
    }

    // 切换播放/暂停
    function togglePlay() {
        if (historyData.value.length === 0) return;

        // 如果已经在最后一步，点击播放则重置到开始
        if (!isPlaying.value && currentIndex.value >= totalSteps.value - 1) {
            currentIndex.value = 0;
        }
        isPlaying.value = !isPlaying.value;
    }

    // 设置当前索引 (用于拖拽滑块)
    function setIndex(index) {
        let val = parseInt(index);
        if (isNaN(val)) val = 0;
        if (val < 0) val = 0;
        if (val >= totalSteps.value) val = totalSteps.value - 1;
        currentIndex.value = val;
    }

    // 前进一帧 (由 Visualization 组件在动画循环中调用)
    // 返回值: true = 成功进入下一帧; false = 已结束或暂停
    function nextStep() {
        // 如果暂停了，不再推进
        if (!isPlaying.value) return false;

        if (currentIndex.value < totalSteps.value - 1) {
            currentIndex.value++;
            return true;
        } else {
            isPlaying.value = false; // 播放结束
            return false;
        }
    }

    // 重置
    function reset() {
        isPlaying.value = false;
        currentIndex.value = 0;
    }

    return {
        // State
        historyData,
        currentIndex,
        isPlaying,
        playbackSpeed,

        // Getters
        totalSteps,
        currentState,

        // Actions
        loadData,
        loadCommandQueue, // 关键的新 Action
        togglePlay,
        setIndex,
        nextStep,
        reset
    };
});