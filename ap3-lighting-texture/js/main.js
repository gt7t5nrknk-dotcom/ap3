import * as THREE from './three.module.js';
import { createSharedUniforms, buildScene } from './Scene.js';
import { ShadowMap } from './ShadowMap.js';
import { makeAlbedoTexture, makeEnvCubemap } from './Textures.js';
import { Picker } from './Picker.js';
import { UI } from './UI.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
document.getElementById('viewport').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2b303b);

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
const target = new THREE.Vector3(0, 0.9, 0);
let radius = 12.5;
let theta = 0.75;
let phi = 1.15;

function updateCamera() {
  camera.position.set(
    target.x + radius * Math.sin(phi) * Math.sin(theta),
    target.y + radius * Math.cos(phi),
    target.z + radius * Math.sin(phi) * Math.cos(theta)
  );
  camera.lookAt(target);
}
updateCamera();

const envMap = makeEnvCubemap();
const albedoTexture = makeAlbedoTexture();
const shared = createSharedUniforms(envMap);

const shadow = new ShadowMap(renderer, 2048);
shared.uShadowMap.value = shadow.depthTexture;
shared.uLightSpaceMatrix.value = shadow.lightSpaceMatrix;

const pickables = buildScene(scene, shared, albedoTexture);

const ui = new UI({ shared, shadow, pickables });
const pickableMeshes = pickables.filter((m) => m.userData.label !== '地面');
const picker = new Picker(camera, renderer.domElement, pickableMeshes, (mesh) => {
  ui.selectObject(mesh);
});
picker.select(pickables[1]); // 默认选中纹理立方体，面板显示其材质参数

// 简易轨道视角：拖拽旋转，滚轮缩放
let dragging = false;
let lastX = 0;
let lastY = 0;
renderer.domElement.addEventListener('pointerdown', (e) => {
  dragging = true;
  lastX = e.clientX;
  lastY = e.clientY;
});
window.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  theta -= (e.clientX - lastX) * 0.005;
  phi = Math.min(1.5, Math.max(0.3, phi - (e.clientY - lastY) * 0.005));
  lastX = e.clientX;
  lastY = e.clientY;
  updateCamera();
});
window.addEventListener('pointerup', () => {
  dragging = false;
});
renderer.domElement.addEventListener('wheel', (e) => {
  e.preventDefault();
  radius = Math.min(25, Math.max(6, radius * (1 + e.deltaY * 0.001)));
  updateCamera();
}, { passive: false });

function applyPreset(name) {
  switch (name) {
    case 'ambient':
      shared.uUseAmbient.value = true;
      shared.uUseDiffuse.value = false;
      shared.uUseSpecular.value = false;
      shared.uShadowEnabled.value = false;
      break;
    case 'diffuse':
      shared.uUseAmbient.value = false;
      shared.uUseDiffuse.value = true;
      shared.uUseSpecular.value = false;
      shared.uShadowEnabled.value = true;
      break;
    case 'specular':
      shared.uUseAmbient.value = false;
      shared.uUseDiffuse.value = false;
      shared.uUseSpecular.value = true;
      shared.uShadowEnabled.value = false;
      break;
    case 'all':
      shared.uUseAmbient.value = true;
      shared.uUseDiffuse.value = true;
      shared.uUseSpecular.value = true;
      shared.uShadowEnabled.value = true;
      break;
  }
  ui.syncGlobalControls();
}

const query = new URLSearchParams(location.search);
const shot = query.get('shot');
if (shot) applyPreset(shot);
const selectIndex = query.get('select');
if (selectIndex !== null && pickables[parseInt(selectIndex, 10)]) {
  picker.select(pickables[parseInt(selectIndex, 10)]);
}

function animate() {
  requestAnimationFrame(animate);
  shadow.update(scene);
  renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.__app = { shared, scene, camera, pickables, picker, applyPreset };
