import * as T from 'three'

// One draw for the motes in the air. Sample the same slats as the sun so
// particles brighten and fade as they drift across a beam.
export function dust(scene, key) {
  const vertices = []
  let seed = 734
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 520; i++) {
    vertices.push(3300 * random() - 1650, 1350 * random(), 1330 * random() - 620)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  const uniforms = {
    time: { value: 0 },
    windowMatrix: { value: key.shadow.matrix },
    slats: { value: key.map },
    sunlight: { value: new T.Color() },
    lamplight: { value: 0 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float time, lamplight;
      uniform mat4 windowMatrix;
      uniform sampler2D slats;
      uniform vec3 sunlight;
      varying vec3 tint;

      void main() {
        float id = fract(position.x * 0.731);
        float a = time * (0.18 + id * 0.3) + position.z;
        vec3 p = position + vec3(36.0 * sin(a), 23.0 * cos(1.3 * a), 33.0 * sin(a * 0.65));
        vec4 uv = windowMatrix * vec4(p, 1.0);
        float sun = texture2D(slats, uv.xy / uv.w).r;
        vec3 lamp = p - vec3(-910.0, 395.0, 243.0);
        float warm = max(0.0, 1.0 - dot(lamp, lamp) / 95000.0);
        vec4 eye = modelViewMatrix * vec4(p, 1.0);
        tint = (sunlight * sun + vec3(1.0, 0.5, 0.18) * lamplight * warm)
               * (0.15 + 0.85 * id) * smoothstep(300.0, 900.0, -eye.z);
        gl_Position = projectionMatrix * eye;
        gl_PointSize = clamp((3300.0 + 5400.0 * id) / -eye.z, 1.0, 8.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 tint;
      void main() {
        vec2 v = gl_PointCoord - 0.5;
        gl_FragColor = vec4(tint, 1.0 - smoothstep(0.0, 0.24, dot(v, v)));
      }
    `,
  })
  scene.add(new T.Points(geometry, material))
  return (time, night) => {
    uniforms.time.value = time
    uniforms.sunlight.value.copy(key.color).multiplyScalar(key.intensity / 1.3e9)
    uniforms.lamplight.value = 0.42 * night
  }
}
