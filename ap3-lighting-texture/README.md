# AP3 · 光照与纹理场景（Phong 着色器 / 普通纹理 / 环境贴图 / 阴影贴图 / 拾取调参）

基于 Three.js（核心库已本地化到 `js/three.module.js`，无需联网、无外部依赖）的 WebGL 实验场景，所有光照、纹理采样、阴影比较、环境反射均在手写 GLSL 着色器中完成。

## 一、运行方式

项目使用 ES Module 拆分代码，需要通过本地静态服务器打开（直接双击 `index.html` 会被浏览器的模块 CORS 策略拦截）：

```bash
cd ap3-lighting-texture
python3 -m http.server 8000
# 浏览器打开 http://localhost:8000
```

也可以使用 VS Code 的 Live Server 插件打开。

## 二、目录结构（模块化：场景 / 着色器 / 阴影 / 拾取 / UI 分文件）

```
ap3-lighting-texture/
├── index.html                  # 页面骨架 + 参数面板 DOM
├── css/style.css               # 面板与布局样式
├── js/
│   ├── three.module.js         # Three.js r160 核心库（本地化，离线可跑）
│   ├── Shaders.js              # 手写 Phong 顶点/片元着色器 + 阴影深度着色器
│   ├── Scene.js                # 场景搭建、物体与材质工厂、共享 uniform
│   ├── ShadowMap.js            # 阴影贴图：FBO 深度纹理 + 阴影正交相机
│   ├── Textures.js             # 程序化生成位图纹理与立方体环境贴图
│   ├── Picker.js               # 射线求交拾取 + 选中高亮
│   ├── UI.js                   # 参数面板与选中物体材质参数联动
│   └── main.js                 # 渲染循环、轨道视角、预设截图入口
├── assets/uv-flow.svg          # UV 展开与纹理采样数据流示意图
└── screenshots/                # README 所用对比截图
```

## 三、场景与光源

- 场景内共 6 个可拾取物体 + 1 个接收阴影的地面：纹理立方体、高反射球体、圆环、圆柱、透明立方体、圆锥。
- 两种光源：
  - **方向光**（`uDirLightDir`，来自 `(6,10,5)` 方向）：产生阴影，阴影相机参数可调；
  - **点光源**（`uPointPos = (-4, 3.5, 4)`）：带二次距离衰减 `I / (1 + 0.15d + 0.05d²)`。

## 四、Phong 光照模型（手写顶点 / 片元着色器）

片元着色器按 Phong 模型计算三个分量，每个分量都可以通过面板上的勾选框独立开关：

```
最终颜色 = 环境光 Ka·Ia·Iamb
         + 漫反射 Kd·Id·max(N·L, 0)
         + 镜面   Ks·Is·max(R·V, 0)^n
```

- 环境光：`uAmbientColor × uAmbientIntensity × baseColor`（Phong 中 Ka ≈ Kd）；
- 漫反射：`baseColor × Σ 光源漫反射项 × 阴影系数`；
- 镜面反射：`Σ 光源镜面项 × uSpecularStrength`，高光指数 `uShininess` 可调；
- 暴露在 uniform 上并可在面板实时调节的参数：环境光强度、漫反射颜色、镜面强度、高光指数、环境反射强度、不透明度。

### 三分量四种组合对比截图

| 只开环境光 | 只开漫反射 |
| --- | --- |
| ![只开环境光](screenshots/01-ambient.png) | ![只开漫反射](screenshots/02-diffuse.png) |
| **只开镜面反射** | **三分量全开** |
| ![只开镜面反射](screenshots/03-specular.png) | ![三分量全开](screenshots/04-all.png) |

- 只开环境光：物体呈现不受光照方向影响的平涂色块，纹理仍按基色乘入；
- 只开漫反射：可见方向光/点光源造成的明暗面与投影，无高光；
- 只开镜面反射：背景为黑，仅在视线-法线-光源满足镜面反射方向处出现高光斑；
- 全开：环境、漫反射、镜面共同作用，阴影与反射正常。

## 五、普通纹理与 UV 数据流

带纹理立方体使用 `THREE.CanvasTexture`（程序化生成的 8×8 网格色块贴图，左下角红点、左上角绿方块用于判断 UV 朝向）。着色器数据流：

```
顶点 attribute(uv)  →  光栅化重心坐标插值  →  片元 varying vUv
      → 片元着色器 texture2D(uMap, vUv) 采样纹素颜色
      → 与 uDiffuseColor 相乘得到 baseColor  → 进入 Phong 光照  → gl_FragColor
```

![UV 数据流](assets/uv-flow.svg)

对应实现位置：`js/Shaders.js` 顶点着色器中 `vUv = uv;`，片元着色器中 `baseColor *= texture2D(uMap, vUv).rgb;`；纹理对象在 `js/Textures.js` 中创建，材质开关 `uUseMap` 在面板上可切换。

## 六、环境贴图（cubemap reflection mapping）

