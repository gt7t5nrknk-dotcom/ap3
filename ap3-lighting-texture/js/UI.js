// 参数面板：全局光照开关 / 阴影参数 + 选中物体的材质参数实时调节
export class UI {
  constructor({ shared, shadow, pickables }) {
    this.shared = shared;
    this.shadow = shadow;
    this.pickables = pickables;
    this.selected = null;

    const $ = (id) => document.getElementById(id);
    this.el = {
      ambient: $('chkAmbient'),
      diffuse: $('chkDiffuse'),
      specular: $('chkSpecular'),
      blinn: $('chkBlinn'),
      shadow: $('chkShadow'),
      ambientIntensity: $('rngAmbient'),
      bias: $('rngBias'),
      shadowSize: $('rngShadowSize'),
      pointIntensity: $('rngPointIntensity'),

      objName: $('objName'),
      objColor: $('objColor'),
      objSpec: $('rngSpec'),
      objShininess: $('rngShininess'),
      objEnv: $('rngEnv'),
      objOpacity: $('rngOpacity'),
      objMap: $('chkMap'),
      btnReset: $('btnReset'),
    };

    this.bindGlobal();
    this.bindObject();
    this.syncGlobalControls();
  }

  bindGlobal() {
    const s = this.shared;
    this.el.ambient.addEventListener('change', () => (s.uUseAmbient.value = this.el.ambient.checked));
    this.el.diffuse.addEventListener('change', () => (s.uUseDiffuse.value = this.el.diffuse.checked));
    this.el.specular.addEventListener('change', () => (s.uUseSpecular.value = this.el.specular.checked));
    this.el.blinn.addEventListener('change', () => (s.uBlinn.value = this.el.blinn.checked));
    this.el.shadow.addEventListener('change', () => (s.uShadowEnabled.value = this.el.shadow.checked));

    this.el.ambientIntensity.addEventListener('input', () => {
      s.uAmbientIntensity.value = parseFloat(this.el.ambientIntensity.value);
    });
    this.el.bias.addEventListener('input', () => {
      s.uBias.value = parseFloat(this.el.bias.value);
    });
    this.el.shadowSize.addEventListener('input', () => {
      this.shadow.setOrthoSize(parseFloat(this.el.shadowSize.value));
    });
    this.el.pointIntensity.addEventListener('input', () => {
      s.uPointIntensity.value = parseFloat(this.el.pointIntensity.value);
    });
  }

  bindObject() {
    const u = () => this.selected.material.uniforms;

    this.el.objColor.addEventListener('input', () => {
      if (!this.selected) return;
      u().uDiffuseColor.value.set(this.el.objColor.value);
    });
    this.el.objSpec.addEventListener('input', () => {
      if (!this.selected) return;
      u().uSpecularStrength.value = parseFloat(this.el.objSpec.value);
    });
    this.el.objShininess.addEventListener('input', () => {
      if (!this.selected) return;
      u().uShininess.value = parseFloat(this.el.objShininess.value);
    });
    this.el.objEnv.addEventListener('input', () => {
      if (!this.selected) return;
      u().uEnvStrength.value = parseFloat(this.el.objEnv.value);
    });
    this.el.objOpacity.addEventListener('input', () => {
      if (!this.selected) return;
      const opacity = parseFloat(this.el.objOpacity.value);
      u().uOpacity.value = opacity;
      this.selected.material.transparent = opacity < 1;
      this.selected.material.needsUpdate = true;
    });
    this.el.objMap.addEventListener('change', () => {
      if (!this.selected) return;
      u().uUseMap.value = this.el.objMap.checked;
    });
    this.el.btnReset.addEventListener('click', () => {
      if (!this.selected) return;
      const d = this.selected.userData.defaults;
      const uu = u();
      uu.uDiffuseColor.value.set(d.diffuse);
      uu.uSpecularStrength.value = d.spec ?? 0.5;
      uu.uShininess.value = d.shininess ?? 24;
      uu.uEnvStrength.value = d.env ?? 0;
      uu.uOpacity.value = d.opacity ?? 1;
      uu.uUseMap.value = !!d.map;
      this.refreshObjectControls();
    });
  }

  selectObject(mesh) {
    this.selected = mesh;
    this.refreshObjectControls();
  }

  refreshObjectControls() {
    if (!this.selected) return;
    const u = this.selected.material.uniforms;
    this.el.objName.textContent = this.selected.userData.label;
    this.el.objColor.value = '#' + u.uDiffuseColor.value.getHexString();
    this.el.objSpec.value = u.uSpecularStrength.value;
    this.el.objShininess.value = u.uShininess.value;
    this.el.objEnv.value = u.uEnvStrength.value;
    this.el.objOpacity.value = u.uOpacity.value;
    this.el.objMap.checked = u.uUseMap.value;
    this.el.objMap.disabled = !u.uMap.value;
  }

  syncGlobalControls() {
    const s = this.shared;
    this.el.ambient.checked = s.uUseAmbient.value;
    this.el.diffuse.checked = s.uUseDiffuse.value;
    this.el.specular.checked = s.uUseSpecular.value;
    this.el.blinn.checked = s.uBlinn.value;
    this.el.shadow.checked = s.uShadowEnabled.value;
    this.el.ambientIntensity.value = s.uAmbientIntensity.value;
    this.el.bias.value = s.uBias.value;
    this.el.pointIntensity.value = s.uPointIntensity.value;
  }
}
