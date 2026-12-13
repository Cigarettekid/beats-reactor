import * as T from 'three'
import { random } from './motion.ts'

const tileSize = 96
const paint = [
  [161, 157, 150],
  [139, 58, 46],
  [181, 143, 56],
  [79, 108, 78],
  [71, 99, 114],
]

// RGB holds albedo, the parameter texture packs cavity, roughness and metalness,
// and the tangent-space normals come from the same scored surface as the wear.
export function metalMaps(atlas: boolean) {
  const count = atlas ? 8 : 1,
    width = tileSize * count
  function surface() {
    const c = document.createElement('canvas')
    c.width = c.height = width
    return c.getContext('2d')!
  }
  const color = surface(),
    params = surface(),
    normal = surface()
  for (let tile = 0; tile < count * count; tile++) {
    const rng = random(3109 + tile * 913),
      size = tileSize
    const ox = (tile % count) * size,
      oy = Math.floor(tile / count) * size
    const kind = Math.max(0, Math.floor(tile / 8) - 3)
    const base = paint[kind],
      phase = rng() * 6.28,
      angle = (rng() - 0.5) * 0.8
    const polish = rng() * 0.18,
      tint = rng() * 18 - 9
    const height = new Float32Array(size * size)
    const score = new Float32Array(size * size)
    for (let s = 0; s < 85; s++) {
      const x = rng() * size,
        y = rng() * size,
        length = 2 + rng() * 36
      const slope = s % 5 ? angle : rng() * 2 - 1,
        depth = rng() * 0.65
      for (let k = 0; k < length; k++) {
        const px = Math.floor(x + k) % size,
          py = (Math.floor(y + k * slope) + size) % size
        score[py * size + px] = depth * Math.sin((Math.PI * k) / length)
      }
    }
    const rgb = color.createImageData(size, size),
      orm = params.createImageData(size, size)
    const normals = normal.createImageData(size, size)
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const i = y * size + x,
          u = (x / size) * 2 * Math.PI,
          v = (y / size) * 2 * Math.PI
        const cloud =
          0.5 * Math.sin(u + Math.cos(v + phase)) +
          0.3 * Math.cos(2 * v - u + phase) +
          0.2 * Math.sin(3 * u + 2 * v)
        const brush = Math.sin(32 * v + Math.sin(u) * 3 + phase)
        const edge = Math.min(x, y, size - 1 - x, size - 1 - y)
        const nick = score[i],
          grit = rng() - 0.5
        const worn =
          kind > 0 &&
          ((edge < 2 + cloud * 2 && grit + cloud > 0.06) || nick > 0.48)
        const rust = Math.max(0, cloud - 0.48) * (edge < 8 || !atlas ? 1 : 0.4)
        const grime = atlas ? Math.max(0, 1 - edge / 7) * (1 - cloud) : 0
        const value =
          tint + cloud * 7 + grit * 12 + brush * 3 + nick * 26 - grime * 15
        for (let k = 0; k < 3; k++)
          rgb.data[4 * i + k] =
            (worn ? paint[0][k] : base[k]) + value - rust * k * 20
        rgb.data[4 * i + 3] = 255
        orm.data.set(
          [
            255 - grime * 25,
            255 *
              (0.28 +
                polish +
                cloud * 0.04 +
                (kind && !worn ? 0.14 : 0) +
                rust * 0.23 -
                nick * 0.19),
            kind && !worn ? 35 : 244 - rust * 95,
            255,
          ],
          4 * i,
        )
        height[i] = 0.018 * brush + grit * 0.035 - nick * 0.9 + 0.34 * cloud
      }
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const i = y * size + x
        normals.data.set(
          [
            128 + 105 * (height[i] - height[y * size + ((x + 1) % size)]),
            128 + 105 * (height[((y + 1) % size) * size + x] - height[i]),
            254,
            255,
          ],
          4 * i,
        )
      }
    color.putImageData(rgb, ox, oy)
    params.putImageData(orm, ox, oy)
    normal.putImageData(normals, ox, oy)
    if (atlas) {
      color.font = 'bold 12px monospace'
      color.textAlign = 'center'
      color.fillStyle = 'rgba(32,29,25,.82)'
      color.fillText(
        String(32 + (tile % 8)) + ' ' + String(16 + ((tile >> 3) % 4)),
        ox + 48,
        oy + 78,
      )
    }
  }
  const [map, packed, normalMap] = [color, params, normal].map((ctx) => {
    const texture = new T.CanvasTexture(ctx.canvas)
    texture.wrapS = texture.wrapT = T.RepeatWrapping
    texture.anisotropy = 4
    return texture
  })
  map.colorSpace = T.SRGBColorSpace
  return { map, packed, normalMap }
}

export function steel(maps: ReturnType<typeof metalMaps>, tint: number) {
  return new T.MeshStandardMaterial({
    color: tint,
    map: maps.map,
    metalness: 1,
    roughness: 1,
    roughnessMap: maps.packed,
    metalnessMap: maps.packed,
    normalMap: maps.normalMap,
    normalScale: new T.Vector2(0.68, 0.68),
  })
}