高反射球体使用 6 张程序化画布生成的 `THREE.CubeTexture` 作为环境贴图。片元着色器中用反射向量采样立方体贴图：

```glsl
vec3 R = reflect(-V, N);          // V：片元指向相机方向，N：世界空间法线
vec3 env = textureCube(uEnvMap, R).rgb;
color += env * uEnvStrength;
```

球体 `uEnvStrength = 1.0`，透明立方体保留少量环境反射（0.3），其余物体为 0。

## 七、阴影贴图：两遍渲染原理

阴影贴图没有使用 Three.js 内置阴影，而是按教材 Ch8.8 的思路手动实现两遍渲染：

**第一遍：深度通道（FBO 深度纹理）**

1. 以方向光位置放置一个正交阴影相机（`ShadowMap.camera`，正交范围、近远裁剪面可在面板调节）；
2. 场景材质替换为只写深度的极简着色器（`depthVertexShader / depthFragmentShader`）；
3. 把场景渲染到 `WebGLRenderTarget`，其挂接一张 `DepthTexture`，每个纹素记录“从光源看到的最近表面深度”；
4. 同时记录光源空间变换矩阵 `uLightSpaceMatrix = Proj_light · View_light`。

**第二遍：主通道（Phong 着色器中比较深度生成阴影）**

1. 片元世界坐标乘 `uLightSpaceMatrix` 变换到光源裁剪空间，透视除法后映射到 `[0,1]` 得到当前片元在阴影贴图中的位置 `p`；
2. 用 `texture2D(uShadowMap, p.xy)` 取出光源记录的最近深度 `stored`，与当前片元深度 `p.z` 比较：
   - `p.z - bias > stored`：当前片元在某个已遮挡表面之后，处于阴影中；
   - 否则可见。
3. 比较时做 3×3 PCF 滤波（9 次采样平均），缓解阴影锯齿；`uBias`（阴影偏移）可在面板调节，用来观察阴影痤疮（acne）与漏光（peter-panning）的变化；
4. 阴影只衰减漫反射与镜面分量，环境光不受阴影影响。

实现位置：`js/ShadowMap.js`（第一遍 FBO 渲染）、`js/Shaders.js` 的 `shadowFactor()`（第二遍深度比较）。

## 八、拾取交互（射线求交 + 面板联动）

- 点击画布时，把鼠标窗口坐标换算为 NDC，用 `THREE.Raycaster` 从相机发射射线与所有可拾取物体求交，取最近交点；
- 被选中物体的 `uHighlight` 置 1，片元颜色向亮黄色混合实现高亮（变色）；再次点击其他物体时取消上一个物体的高亮；
- 面板同步切换为该物体的材质参数：漫反射颜色、镜面强度、高光指数、环境反射强度、不透明度、纹理开关，所有修改实时写回该物体材质的 uniform；“恢复默认材质”按钮还原初始参数。
- 拖拽（位移超过 5px）判定为旋转视角，不触发拾取；滚轮缩放。

![拾取选中与面板联动](screenshots/05-selected.png)

## 九、选做扩展

| 编号 | 内容 | 实现 |
| --- | --- | --- |
| E2 | 透明物体 blend 混合 | 透明立方体 `uOpacity = 0.45`，材质 `transparent`，面板可实时调节不透明度 |
| E3 | Blinn-Phong 变体与原 Phong 并排对比 | 面板勾选 `Blinn-Phong` 切换：镜面项改用半程向量 `H = normalize(L+V)`，指数 `n×4`；不勾选时为标准 Phong 反射向量公式 |

## 十、评分量规对照

| 维度 | 分值 | 本项目实现 |
| --- | --- | --- |
| 光照正确性 | 3 | Phong 三分量手写在 GLSL 中，uniform 暴露并可调，四种组合对比截图齐全 |
| 纹理与环境贴图 | 2 | 位图纹理 + UV attribute + 片元采样；cubemap 反射映射；README 含 UV 数据流解释 |
| 阴影 | 2 | 两遍渲染：FBO 深度纹理 + 光源空间深度比较，bias / 正交范围面板可调，原理见第七节 |
| 拾取交互 | 1 | 射线求交拾取 + 高亮 + 选中物体材质参数面板联动 |
| 代码与文档 | 1 | 场景 / 着色器 / 阴影 / 拾取 / UI / 纹理分文件，README 含截图、原理与操作说明 |
| 选做扩展 | +2 | E2 透明混合、E3 Blinn-Phong 切换 |

## 十一、其他说明

- 阴影贴图分辨率 2048，PCF 3×3；阴影相机初始正交范围 ±12、近 0.5、远 40。
- 截图入口（仅供复现 README 截图，正常使用无需关心）：`index.html?shot=ambient|diffuse|specular|all`，`?select=<物体序号>` 模拟选中第 N 个物体。
- 所有贴图均由代码程序化生成，项目不依赖任何外部图片资源。
