import * as T from 'three'
import { mesh, finish } from './parts'

// The nozzle and the mesh sample the same fluted profile.
export function radius(t, a, style) {
  if (style === 1) {
    // Opposing helical folds give the second shade its diamond facets.
    const wave = (x) => Math.abs(x - Math.floor(x) - 0.5)
    const u = (6 * a) / Math.PI
    return 53 + 17 * Math.sin(Math.PI * t) + 19 * (wave(u + 2 * t) + wave(u - 2 * t) - 0.5)
  }
  const [r, flutes, twist] =
    style === 0
      ? [53 + 25 * Math.sin(t * 4.3 + 0.45), 12, 1.25]
      : [48 + 29 * Math.sin(Math.PI * t) ** 2, 28, 0.48]
  return r * (1 + 0.095 * Math.cos((a - t * twist) * flutes))
}
export function print(p, color, height, style) {
  const n = style === 2 ? 168 : 96,
    layers = style === 1 ? 16 : 32,
    vertices = new Float32Array((n + 1) * (layers + 1) * 3),
    indices = []
  for (let j = 0; j <= layers; j++) {
    const t = j / layers
    for (let i = 0; i <= n; i++) {
      const a = (2 * Math.PI * i) / n,
        r = radius(t, a, style)
      const k = j * (n + 1) + i
      vertices[k * 3] = Math.cos(a) * r
      vertices[k * 3 + 1] = t * height
      vertices[k * 3 + 2] = Math.sin(a) * r
      if (i === n || j === layers) continue
      // The two sets of folds advance by exactly one vertex per row.
      // Split each quad along its crease so neither helix has jagged edges.
      const next = k + n + 1
      if (style === 1 && (i - j) % 4 === 0) indices.push(k, next, next + 1, k, next + 1, k + 1)
      else indices.push(k, next, k + 1, k + 1, next, next + 1)
    }
  }
  const geo = new T.BufferGeometry()
  const position = new T.BufferAttribute(vertices.slice(), 3).setUsage(T.DynamicDrawUsage)
  geo.setAttribute('position', position)
  geo.setIndex(indices)
  geo.computeVertexNormals()
  geo.computeBoundingSphere()
  const mat = finish(color, 0.03, 0.46, { side: T.DoubleSide })
  mat.flatShading = style === 1
  // The moving pool under each nozzle only falls on its own print.
  // Keep it in part coordinates instead of evaluating three point lights
  // on every surface in the room.
  const nozzle = new T.Vector3()
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.nozzle = { value: nozzle }
    shader.vertexShader =
      'varying vec3 vPart;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vPart = position;',
      )
    shader.fragmentShader =
      /* glsl */ `
      varying vec3 vPart;
      uniform vec3 nozzle;
    ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
      // Suggest bands of deposited layers only when they resolve on screen.
      float layer = vPart.y * 3.5;
      float detail = 1.0 - smoothstep(1.3, 4.2, fwidth(layer));
      diffuseColor.rgb *= 1.0 - 0.09 * detail * (1.0 + sin(layer));
      vec3 delta = vPart - nozzle;
      float spot = exp(-dot(delta, delta) / 780.0);
      totalEmissiveRadiance += diffuseColor.rgb * (0.048 + 0.84 * spot);`,
      )
  }
  const part = mesh(p, geo, mat, 0, 0, 0)
  // Reveal whole rows by index. Interpolate just the unfinished row so the
  // rim follows the nozzle continuously, including in the shadow pass.
  const stride = (n + 1) * 3
  let previous = 0
  return {
    nozzle,
    deposit(progress, rise) {
      part.scale.y = 1 + rise / height
      if (previous === progress) return
      const row = progress * layers
      const top = Math.ceil(row)
      const end = top * stride
      const oldEnd = Math.ceil(previous * layers) * stride
      if (oldEnd !== end && previous) {
        position.array.set(vertices.subarray(oldEnd, oldEnd + stride), oldEnd)
        position.addUpdateRange(oldEnd, stride)
      }
      for (let i = end; i < end + stride; i++) {
        position.array[i] = T.MathUtils.lerp(vertices[i], vertices[i - stride], top - row)
      }
      position.addUpdateRange(end, stride)
      position.needsUpdate = true
      geo.setDrawRange(0, top * n * 6)
      previous = progress
    },
  }
}
