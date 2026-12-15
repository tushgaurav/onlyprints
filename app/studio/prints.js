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
  const n = 168,
    layers = 80,
    vertices = [],
    indices = [],
    uv = []
  for (let j = 0; j <= layers; j++) {
    const t = j / layers
    for (let i = 0; i <= n; i++) {
      const a = (2 * Math.PI * i) / n,
        r = radius(t, a, style)
      vertices.push(Math.cos(a) * r, t * height, Math.sin(a) * r)
      uv.push(i / n, t)
      const k = j * (n + 1) + i
      if (i < n && j < layers) indices.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mat = finish(color, 0.03, 0.46, { side: T.DoubleSide })
  mat.flatShading = style === 1
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
 float layer=vPrintY*6.28;
 diffuseColor.rgb *= 1.0 - .115 * (sin(layer)+1.) * (1.-smoothstep(1.,4.,fwidth(layer)));`,
    )
    shader.vertexShader =
      'varying float vPrintY;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vPrintY=position.y;',
      )
    shader.fragmentShader = 'varying float vPrintY;\n' + shader.fragmentShader
  }
  return mesh(p, geo, mat, 0, 0, 0)
}
