/* ============================================================
 * materials.js — 材质库与自定义 Shader
 * 约定：蒙皮变形网格不使用法线贴图（依赖切线，逐帧代价过高），
 * 表面细节靠顶点色 + clear coat + 粗糙度变化表现；
 * 法线贴图只用于刚性小件（齿轮、管道等，本作品中多数刚性件
 * 直接使用 PBR 基础色/粗糙度以保证风格统一）。
 * ============================================================ */
(function (global) {
  "use strict";
  const WM = (global.WM = global.WM || {});
  const B = global.BABYLON;
  const U = WM.U;
  const T = WM.T;

  const Mats = {
    built: false,
    mats: {},
    shaders: [],

    build(scene) {
      if (this.built) return this.mats;
      this.built = true;
      const M = this.mats;
      const brass = T.brass(scene);
      const steel = T.steel(scene);
      const enamel = T.enamel(scene);

      const pbr = (name) => {
        const m = new B.PBRMaterial(name, scene);
        m.environmentIntensity = 0.9;
        return m;
      };

      /* ---------- 金属 ---------- */
      M.brass = pbr("brass");
      M.brass.albedoTexture = brass.albedo;
      M.brass.albedoTexture.uScale = 2; M.brass.albedoTexture.vScale = 2;
      M.brass.metallicTexture = null;
      M.brass.metallic = 0.88;
      M.brass.roughnessTexture = brass.rough;
      M.brass.roughness = 1; // 与贴图相乘
      M.brass.bumpTexture = brass.normal; // 仅刚性件引用时生效
      M.brass.bumpTexture.level = 0.6;

      M.brassDark = pbr("brassDark");
      M.brassDark.albedoColor = new B.Color3(0.42, 0.3, 0.14);
      M.brassDark.albedoTexture = brass.albedo;
      M.brassDark.metallic = 0.85;
      M.brassDark.roughnessTexture = brass.rough;
      M.brassDark.roughness = 1.15;

      M.gold = pbr("gold");
      M.gold.albedoColor = new B.Color3(0.92, 0.72, 0.32);
      M.gold.metallic = 1.0;
      M.gold.roughness = 0.18;

      M.copper = pbr("copper");
      M.copper.albedoColor = new B.Color3(0.72, 0.42, 0.24);
      M.copper.metallic = 1.0;
      M.copper.roughnessTexture = brass.rough;
      M.copper.roughness = 0.85;

      M.steel = pbr("steel");
      M.steel.albedoColor = new B.Color3(0.55, 0.58, 0.62);
      M.steel.metallic = 0.95;
      M.steel.roughnessTexture = steel.rough;
      M.steel.roughness = 1;

      M.iron = pbr("iron");
      M.iron.albedoColor = new B.Color3(0.16, 0.17, 0.2);
      M.iron.metallic = 0.75;
      M.iron.roughness = 0.72;

      M.ironDark = pbr("ironDark");
      M.ironDark.albedoColor = new B.Color3(0.07, 0.08, 0.1);
      M.ironDark.metallic = 0.6;
      M.ironDark.roughness = 0.85;

      /* ---------- 珐琅 / 漆面（clear coat） ---------- */
      const enamelMat = (name, color, roughTex) => {
        const m = pbr(name);
        m.albedoColor = color;
        m.metallic = 0.25;
        m.roughnessTexture = roughTex || enamel.rough;
        m.roughness = 1;
        m.clearCoat.isEnabled = true;
        m.clearCoat.intensity = 0.85;
        m.clearCoat.roughness = 0.08;
        return m;
      };
      M.enamelBlue = enamelMat("enamelBlue", new B.Color3(0.07, 0.16, 0.3));
      M.enamelBlueDark = enamelMat("enamelBlueDark", new B.Color3(0.04, 0.09, 0.19));
      M.enamelTeal = enamelMat("enamelTeal", new B.Color3(0.05, 0.22, 0.22));

      /* ---------- 玻璃 / 晶体 / 发光 ---------- */
      M.glass = pbr("glass");
      M.glass.albedoColor = new B.Color3(0.65, 0.85, 0.9);
      M.glass.metallic = 0;
      M.glass.roughness = 0.05;
      M.glass.alpha = 0.22;
      M.glass.backFaceCulling = false;

      M.lensGlass = pbr("lensGlass");
      M.lensGlass.albedoColor = new B.Color3(0.8, 0.95, 1.0);
      M.lensGlass.metallic = 0;
      M.lensGlass.roughness = 0.02;
      M.lensGlass.alpha = 0.16;
      M.lensGlass.backFaceCulling = false;

      M.crystal = pbr("crystal");
      M.crystal.albedoColor = new B.Color3(0.1, 0.5, 0.45);
      M.crystal.emissiveColor = new B.Color3(0.15, 0.9, 0.75);
      M.crystal.metallic = 0;
      M.crystal.roughness = 0.15;
      M.crystal.alpha = 0.9;

      M.pupil = pbr("pupil");
      M.pupil.albedoColor = B.Color3.Black();
      M.pupil.emissiveColor = new B.Color3(0.35, 1.0, 0.85);
      M.pupil.metallic = 0;
      M.pupil.roughness = 0.4;

      M.lantern = pbr("lantern");
      M.lantern.albedoColor = new B.Color3(0.3, 0.2, 0.08);
      M.lantern.emissiveColor = new B.Color3(1.0, 0.62, 0.22);
      M.lantern.metallic = 0;
      M.lantern.roughness = 0.5;
      M.lantern.alpha = 0.85;

      /* 符文带：StandardMaterial 自发光（GlowLayer 拾取） */
      M.rune = new B.StandardMaterial("rune", scene);
      M.rune.emissiveTexture = T.runeBand(scene);
      M.rune.emissiveTexture.uScale = 3;
      M.rune.disableLighting = true;
      M.rune.diffuseColor = B.Color3.Black();
      M.rune.specularColor = B.Color3.Black();
      M.rune.backFaceCulling = false;

      /* 口腔能量器官 */
      M.mawGlow = pbr("mawGlow");
      M.mawGlow.albedoColor = B.Color3.Black();
      M.mawGlow.emissiveColor = new B.Color3(0.2, 0.85, 0.7);
      M.mawGlow.metallic = 0;
      M.mawGlow.roughness = 0.6;

      /* ---------- 蒙皮用顶点色材质（不带贴图） ---------- */
      const skinMat = (name, metallic, roughness, extra) => {
        const m = pbr(name);
        m.metallic = metallic;
        m.roughness = roughness;
        if (extra) extra(m);
        return m;
      };
      /* 躯体基底：深色内构，板缝透出的暗色 */
      M.bodyBase = skinMat("bodyBase", 0.7, 0.62, (m) => {
        m.albedoColor = new B.Color3(0.5, 0.52, 0.56); // 与顶点色相乘
      });
      /* 装甲板：顶点色主导，加清漆 */
      M.plate = skinMat("plate", 0.55, 0.4, (m) => {
        m.albedoColor = new B.Color3(1, 1, 1);
        m.clearCoat.isEnabled = true;
        m.clearCoat.intensity = 0.5;
        m.clearCoat.roughness = 0.22;
        m.useVertexColors = true;
      });
      /* 腹甲：略暖 */
      M.belly = skinMat("belly", 0.6, 0.45, (m) => {
        m.albedoColor = new B.Color3(1, 1, 1);
        m.clearCoat.isEnabled = true;
        m.clearCoat.intensity = 0.4;
      });
      /* 鳍膜：双面半透明 + 脉络自发光 */
      M.membrane = pbr("membrane");
      M.membrane.albedoTexture = T.membraneVeins(scene);
      M.membrane.albedoColor = new B.Color3(0.9, 0.95, 1.0);
      M.membrane.emissiveTexture = M.membrane.albedoTexture;
      M.membrane.emissiveColor = new B.Color3(0.1, 0.42, 0.36);
      M.membrane.metallic = 0.1;
      M.membrane.roughness = 0.45;
      M.membrane.alpha = 0.62;
      M.membrane.backFaceCulling = false;
      M.membrane.twoSidedLighting = true;

      /* ---------- 自定义 Shader：能量沿铜管脉动 ---------- */
      this._registerEnergyShader(scene);

      return M;
    },

    _registerEnergyShader(scene) {
      B.Effect.ShadersStore["wmEnergyVertexShader"] = [
        "precision highp float;",
        "attribute vec3 position;",
        "attribute vec3 normal;",
        "attribute vec2 uv;",
        "uniform mat4 world;",
        "uniform mat4 worldViewProjection;",
        "varying vec3 vNormalW;",
        "varying vec3 vPositionW;",
        "varying vec2 vUV;",
        "void main() {",
        "  vec4 wp = world * vec4(position, 1.0);",
        "  vPositionW = wp.xyz;",
        "  vNormalW = normalize(mat3(world) * normal);",
        "  vUV = uv;",
        "  gl_Position = worldViewProjection * vec4(position, 1.0);",
        "}",
      ].join("\n");

      B.Effect.ShadersStore["wmEnergyFragmentShader"] = [
        "precision highp float;",
        "varying vec3 vNormalW;",
        "varying vec3 vPositionW;",
        "varying vec2 vUV;",
        "uniform float time;",
        "uniform vec3 cameraPos;",
        "uniform vec3 baseColor;",
        "uniform vec3 glowColor;",
        "uniform float pulseSpeed;",
        "uniform float pulseFreq;",
        "void main() {",
        "  // 沿管道 UV.x 方向流动的能量脉冲",
        "  float flow = fract(vUV.x * pulseFreq - time * pulseSpeed);",
        "  float pulse = smoothstep(0.0, 0.25, flow) * smoothstep(0.65, 0.3, flow);",
        "  float core = pow(pulse, 2.2);",
        "  vec3 V = normalize(cameraPos - vPositionW);",
        "  float fres = pow(1.0 - max(dot(normalize(vNormalW), V), 0.0), 2.5);",
        "  vec3 col = baseColor + glowColor * (core * 1.6 + fres * 0.5);",
        "  gl_FragColor = vec4(col, 1.0);",
        "}",
      ].join("\n");

      const mk = (name, baseColor, glowColor, speed, freq) => {
        const mat = new B.ShaderMaterial(name, scene,
          { vertex: "wmEnergy", fragment: "wmEnergy" },
          {
            attributes: ["position", "normal", "uv"],
            uniforms: ["world", "worldViewProjection", "time", "cameraPos", "baseColor", "glowColor", "pulseSpeed", "pulseFreq"],
          });
        mat.setColor3("baseColor", baseColor);
        mat.setColor3("glowColor", glowColor);
        mat.setFloat("pulseSpeed", speed);
        mat.setFloat("pulseFreq", freq);
        const self = this;
        mat.onBind = function () {
          mat.setFloat("time", self._t || 0);
          if (self._camera) mat.setVector3("cameraPos", self._camera.position);
        };
        this.shaders.push(mat);
        return mat;
      };
      /* 铜管能量 */
      this.mats.energyCopper = mk("energyCopper",
        new B.Color3(0.36, 0.2, 0.1), new B.Color3(0.18, 0.95, 0.78), 0.55, 6.0);
      /* 尾鳍虹彩膜（aurora 变体：低频宽脉冲 + 青紫双色） */
      this.mats.energyAurora = mk("energyAurora",
        new B.Color3(0.05, 0.12, 0.16), new B.Color3(0.25, 0.75, 0.9), 0.35, 2.5);
    },

    /* 每帧推进 shader 时间 */
    update(t, camera) {
      this._t = t;
      this._camera = camera;
    },
  };

  WM.Mats = Mats;
})(window);