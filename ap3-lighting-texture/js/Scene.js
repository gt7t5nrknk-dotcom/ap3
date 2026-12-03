import * as THREE from './three.module.js';
import { phongVertexShader, phongFragmentShader } from './Shaders.js';

export function createSharedUniforms(envMap) {
  return {
    uUseAmbient: { value: true },
    uUseDiffuse: { value: true },
    uUseSpecular: { value: true },
    uBlinn: { value: false },
    uAmbientColor: { value: new THREE.Color(0.28, 0.28, 0.32) },
    uAmbientIntensity: { value: 1.0 },
    uDirLightDir: { value: new THREE.Vector3(6, 10, 5).normalize() },
    uDirLightColor: { value: new THREE.Color(1.0, 0.96, 0.9) },
    uPointPos: { value: new THREE.Vector3(-4, 3.5, 4) },
    uPointColor: { value: new THREE.Color(0.7, 0.82, 1.0) },
    uPointIntensity: { value: 1.2 },
    uShadowEnabled: { value: true },
    uLightSpaceMatrix: { value: new THREE.Matrix4() },
    uShadowMap: { value: null },
    uShadowTexel: { value: new THREE.Vector2(1 / 2048, 1 / 2048) },
    uBias: { value: 0.0006 },
    uEnvMap: { value: envMap },
  };
}

function makePhongMaterial(params, shared) {
  const uniforms = Object.assign({}, shared, {
    uDiffuseColor: { value: new THREE.Color(params.diffuse) },
    uSpecularStrength: { value: params.spec ?? 0.5 },
    uShininess: { value: params.shininess ?? 24 },
    uUseMap: { value: !!params.map },
    uMap: { value: params.map ?? null },
    uEnvStrength: { value: params.env ?? 0 },
    uOpacity: { value: params.opacity ?? 1 },
    uHighlight: { value: 0 },
  });

  const material = new THREE.ShaderMaterial({
    vertexShader: phongVertexShader,
    fragmentShader: phongFragmentShader,
    uniforms,
    transparent: (params.opacity ?? 1) < 1,
  });
  return material;
}

// 搭建场景：地面 + 6 个可拾取物体（普通纹理、环境反射、透明混合等）
export function buildScene(scene, shared, albedoTexture) {
  const pickables = [];

  const addMesh = (geometry, label, params, position, rotation) => {
    const material = makePhongMaterial(params, shared);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(position);
    if (rotation) mesh.rotation.set(rotation.x, rotation.y, rotation.z);
    mesh.userData.label = label;
    mesh.userData.defaults = { ...params };
    scene.add(mesh);
    pickables.push(mesh);
    return mesh;
  };

  // 地面（接收阴影）
  addMesh(
    new THREE.PlaneGeometry(14, 14),
    '地面',
    { diffuse: 0x9aa0a6, spec: 0.15, shininess: 8, opacity: 1 },
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(-Math.PI / 2, 0, 0)
  );

  // 1. 位图纹理立方体
  addMesh(
    new THREE.BoxGeometry(2, 2, 2),
    '带纹理立方体（普通纹理 + UV）',
    { diffuse: 0xffffff, spec: 0.6, shininess: 32, map: albedoTexture },
    new THREE.Vector3(-2.6, 1.0, 0.2)
  );

  // 2. 高反射球体（cubemap 环境贴图反射）
  addMesh(
    new THREE.SphereGeometry(1.15, 48, 32),
    '高反射球体（环境贴图反射）',
    { diffuse: 0x222222, spec: 0.9, shininess: 64, env: 1.0 },
    new THREE.Vector3(2.7, 1.15, 0.4)
  );

  // 3. 圆环
  addMesh(
    new THREE.TorusGeometry(0.8, 0.3, 24, 48),
    '圆环',
    { diffuse: 0xe07a5f, spec: 0.5, shininess: 24 },
    new THREE.Vector3(0, 1.3, -2.4),
    new THREE.Vector3(Math.PI / 2.4, 0.3, 0)
  );

  // 4. 圆柱
  addMesh(
    new THREE.CylinderGeometry(0.55, 0.75, 1.7, 32),
    '圆柱',
    { diffuse: 0x81b29a, spec: 0.5, shininess: 20 },
    new THREE.Vector3(3.2, 0.85, -2.2)
  );

  // 5. 透明立方体（blend 混合，扩展 E2）
  addMesh(
    new THREE.BoxGeometry(1.4, 1.4, 1.4),
    '透明立方体（透明混合）',
    { diffuse: 0x7bdff2, spec: 0.6, shininess: 32, env: 0.3, opacity: 0.45 },
    new THREE.Vector3(-0.6, 1.0, 2.6)
  );

  // 6. 圆锥
  addMesh(
    new THREE.ConeGeometry(0.6, 1.4, 32),
    '圆锥',
    { diffuse: 0xf2cc8f, spec: 0.4, shininess: 18 },
    new THREE.Vector3(-3.4, 0.7, -2.2)
  );

  return pickables;
}
