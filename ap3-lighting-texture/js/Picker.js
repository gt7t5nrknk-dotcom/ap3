import * as THREE from './three.module.js';

// 拾取交互：射线求交选中物体，选中后 uHighlight 高亮，面板切换为该物体材质参数
export class Picker {
  constructor(camera, domElement, pickables, onSelect) {
    this.camera = camera;
    this.domElement = domElement;
    this.pickables = pickables;
    this.onSelect = onSelect;
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.selected = null;
    this.downPos = null;

    domElement.addEventListener('pointerdown', (e) => {
      this.downPos = { x: e.clientX, y: e.clientY };
    });

    domElement.addEventListener('pointerup', (e) => {
      if (!this.downPos) return;
      const moved = Math.hypot(e.clientX - this.downPos.x, e.clientY - this.downPos.y);
      this.downPos = null;
      if (moved > 5) return; // 拖拽旋转视角，不触发拾取
      this.pick(e);
    });
  }

  pick(event) {
    const rect = this.domElement.getBoundingClientRect();
    this.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickables, false);
    if (hits.length > 0) {
      this.select(hits[0].object);
    }
  }

  select(mesh) {
    if (this.selected) {
      this.selected.material.uniforms.uHighlight.value = 0;
    }
    this.selected = mesh;
    mesh.material.uniforms.uHighlight.value = 1;
    this.onSelect(mesh);
  }
}
