import * as T from 'three'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// One HDR scene pass, bloom on the bright emitters, then a single "lens" pass
// for depth of field, tone mapping, grading, vignette and grain.
const lens = /* glsl */ `
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform vec2 resolution;
uniform float cameraNear, cameraFar, focus, aperture, maxBlur, time, grain, day;
varying vec2 vUv;

float distanceAt(vec2 uv) {
  float d = texture2D(tDepth, uv).x;
  return cameraNear * cameraFar / (cameraFar - d * (cameraFar - cameraNear));
}
float blurAt(float z) {
  return min(maxBlur, aperture * (resolution.y / 1000.0) * abs(z - focus) / z);
}
float hash(vec2 p) {
  p = fract(p * vec2(443.897, 441.423));
  p += dot(p, p.yx + 19.19);
  return fract((p.x + p.y) * p.x);
}
vec3 fetch(vec2 uv, vec2 edge) {
  // A touch of lateral chromatic aberration toward the frame edges.
  return vec3(
    texture2D(tColor, uv + edge).r,
    texture2D(tColor, uv).g,
    texture2D(tColor, uv - edge).b
  );
}

void main() {
  vec2 centered = vUv - 0.5;
  vec2 edge = centered * dot(centered, centered) * 0.0045;
  float z = distanceAt(vUv);
  float radius = blurAt(z);
  vec3 color = fetch(vUv, edge);
  if (radius > 0.6) {
    float weight = 1.0;
    for (int i = 1; i < 16; i++) {
      float r = sqrt(float(i) / 15.0) * radius;
      float a = float(i) * 2.39996;
      vec2 uv = vUv + vec2(cos(a), sin(a)) * r / resolution;
      float zs = distanceAt(uv);
      // Keep sharp foreground edges from bleeding into a soft background.
      float w = zs < z ? smoothstep(r - 1.0, r + 1.0, blurAt(zs)) : 1.0;
      color += texture2D(tColor, uv).rgb * w;
      weight += w;
    }
    color /= weight;
  }

  // Grade in linear light before the tone curve: cool shadows, warm highlights.
  float luma = dot(color, vec3(0.2126, 0.7152, 0.0722));
  vec3 shadows = mix(vec3(0.9, 0.98, 1.1), vec3(0.97, 1.0, 1.04), day);
  vec3 highlights = mix(vec3(1.06, 1.0, 0.9), vec3(1.04, 1.0, 0.94), day);
  color *= mix(shadows, highlights, smoothstep(0.02, 0.6, luma));
  color = max(color, 0.0);

  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>

  // Gentle S-curve, vignette and film grain in display space.
  vec3 c = gl_FragColor.rgb;
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.22);
  float v = smoothstep(0.92, 0.28, length(centered * vec2(1.0, 0.82)));
  c *= mix(0.62, 1.0, v);
  float n = hash(vUv * resolution + fract(time) * 97.0) - 0.5;
  c += n * grain * (1.0 - 0.6 * c);
  gl_FragColor.rgb = c;
}
`

export function createPost(renderer) {
  const depth = new T.DepthTexture(1, 1)
  depth.type = T.UnsignedIntType
  const target = new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    samples: 4,
    depthTexture: depth,
  })
  const bloom = new UnrealBloomPass(new T.Vector2(1, 1), 0.34, 0.32, 1.05)
  const material = new T.ShaderMaterial({
    uniforms: {
      tColor: { value: target.texture },
      tDepth: { value: depth },
      resolution: { value: new T.Vector2(1, 1) },
      cameraNear: { value: 1 },
      cameraFar: { value: 100 },
      focus: { value: 2000 },
      aperture: { value: 0 },
      maxBlur: { value: 10 },
      time: { value: 0 },
      grain: { value: 0.045 },
      day: { value: 0 },
    },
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
  const u = material.uniforms
  return {
    uniforms: u,
    setSize(w, h) {
      target.setSize(w, h)
      // Bloom runs at a quarter of the drawing buffer; it is soft by nature.
      bloom.setSize(Math.ceil(w / 2), Math.ceil(h / 2))
      u.resolution.value.set(w, h)
      u.maxBlur.value = (10 * h) / 1000
    },
    render(scene, camera, time) {
      u.cameraNear.value = camera.near
      u.cameraFar.value = camera.far
      u.time.value = time
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      bloom.render(renderer, null, target, 0, false)
      renderer.setRenderTarget(null)
      quad.render(renderer)
    },
    dispose() {
      target.dispose()
      depth.dispose()
      bloom.dispose()
      material.dispose()
      quad.dispose()
    },
  }
}
