// 这个文件包含增强的Canvas绘图函数

/**
 * 绘制区域 (Zones) - 最先绘制，在网格之上、机器之下
 */
function drawZonesEnhanced(ctx, state, props, animation) {
  if (!ctx) return;
  const zones = state.zones || [];
  const { baseGridSize } = props;

  zones.forEach((zone) => {
    const { area, color, type, name } = zone;
    if (!area) return;

    const x = area.x * baseGridSize;
    const y = area.y * baseGridSize;
    const w = area.w * baseGridSize;
    const h = area.h * baseGridSize;

    // 1. 绘制区域背景
    ctx.fillStyle = color || 'rgba(200, 200, 200, 0.3)';
    ctx.fillRect(x, y, w, h);

    // 2. 如果是受限区域，添加虚线边框和警告纹理
    if (type === 'restricted') {
      // 虚线边框
      ctx.strokeStyle = '#FF6F00';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 4]);
      ctx.strokeRect(x, y, w, h);
      ctx.setLineDash([]);

      // 警告斜线纹理
      ctx.strokeStyle = 'rgba(255, 111, 0, 0.2)';
      ctx.lineWidth = 1;
      const spacing = baseGridSize * 0.6;
      for (let i = -h; i < w; i += spacing) {
        ctx.beginPath();
        ctx.moveTo(x + i, y);
        ctx.lineTo(x + i + h, y + h);
        ctx.stroke();
      }
    }

    // 3. 在区域中心绘制区域名称（竖排或自动换行以适应狭长区域）
    if (name) {
      const centerX = x + w / 2;
      const centerY = y + h / 2;
      const padding = baseGridSize * 0.3;
      const maxWidth = w - padding * 2;

      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.font = `bold ${baseGridSize * 0.28}px Arial`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      // 如果宽度很窄（狭长区域），竖排显示
      if (maxWidth < baseGridSize * 1.5) {
        // 竖排显示，每个字一行
        const charHeight = baseGridSize * 0.35;
        const totalHeight = name.length * charHeight;
        const startY = centerY - totalHeight / 2;

        for (let i = 0; i < name.length; i++) {
          ctx.fillText(name[i], centerX, startY + i * charHeight);
        }
      } else {
        // 正常水平显示
        ctx.fillText(name, centerX, centerY);
      }
      ctx.restore();
    }
  });
}

/**
 * 绘制机器 - 支持长条形工作台，金属质感边框，呼吸效果
 */
function drawMachinesEnhanced(ctx, time, state, props, MachineStatus) {
  if (!ctx) return;
  if (!state.machines) return;

  const machines = Array.isArray(state.machines) ? state.machines : Object.values(state.machines);
  const { baseGridSize } = props;

  machines.forEach((machine) => {
    const [gx, gy] = machine.location || [0, 0];
    
    // 支持可变大小的机器 (size: [width, height])
    const [machineWidth, machineHeight] = machine.size || [1, 1];
    const width = machineWidth * baseGridSize * 0.95;
    const height = machineHeight * baseGridSize * 0.95;
    const x = gx * baseGridSize + (baseGridSize * machineWidth - width) / 2;
    const y = gy * baseGridSize + (baseGridSize * machineHeight - height) / 2;

    // 状态颜色
    const colors = {
      [MachineStatus.IDLE]: '#A5D6A7',      // 浅绿
      [MachineStatus.WORKING]: '#2196F3',   // 深蓝
      [MachineStatus.BROKEN]: '#F44336',    // 红色
      [MachineStatus.MAINTENANCE]: '#FFC107' // 琥珀
    };
    const baseColor = colors[machine.status] || '#9E9E9E';

    // === 视觉增强：呼吸效果和内发光 ===
    let glowAlpha = 0;
    if (machine.status === MachineStatus.WORKING) {
      const breath = (Math.sin(time / 300) + 1) / 2; // 0 ~ 1
      glowAlpha = breath * 0.4;
    }

    // 绘制呼吸辉光背景
    if (glowAlpha > 0) {
      ctx.save();
      ctx.fillStyle = baseColor;
      ctx.globalAlpha = glowAlpha;
      ctx.shadowColor = baseColor;
      ctx.shadowBlur = 15;
      ctx.fillRect(x - 3, y - 3, width + 6, height + 6);
      ctx.restore();
    }

    // === 绘制长条形工作台 - 金属质感 ===
    ctx.globalAlpha = 1.0;

    // 1. 深色背景（金属基础）
    ctx.fillStyle = '#424242';
    ctx.fillRect(x, y, width, height);

    // 2. 主色调填充（使用状态颜色）
    ctx.fillStyle = baseColor;
    ctx.fillRect(x + 2, y + 2, width - 4, height - 4);

    // 3. 金属高光边（上边的亮边）
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + 2, y + 2);
    ctx.lineTo(x + width - 2, y + 2);
    ctx.stroke();

    // 4. 深色阴影边（下边的暗边）
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x + 2, y + height - 2);
    ctx.lineTo(x + width - 2, y + height - 2);
    ctx.stroke();

    // 5. 外边框
    ctx.strokeStyle = '#1A1A1A';
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, width, height);

    // === 在长条中心绘制机器名称 ===
    ctx.globalAlpha = 1.0;
    ctx.font = `bold ${baseGridSize * 0.24}px Arial`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const machineLabel = machine.name || machine.id || '机器';
    
    // 绘制文字阴影（提升可读性）
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillText(machineLabel, x + width / 2 + 1, y + height / 2 + 1);
    
    // 绘制主文字
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(machineLabel, x + width / 2, y + height / 2);
  });
}

/**
 * 绘制停靠点 (Waypoints) - 小圆形标记，颜色区分
 */
function drawWaypointsEnhanced(ctx, state, props) {
  if (!ctx) return;
  const waypoints = state.waypoints || {};
  const { baseGridSize } = props;

  Object.entries(waypoints).forEach(([key, waypoint]) => {
    if (!waypoint.location) return;

    const [gx, gy] = waypoint.location;
    const cx = gx * baseGridSize + baseGridSize / 2;
    const cy = gy * baseGridSize + baseGridSize / 2;
    const radius = baseGridSize * 0.15; // 比 AGV 小的圆形标记

    // 颜色区分：dock 类型（交互点）用深蓝色，普通 node 用灰色
    const typeColors = {
      dock: '#1A237E',      // 深蓝色 - 交互点
      charge: '#0277BD',    // 中蓝色 - 充电点
      buffer: '#616161'     // 深灰色 - 缓冲点
    };
    const color = typeColors[waypoint.type] || '#757575';

    // === 绘制停靠点圆形标记 ===
    ctx.globalAlpha = 1.0;

    // 1. 外围光晕
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.15;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 2.5, 0, Math.PI * 2);
    ctx.fill();

    // 2. 主圆形
    ctx.globalAlpha = 1.0;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();

    // 3. 白色边框
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 4. 中心点
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.35, 0, Math.PI * 2);
    ctx.fill();

    // === 极小字体标注调试标签 ===
    ctx.globalAlpha = 1.0;
    ctx.fillStyle = color;
    ctx.font = `bold ${baseGridSize * 0.12}px Arial`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    
    // 标签放在圆形上方
    const label = waypoint.name || key;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';
    ctx.shadowBlur = 2;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 1;
    ctx.fillText(label, cx, cy - radius - 8);
    ctx.shadowColor = 'transparent';
  });
}

export { drawZonesEnhanced, drawMachinesEnhanced, drawWaypointsEnhanced };
