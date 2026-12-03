import * as THREE from './three.module.js';
import { depthVertexShader, depthFragmentShader } from './Shaders.js';

// 阴影贴图：第一遍把方向光视角下的场景深度渲染到 FBO 深度纹理，
// 第二遍在 Phong 片元着色器中用 light-space 深度与深度纹理比较生成阴影。
export class ShadowMap {
  constructor(renderer, mapSize = 2048) {
    this.renderer = renderer;
    this.mapSize = mapSize;

    this.target = new THREE.WebGLRenderTarget(mapSize, mapSize, {
      depthBuffer: true,
      stencilBuffer: false,
    });
    this.target.depthTexture = new THREE.DepthTexture(mapSize, mapSize);
    this.target.depthTexture.type = THREE.UnsignedIntType;

    this.camera = new THREE.OrthographicCamera(-12, 12, 12, -12, 0.5, 40);
    this.lightPosition = new THREE.Vector3(6, 10, 5);
    this.lightTarget = new THREE.Vector3(0, 0, 0);

    this.depthMaterial = new THREE.ShaderMaterial({
      vertexShader: depthVertexShader,
      fragmentShader: depthFragmentShader,
    });

    this.lightSpaceMatrix = new THREE.Matrix4();
  }

  setOrthoSize(size) {
    this.camera.left = -size;
    this.camera.right = size;
    this.camera.top = size;
    this.camera.bottom = -size;
    this.camera.updateProjectionMatrix();
  }

  update(scene) {
    // 以方向光作为阴影相机，渲染一遍深度到 FBO
    this.camera.position.copy(this.lightPosition);
    this.camera.lookAt(this.lightTarget);
    this.camera.updateMatrixWorld();
    this.camera.matrixWorldInverse.copy(this.camera.matrixWorld).invert();
    this.lightSpaceMatrix.multiplyMatrices(
      this.camera.projectionMatrix,
      this.camera.matrixWorldInverse
    );

    const previousOverride = scene.overrideMaterial;
    scene.overrideMaterial = this.depthMaterial;
    this.renderer.setRenderTarget(this.target);
    this.renderer.clear();
    this.renderer.render(scene, this.camera);
    this.renderer.setRenderTarget(null);
    scene.overrideMaterial = previousOverride;
  }

  get depthTexture() {
    return this.target.depthTexture;
  }
}
