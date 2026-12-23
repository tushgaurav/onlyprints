import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// One depth-aware pass for the lens, contact shading and window light.
const lens = /* glsl */ `
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform vec2 resolution, viewSize;
uniform mat4 eyeToWindow;
uniform float eyeZ;
uniform vec3 worldZ, beam;
uniform sampler2D blinds;
uniform float cameraNear, cameraFar, focus, aperture;
varying vec2 vUv;

float distanceAt(vec2 uv) {
  float d = texture2D(tDepth, uv).x;
  return cameraNear * cameraFar / (cameraFar - d * (cameraFar - cameraNear));
}
float blurAt(float z) {
  return min(5.0, aperture * abs(z - focus) / z) * resolution.y * 0.001;
}
float hash(vec2 p) {
  p = fract(p * vec2(443.897, 441.423));
  p += dot(p, p.yx + 19.19);
  return fract((p.x + p.y) * p.x);
}

// Opposite neighbours cancel on a flat surface. Where they form a crease,
// darken the contact, discarding distant surfaces across silhouettes.
float contact(vec2 offset, float z, float r) {
  vec2 dz = z - vec2(distanceAt(vUv + offset), distanceAt(vUv - offset));
  vec2 slope = dz * inversesqrt(dz * dz + vec2(r * r));
  slope *= 1.0 - smoothstep(24.0, 116.0, abs(dz));
  return max(0.0, slope.x + slope.y - 0.08);
}
float occlusion(float z) {
  float r = viewSize.y * z / resolution.y;
  float a = hash(gl_FragCoord.xy) * 1.57;
  vec2 u = vec2(cos(a), sin(a));
  vec2 v = vec2(-u.y, u.x);
  float amount = contact(2.0 * u / resolution, z, r * 2.0)
               + contact(2.0 * v / resolution, z, r * 2.0)
               + contact(4.0 * (u + v) / resolution, z, r * 5.66)
               + contact(4.0 * (u - v) / resolution, z, r * 5.66);
  return max(0.5, 1.0 - 0.11 * amount);
}

// Integrate only the air between the front of the bench and the visible
// surface. Reuse the light's projection so shafts stay fixed as we orbit.
vec3 scatter(float z) {
  vec3 ray = vec3((vUv - 0.5) * viewSize, -1.0);
  float nearZ = max(0.0, (eyeZ - 850.0) / -dot(worldZ, ray));
  float span = clamp(z - nearZ, 0.0, 2050.0);
  vec4 start = eyeToWindow * vec4(ray * nearZ, 1.0);
  vec4 stepRay = eyeToWindow * vec4(ray * span * 0.25, 0.0);
  vec4 p = start + stepRay * 0.5;
  float light = 0.0;
  for (int i = 0; i < 4; i++) {
    light += textureLod(blinds, p.xy / p.w, 3.6).r;
    p += stepRay;
  }
  return beam * (span / 7000.0) * light;
}

void main() {
  vec3 color = texture2D(tColor, vUv).rgb;
  float z = distanceAt(vUv);
  float radius = blurAt(z);
  if (radius > 0.65) {
    // Spiral disc with a depth test to protect the edges of the subject.
    vec3 sharp = color;
    float weight = 1.0;
    for (int i = 1; i <= 8; i++) {
      float r = sqrt(float(i) * 0.125) * radius;
      float a = float(i) * 2.39996;
      vec2 uv = vUv + vec2(cos(a), sin(a)) * r / resolution;
      float zs = distanceAt(uv);
      float w = zs < z ? smoothstep(r - 1.0, r + 1.0, blurAt(zs)) : 1.0;
      color += texture2D(tColor, uv).rgb * w;
      weight += w;
    }
    color = mix(sharp, color / weight, smoothstep(0.65, 1.25, radius));
  }

  if (radius < 2.5) color *= mix(occlusion(z), 1.0, smoothstep(1.0, 2.5, radius));
  color += scatter(z);
  gl_FragColor = vec4(max(color, 0.0), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>

  // Cool the toe of the curve, keep the highlights neutral and dither
  // the wall's long gradients with a stationary, fine grain.
  vec3 c = gl_FragColor.rgb;
  c = mix(c, smoothstep(0.0, 1.0, c), 0.16);
  c += vec3(0.012, 0.021, 0.036) * (1.0 - smoothstep(0.0, 0.36, max(c.r, c.g)));
  vec2 p = (vUv - 0.5) * vec2(1.0, 0.85);
  c *= 1.0 - 0.21 * smoothstep(0.08, 0.46, dot(p, p));
  gl_FragColor.rgb = c + (hash(gl_FragCoord.xy) - 0.5) * 0.016;
}
`

export function createPost(renderer, camera, key) {
  const depth = new T.DepthTexture(1, 1)
  const target = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    samples: 4,
    depthTexture: depth,
  })
  const uniforms = {
    tColor: { value: target.texture },
    tDepth: { value: depth },
    blinds: { value: key.map },
    beam: { value: new T.Color() },
    eyeZ: { value: 0 },
    worldZ: { value: new T.Vector3() },
    viewSize: { value: new T.Vector2() },
    eyeToWindow: { value: new T.Matrix4() },
    resolution: { value: new T.Vector2(1, 1) },
    cameraNear: { value: camera.near },
    cameraFar: { value: camera.far },
    focus: { value: 2000 },
    aperture: { value: 0 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }`,
    fragmentShader: lens,
    depthTest: false,
    depthWrite: false,
  })
  const quad = new FullScreenQuad(material)
  return {
    async prepare(scene) {
      // Compile for the linear target, leaving the page interactive while
      // the driver links the scene shaders on supporting browsers.
      renderer.setRenderTarget(target)
      try {
        await renderer.compileAsync(scene, camera)
      } finally {
        renderer.setRenderTarget(null)
      }
    },
    setSize(w, h) {
      target.setSize(w, h)
      uniforms.resolution.value.set(w, h)
    },
    render(scene, focus, aperture) {
      uniforms.focus.value = focus
      uniforms.aperture.value = aperture
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      const eye = camera.matrixWorld
      const projection = camera.projectionMatrix.elements
      uniforms.viewSize.value.set(2 / projection[0], 2 / projection[5])
      uniforms.eyeToWindow.value.multiplyMatrices(key.shadow.matrix, eye)
      uniforms.worldZ.value.set(eye.elements[2], eye.elements[6], eye.elements[10])
      uniforms.eyeZ.value = camera.position.z
      uniforms.beam.value.copy(key.color).multiplyScalar((0.045 * key.intensity) / 2.8e8)
      renderer.setRenderTarget(null)
      quad.render(renderer)
    },
    dispose() {
      target.dispose()
      material.dispose()
      quad.dispose()
    },
  }
}
