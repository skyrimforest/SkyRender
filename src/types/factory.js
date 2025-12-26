/**
 * Factory Visualization Data Structure Documentation
 * 
 * 后端返回的数据结构示例（新拓扑）：
 * {
 *   zones: [
 *     {
 *       id: 'zone_id',
 *       name: '区域名称',
 *       area: { x: 1, y: 2, w: 3, h: 10 },
 *       type: 'restricted' | 'buffer' | 'storage',
 *       color: 'rgba(238, 238, 238, 0.5)'
 *     }
 *   ],
 *   machines: [
 *     {
 *       id: 'TABLE_1',
 *       name: '作业台 01',
 *       status: 'IDLE' | 'WORKING' | 'BROKEN' | 'MAINTENANCE',
 *       location: [x, y],
 *       size: [width, height]  // 可变大小
 *     }
 *   ],
 *   waypoints: {
 *     'T1_HEAD': {
 *       location: [x, y],
 *       type: 'dock' | 'charge' | 'buffer',
 *       name: '停靠点名称'
 *     }
 *   },
 *   grid_state: {
 *     positions_xy: [[x1, y1], [x2, y2], ...],  // AGV 位置列表
 *     is_active: [true, false, ...]              // AGV 是否激活
 *   },
 *   active_transfers: [
 *     {
 *       from_loc: [x1, y1],
 *       to_loc: [x2, y2]
 *     }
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

// 区域类型
export const ZoneType = {
  RESTRICTED: 'restricted',
  BUFFER: 'buffer',
  STORAGE: 'storage'
};

// 停靠点类型
export const WaypointType = {
  DOCK: 'dock',
  CHARGE: 'charge',
  BUFFER: 'buffer'
};
