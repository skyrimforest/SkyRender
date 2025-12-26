#!/usr/bin/env python3
"""
简易 SSE 服务器示例
提供实时工厂状态数据流

安装依赖:
  pip install flask flask-cors

运行:
  python backend_sse_example.py

访问:
  http://localhost:5000/api/stream-state
"""

from flask import Flask, Response
from flask_cors import CORS
import json
import time
import math
import random

app = Flask(__name__)
CORS(app)

# 全局状态
class FactoryState:
    def __init__(self):
        self.env_timeline = 0
        self.num_agvs = 3
        self.num_machines = 5
        
        # 机器位置（固定）
        self.machine_locations = [
            [3, 2], [6, 3], [4, 5], [8, 4], [10, 2]
        ]
        self.machine_types = ['ASSEMBLY', 'TESTING', 'WELDING', 'PAINTING', 'STORAGE']
        self.machine_names = ['Assembly-1', 'Test-1', 'Weld-1', 'Paint-1', 'Store-1']
    
    def get_state(self):
        """生成当前时间步的工厂状态"""
        
        # 生成 AGV 位置（模拟运动）
        positions_xy = []
        for i in range(self.num_agvs):
            base_x = 2 + i * 3
            noise = math.sin(self.env_timeline / 10 + i) * 2
            x = max(0, min(12, base_x + noise))
            y = max(0, min(12, 2 + math.cos(self.env_timeline / 8 + i) * 3))
            positions_xy.append([round(x, 2), round(y, 2)])  # 保留小数，用于平滑插值
        
        # AGV 激活状态
        is_active = [
            self.env_timeline % 30 < 20,
            self.env_timeline % 25 < 18,
            self.env_timeline % 40 < 30
        ]
        
        # 终点
        finishes_xy = [[10, 10], [12, 8]]
        
        # 生成机器状态
        machines = []
        statuses = ['IDLE', 'WORKING', 'BROKEN', 'MAINTENANCE']
        for i in range(self.num_machines):
            status_idx = (self.env_timeline + i) % len(statuses)
            machines.append({
                'id': f'M{i+1}',
                'type': self.machine_types[i],
                'status': statuses[status_idx],
                'location': self.machine_locations[i],
                'name': self.machine_names[i]
            })
        
        # 活跃的任务流
        active_transfers = []
        if self.env_timeline % 5 < 3:
            from_idx = (self.env_timeline // 5) % self.num_machines
            to_idx = (from_idx + 1) % self.num_machines
            active_transfers.append({
                'from_loc': self.machine_locations[from_idx],
                'to_loc': self.machine_locations[to_idx]
            })
            
            if self.env_timeline % 7 < 4:
                from_idx2 = (from_idx + 2) % self.num_machines
                to_idx2 = (from_idx2 + 2) % self.num_machines
                active_transfers.append({
                    'from_loc': self.machine_locations[from_idx2],
                    'to_loc': self.machine_locations[to_idx2]
                })
        
        state = {
            'grid_state': {
                'positions_xy': positions_xy,
                'finishes_xy': finishes_xy,
                'is_active': is_active
            },
            'machines': machines,
            'active_transfers': active_transfers,
            'env_timeline': self.env_timeline
        }
        
        self.env_timeline += 1
        return state


factory_state = FactoryState()


@app.route('/api/stream-state')
def stream_state():
    """SSE 端点：实时推送工厂状态"""
    
    def generate():
        """生成数据流"""
        try:
            while True:
                state = factory_state.get_state()
                # SSE 格式：data: {json}\n\n
                yield f'data: {json.dumps(state)}\n\n'
                time.sleep(0.1)  # 每 100ms 推送一次
        except GeneratorExit:
            # 客户端断开连接
            print("[SSE] Client disconnected")
            pass
    
    return Response(
        generate(),
        mimetype='text/event-stream',
        headers={
            'Cache-Control': 'no-cache',
            'X-Accel-Buffering': 'no',
            'Content-Type': 'text/event-stream; charset=utf-8'
        }
    )


@app.route('/api/health')
def health():
    """健康检查端点"""
    return {'status': 'ok'}, 200


@app.route('/')
def index():
    """简单的主页"""
    return '''
    <!DOCTYPE html>
    <html>
    <head>
        <title>Factory SSE Server</title>
        <style>
            body {
                font-family: Arial, sans-serif;
                padding: 40px;
                background: #f5f5f5;
            }
            .container {
                max-width: 600px;
                margin: 0 auto;
                background: white;
                padding: 30px;
                border-radius: 8px;
                box-shadow: 0 2px 8px rgba(0,0,0,0.1);
            }
            h1 { color: #333; }
            .endpoint {
                background: #f9f9f9;
                padding: 12px;
                border-left: 4px solid #667eea;
                margin: 15px 0;
                font-family: monospace;
                font-size: 14px;
            }
            .status {
                padding: 10px;
                background: #d4edda;
                color: #155724;
                border-radius: 4px;
                margin: 15px 0;
            }
            code { background: #f0f0f0; padding: 2px 6px; }
        </style>
    </head>
    <body>
        <div class="container">
            <h1>🏭 Factory SSE Server</h1>
            <div class="status">✓ 服务器正常运行</div>
            
            <h2>可用端点</h2>
            <div class="endpoint">/api/stream-state</div>
            <p>实时工厂状态 SSE 数据流</p>
            
            <div class="endpoint">/api/health</div>
            <p>健康检查</p>
            
            <h2>使用说明</h2>
            <p>前端应该连接到 <code>/api/stream-state</code> 接收实时数据。</p>
            <p>服务器会每 100ms 推送一次新的工厂状态。</p>
            
            <h2>快速测试</h2>
            <pre><code>curl http://localhost:5000/api/stream-state</code></pre>
        </div>
    </body>
    </html>
    '''


if __name__ == '__main__':
    print("=" * 60)
    print("🏭 Factory SSE Server")
    print("=" * 60)
    print("Server starting on http://localhost:5000")
    print("SSE endpoint: http://localhost:5000/api/stream-state")
    print("=" * 60)
    
    # 开发环境使用 debug=True
    app.run(debug=True, port=5000, host='0.0.0.0')
