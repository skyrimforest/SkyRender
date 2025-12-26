<script setup>
import { ref } from 'vue'
import FactoryPlayerSSE from './components/FactoryPlayerSSE.vue'
</script>

<template>
  <div class="app-container">
    <!-- <header class="app-header">
      <h1>🏭 工厂可视化系统 - 实时动画</h1>
      <p class="subtitle">使用 Game Loop + Lerp 插值的平滑动画与 SSE 实时通信</p>
    </header> -->

    <main class="app-main">
      <FactoryPlayerSSE />
    </main>

    <footer class="app-footer">
      <p>© 2025 Factory Visualization System | Game Loop Animation powered by Vue 3 + Canvas API</p>
    </footer>
  </div>
</template>

<style scoped>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

.app-container {
  display: flex;
  flex-direction: column;
  width: 100vw;
  height: 100vh;
  background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
  font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
}

.app-header {
  padding: 30px 40px;
  background: rgba(0, 0, 0, 0.3);
  color: white;
  text-align: center;
  border-bottom: 2px solid rgba(255, 255, 255, 0.2);
}

.app-header h1 {
  font-size: 32px;
  font-weight: bold;
  margin-bottom: 10px;
  text-shadow: 2px 2px 4px rgba(0, 0, 0, 0.5);
}

.subtitle {
  font-size: 14px;
  opacity: 0.9;
}

.app-main {
  flex: 1;
  display: flex;
  padding: 20px 40px;
  overflow: hidden;
}

.app-footer {
  padding: 20px 40px;
  background: rgba(0, 0, 0, 0.3);
  color: white;
  text-align: center;
  font-size: 12px;
  border-top: 2px solid rgba(255, 255, 255, 0.2);
}
</style>
