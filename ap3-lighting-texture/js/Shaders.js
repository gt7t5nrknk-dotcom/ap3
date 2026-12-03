// Phong 手写着色器：顶点 / 片元 + 阴影深度通道着色器

export const phongVertexShader = /* glsl */ `
varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec2 vUv;

void main() {
  vUv = uv;
  vec4 worldPos = modelMatrix * vec4(position, 1.0);
  vWorldPos = worldPos.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`;

export const phongFragmentShader = /* glsl */ `
precision highp float;

varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec2 vUv;

// ---- 全局开关（所有材质共享同一个 uniform 对象）----
uniform bool uUseAmbient;
uniform bool uUseDiffuse;
uniform bool uUseSpecular;
uniform bool uBlinn;

// ---- 环境 / 灯光 ----
uniform vec3  uAmbientColor;
uniform float uAmbientIntensity;
uniform vec3  uDirLightDir;
uniform vec3  uDirLightColor;
uniform vec3  uPointPos;
uniform vec3  uPointColor;
uniform float uPointIntensity;

// ---- 物体材质参数 ----
uniform vec3  uDiffuseColor;
uniform float uSpecularStrength;
uniform float uShininess;
uniform bool  uUseMap;
uniform sampler2D uMap;
uniform float uEnvStrength;
uniform samplerCube uEnvMap;
uniform float uOpacity;
uniform float uHighlight;

// ---- 阴影贴图 ----
uniform bool  uShadowEnabled;
uniform mat4  uLightSpaceMatrix;
uniform sampler2D uShadowMap;
uniform vec2  uShadowTexel;
uniform float uBias;

float shadowFactor(vec3 worldPos) {
  vec4 lightPos = uLightSpaceMatrix * vec4(worldPos, 1.0);
  vec3 p = lightPos.xyz / lightPos.w;
  p = p * 0.5 + 0.5;
  if (p.z > 1.0 || p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return 1.0;

  vec2 texel = uShadowTexel;
  float occluded = 0.0;
  for (int x = -1; x <= 1; x++) {
    for (int y = -1; y <= 1; y++) {
      float stored = texture2D(uShadowMap, p.xy + vec2(float(x), float(y)) * texel).r;
      if (p.z - uBias > stored) occluded += 1.0;
    }
  }
  return 1.0 - occluded / 9.0;
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);

  // 基础颜色：漫反射颜色 × 位图纹理（如有）
  vec3 baseColor = uDiffuseColor;
  if (uUseMap) {
    baseColor *= texture2D(uMap, vUv).rgb;
  }

  // 环境光分量：环境光颜色 × 环境光强度 × 材质基色（Phong 中 Ka ≈ Kd）
  vec3 ambient = uAmbientColor * uAmbientIntensity * baseColor;

  // 方向光
  vec3 L1 = normalize(uDirLightDir);
  vec3 diff1 = max(dot(N, L1), 0.0) * uDirLightColor;
  vec3 spec1;
  if (uBlinn) {
    vec3 H1 = normalize(L1 + V);
    spec1 = pow(max(dot(N, H1), 0.0), uShininess * 4.0) * uDirLightColor;
  } else {
    spec1 = pow(max(dot(reflect(-L1, N), V), 0.0), uShininess) * uDirLightColor;
  }

  // 点光源（带距离衰减）
  vec3 toPoint = uPointPos - vWorldPos;
  float dist = length(toPoint);
  vec3 L2 = toPoint / dist;
  float attenuation = uPointIntensity / (1.0 + 0.15 * dist + 0.05 * dist * dist);
  vec3 diff2 = max(dot(N, L2), 0.0) * uPointColor * attenuation;
  vec3 spec2;
  if (uBlinn) {
    vec3 H2 = normalize(L2 + V);
    spec2 = pow(max(dot(N, H2), 0.0), uShininess * 4.0) * uPointColor * attenuation;
  } else {
    spec2 = pow(max(dot(reflect(-L2, N), V), 0.0), uShininess) * uPointColor * attenuation;
  }

  // 阴影只影响漫反射与镜面，环境光不受阴影影响
  float shadow = uShadowEnabled ? shadowFactor(vWorldPos) : 1.0;
  vec3 diffuse = (diff1 + diff2) * shadow;
  vec3 specular = (spec1 + spec2) * shadow;

  vec3 color = vec3(0.0);
  if (uUseAmbient)  color += ambient;
  if (uUseDiffuse)  color += baseColor * diffuse;
  if (uUseSpecular) color += specular * uSpecularStrength;

  // 环境贴图反射（reflection mapping）
  if (uEnvStrength > 0.001) {
    vec3 R = reflect(-V, N);
    vec3 env = textureCube(uEnvMap, R).rgb;
    color += env * uEnvStrength;
  }

  // 选中高亮（变色）
  if (uHighlight > 0.5) {
    color = mix(color, vec3(1.0, 0.85, 0.2), 0.35);
  }

  gl_FragColor = vec4(color, uOpacity);
}
`;

// 第一遍阴影深度通道：只把场景深度写入 FBO 的深度纹理
export const depthVertexShader = /* glsl */ `
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const depthFragmentShader = /* glsl */ `
void main() {
  gl_FragColor = vec4(1.0);
}
`;
