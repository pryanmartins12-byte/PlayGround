import * as THREE from 'three';

// ------------------------------------------------------------------
// HDR post pipeline: bloom + filmic tonemap + subtle lens/grade
// ------------------------------------------------------------------
const QUAD_VERT = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const BRIGHT_FRAG = /* glsl */`
precision highp float;
uniform sampler2D tDiffuse;
uniform float threshold;
uniform float knee;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tDiffuse, vUv).rgb;
  float l = max(max(c.r, c.g), c.b);
  float soft = clamp(l - threshold + knee, 0.0, 2.0 * knee);
  soft = soft * soft / (4.0 * knee + 0.0001);
  float contrib = max(soft, l - threshold) / max(l, 0.0001);
  gl_FragColor = vec4(c * contrib, 1.0);
}
`;

const BLUR_FRAG = /* glsl */`
precision highp float;
uniform sampler2D tDiffuse;
uniform vec2 direction;
varying vec2 vUv;
void main() {
  vec3 sum = texture2D(tDiffuse, vUv).rgb * 0.2270270270;
  sum += texture2D(tDiffuse, vUv + direction * 1.3846153846).rgb * 0.3162162162;
  sum += texture2D(tDiffuse, vUv - direction * 1.3846153846).rgb * 0.3162162162;
  sum += texture2D(tDiffuse, vUv + direction * 3.2307692308).rgb * 0.0702702703;
  sum += texture2D(tDiffuse, vUv - direction * 3.2307692308).rgb * 0.0702702703;
  gl_FragColor = vec4(sum, 1.0);
}
`;

const COMPOSITE_FRAG = /* glsl */`
precision highp float;
uniform sampler2D tScene;
uniform sampler2D tBloom1;
uniform sampler2D tBloom2;
uniform vec2 resolution;
uniform float time;
uniform float exposure;
uniform float bloomStrength;
uniform float flash;
uniform float grain;
uniform float ca;
uniform float vignette;
varying vec2 vUv;

vec3 aces(vec3 x) {
  const float a = 2.51;
  const float b = 0.03;
  const float c = 2.43;
  const float d = 0.59;
  const float e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

vec3 linearToSrgb(vec3 c) {
  return mix(c * 12.92, 1.055 * pow(max(c, 0.0), vec3(0.4166667)) - 0.055, step(0.0031308, c));
}

float hash(vec2 p) {
  p = fract(p * vec2(443.897, 441.423));
  p += dot(p, p.yx + 19.19);
  return fract((p.x + p.y) * p.x);
}

void main() {
  vec2 uv = vUv;
  vec2 center = uv - 0.5;
  float r2 = dot(center, center);

  // very subtle chromatic aberration, strongest at the frame edges
  float shift = ca * r2;
  vec3 base;
  base.r = texture2D(tScene, uv + center * shift).r;
  base.g = texture2D(tScene, uv).g;
  base.b = texture2D(tScene, uv - center * shift).b;

  vec3 bloom = texture2D(tBloom1, uv).rgb * 0.62 + texture2D(tBloom2, uv).rgb * 0.38;
  vec3 color = base + bloom * bloomStrength;

  // explosion / nearby muzzle flash lift
  color += vec3(1.0, 0.55, 0.22) * flash * (0.18 + bloom * 0.8);

  color *= exposure;
  color = aces(color);

  // gentle filmic grade: cool shadows, warm highlights, a little extra contrast
  float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
  color = mix(vec3(luma), color, 1.06);
  color = pow(color, vec3(0.965));
  color *= mix(vec3(0.93, 0.98, 1.05), vec3(1.06, 1.01, 0.94), smoothstep(0.08, 0.85, luma));
  color = clamp((color - 0.5) * 1.075 + 0.5, 0.0, 1.0);

  // vignette
  float vig = 1.0 - smoothstep(0.34, 0.94, sqrt(r2) * 1.45) * vignette;
  color *= vig;

  // fine sensor grain, stronger in the shadows
  float n = hash(uv * resolution + fract(time) * 91.7) - 0.5;
  color += n * grain * (1.0 - luma * 0.65);

  // ordered dither keeps the sky gradient from banding
  float dither = (hash(uv * resolution + 7.13) - 0.5) / 255.0;
  color += dither;

  gl_FragColor = vec4(linearToSrgb(color), 1.0);
}
`;

export class PostFX {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.enabled = true;
    this.time = 0;
    this.exposure = 1.02;
    this.bloomStrength = 0.62;
    this.grain = 0.024;
    this.ca = 0.0016;
    this.vignette = 0.48;
    this.flashAmount = 0;

    const isWebGL2 = renderer.capabilities.isWebGL2;
    this.samples = isWebGL2 && !matchMedia('(pointer: coarse)').matches ? 4 : 0;

    const targetOpts = {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      stencilBuffer: false
    };
    this.sceneRT = new THREE.WebGLRenderTarget(2, 2, { ...targetOpts, samples: this.samples });
    this.sceneRT.texture.colorSpace = THREE.LinearSRGBColorSpace;

