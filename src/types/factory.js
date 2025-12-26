/**
 * Factory Visualization Data Structure Documentation
 * 
 * 后端返回的数据结构示例：
 * {
 *   grid_state: {
 *     positions_xy: [[x1, y1], [x2, y2], ...],  // AGV 位置列表
 *     finishes_xy: [[fx1, fy1], [fx2, fy2], ...], // 终点坐标列表
 *     is_active: [true, false, ...] 或 true      // AGV 是否激活
 *   },
 *   machines: [
 *     {
 *       id: 'machine-1',
 *       type: 'ASSEMBLY',
 *       status: 'IDLE' | 'WORKING' | 'BROKEN' | 'MAINTENANCE',
 *       location: [x, y],
 *       name: 'Assembly Unit 1'
 *     },
 *     ...
 *   ],
 *   env_timeline: 42  // 当前时间步
 * }
 */

// 机器状态类型
export const MachineStatus = {
  IDLE: 'IDLE',
  WORKING: 'WORKING',
  BROKEN: 'BROKEN',
  MAINTENANCE: 'MAINTENANCE'
};

// 机器类型
export const MachineType = {
  ASSEMBLY: 'ASSEMBLY',
  WELDING: 'WELDING',
  PAINTING: 'PAINTING',
  TESTING: 'TESTING',
  STORAGE: 'STORAGE',
  LOADER: 'LOADER'
};
