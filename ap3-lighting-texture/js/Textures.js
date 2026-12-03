import * as THREE from './three.module.js';

// 普通位图纹理：程序化生成一张带网格、色块和方向标记的贴图，便于观察 UV 映射
export function makeAlbedoTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');

  const grid = 8;
  const cell = size / grid;
  const palette = ['#3d7dd8', '#e07a5f', '#81b29a', '#f2cc8f', '#6d597a', '#457b9d', '#e56b6f', '#577590'];

  for (let i = 0; i < grid; i++) {
    for (let j = 0; j < grid; j++) {
      ctx.fillStyle = palette[(i * grid + j) % palette.length];
      ctx.fillRect(i * cell, j * cell, cell, cell);
    }
  }

  // 网格线
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  for (let k = 0; k <= grid; k++) {
    ctx.beginPath(); ctx.moveTo(k * cell, 0); ctx.lineTo(k * cell, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, k * cell); ctx.lineTo(size, k * cell); ctx.stroke();
  }

  // UV 原点标记：左下角红色圆点、左上角绿色方块，用来判断 UV 朝向
  ctx.fillStyle = '#ff2222';
  ctx.beginPath(); ctx.arc(cell / 2, size - cell / 2, cell / 3, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#22ff66';
  ctx.fillRect(cell / 4, cell / 4, cell / 2, cell / 2);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 立方体环境贴图：6 张程序化画布（天空渐变 + 地面 + 彩色条带），供反射采样
function makeFaceFace(topColor, bottomColor, bands) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, topColor);
  grad.addColorStop(0.55, '#dfe9f2');
  grad.addColorStop(1, bottomColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  bands.forEach((band, idx) => {
    ctx.fillStyle = band.color;
    const w = size / bands.length;
    ctx.fillRect(idx * w, size * 0.35, w * 0.8, size * 0.35);
  });

  // 太阳/亮点，让镜面反射有明确高光来源
  ctx.fillStyle = 'rgba(255,255,240,0.95)';
  ctx.beginPath(); ctx.arc(size * 0.7, size * 0.25, 22, 0, Math.PI * 2); ctx.fill();
  return canvas;
}

export function makeEnvCubemap() {
  const bands = [
    { color: '#e07a5f' }, { color: '#81b29a' }, { color: '#3d7dd8' },
    { color: '#f2cc8f' }, { color: '#6d597a' }, { color: '#457b9d' },
  ];
  const faces = [
    makeFaceFace('#8ecae6', '#6d597a', bands), // +X
    makeFaceFace('#90e0ef', '#577590', bands.slice().reverse()), // -X
    makeFaceFace('#ffffff', '#81b29a', bands), // +Y 上
    makeFaceFace('#adb5bd', '#343a40', bands), // -Y 下
    makeFaceFace('#a8dadc', '#6d597a', bands.slice(2)), // +Z
    makeFaceFace('#bde0fe', '#457b9d', bands.slice(0, 4)), // -Z
  ];
  const cube = new THREE.CubeTexture(faces);
  cube.needsUpdate = true;
  cube.colorSpace = THREE.SRGBColorSpace;
  return cube;
}