    const blurOpts = {
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      stencilBuffer: false
    };
    this.brightRT = new THREE.WebGLRenderTarget(2, 2, blurOpts);
    this.blurA = new THREE.WebGLRenderTarget(2, 2, blurOpts);
    this.blurB = new THREE.WebGLRenderTarget(2, 2, blurOpts);
    this.blurC = new THREE.WebGLRenderTarget(2, 2, blurOpts);
    this.blurD = new THREE.WebGLRenderTarget(2, 2, blurOpts);

    this.brightMat = new THREE.ShaderMaterial({
      vertexShader: QUAD_VERT,
      fragmentShader: BRIGHT_FRAG,
      uniforms: {
        tDiffuse: { value: null },
        threshold: { value: 0.95 },
        knee: { value: 0.55 }
      },
      depthTest: false,
      depthWrite: false,
      toneMapped: false
    });

    this.blurMat = new THREE.ShaderMaterial({
      vertexShader: QUAD_VERT,
      fragmentShader: BLUR_FRAG,
      uniforms: {
        tDiffuse: { value: null },
        direction: { value: new THREE.Vector2() }
      },
      depthTest: false,
      depthWrite: false,
      toneMapped: false
    });

    this.compositeMat = new THREE.ShaderMaterial({
      vertexShader: QUAD_VERT,
      fragmentShader: COMPOSITE_FRAG,
      uniforms: {
        tScene: { value: this.sceneRT.texture },
        tBloom1: { value: this.blurB.texture },
        tBloom2: { value: this.blurD.texture },
        resolution: { value: new THREE.Vector2(1, 1) },
        time: { value: 0 },
        exposure: { value: this.exposure },
        bloomStrength: { value: this.bloomStrength },
        flash: { value: 0 },
        grain: { value: this.grain },
        ca: { value: this.ca },
        vignette: { value: this.vignette }
      },
      depthTest: false,
      depthWrite: false,
      toneMapped: false
    });

    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.compositeMat);
    this.quad.frustumCulled = false;
    this.quadScene = new THREE.Scene();
    this.quadScene.add(this.quad);
    this.quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    this._size = new THREE.Vector2();
    this._res = new THREE.Vector2();
    this.setSize();
  }

  setSize() {
    const size = this.renderer.getDrawingBufferSize(this._size);
    const w = Math.max(2, Math.floor(size.x));
    const h = Math.max(2, Math.floor(size.y));
    this._res.set(w, h);
    this.sceneRT.setSize(w, h);

    const hw = Math.max(2, Math.floor(w / 2));
    const hh = Math.max(2, Math.floor(h / 2));
    this.brightRT.setSize(hw, hh);
    this.blurA.setSize(hw, hh);
    this.blurB.setSize(hw, hh);

    const qw = Math.max(2, Math.floor(w / 4));
    const qh = Math.max(2, Math.floor(h / 4));
    this.blurC.setSize(qw, qh);
    this.blurD.setSize(qw, qh);

    this.compositeMat.uniforms.resolution.value.set(w, h);
  }

  flash(amount) {
    this.flashAmount = Math.min(1.4, this.flashAmount + amount);
  }

  blur(input, output, dx, dy) {
    this.blurMat.uniforms.tDiffuse.value = input.texture;
    this.blurMat.uniforms.direction.value.set(dx, dy);
    this.quad.material = this.blurMat;
    this.renderer.setRenderTarget(output);
    this.renderer.render(this.quadScene, this.quadCamera);
  }

  render(dt = 0) {
    if (!this.enabled) {
      this.renderer.setRenderTarget(null);
      this.renderer.render(this.scene, this.camera);
      return;
    }
    const renderer = this.renderer;

    this.time += dt;
    this.flashAmount = Math.max(0, this.flashAmount - dt * 5.5);

    renderer.setRenderTarget(this.sceneRT);
    renderer.clear();
    renderer.render(this.scene, this.camera);

    // bright pass at half resolution
    this.brightMat.uniforms.tDiffuse.value = this.sceneRT.texture;
    this.quad.material = this.brightMat;
    renderer.setRenderTarget(this.brightRT);
    renderer.render(this.quadScene, this.quadCamera);

    // wide glow at half res
    this.blur(this.brightRT, this.blurA, 1 / this.blurA.width, 0);
    this.blur(this.blurA, this.blurB, 0, 1 / this.blurB.height);

    // tighter core at quarter res
    this.blur(this.blurB, this.blurC, 1.4 / this.blurC.width, 0);
    this.blur(this.blurC, this.blurD, 0, 1.4 / this.blurD.height);

    const u = this.compositeMat.uniforms;
    u.time.value = this.time;
    u.flash.value = this.flashAmount;
    u.exposure.value = this.exposure;
    u.bloomStrength.value = this.bloomStrength;
    u.grain.value = this.grain;
    u.ca.value = this.ca;
    u.vignette.value = this.vignette;
    this.quad.material = this.compositeMat;
    renderer.setRenderTarget(null);
    renderer.render(this.quadScene, this.quadCamera);
  }
}
