import * as T from 'three'
import { metalMaps, steel } from './metal.ts'
import { channelCap, perimeter } from './machining.ts'
import { localReflections, workshop } from './workshop.ts'
import { positionPlate, stemDepth } from './pose.ts'
import { layout } from './motion.ts'

export function sculpture(canvas: HTMLCanvasElement, quality: string) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: 'low-power',
  })
  renderer.setClearColor(0, 0)
  renderer.setPixelRatio(Math.min(devicePixelRatio, quality === 'low' ? 1 : 2))
  renderer.localClippingEnabled = true
  renderer.toneMapping = T.ACESFilmicToneMapping
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera()
  const env = workshop(renderer)
  scene.environment = env.texture
  scene.environmentIntensity = 1
  scene.add(new T.HemisphereLight(0xfff6e8, 0x595a60, 0.28))
  const key = new T.DirectionalLight(0xffeddd, 1.7)
  key.position.set(-12, 24, -14)
  scene.add(key)
  const fill = new T.DirectionalLight(0xe0ebff, 0.68)
  fill.position.set(10, 9, 14)
  scene.add(fill)
  const { cells, radius } = layout(quality)
  renderer.shadowMap.enabled = quality !== 'low'
  renderer.shadowMap.type = T.PCFShadowMap
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  const extent = radius + 3
  Object.assign(key.shadow.camera, {
    left: -extent,
    right: extent,
    top: extent,
    bottom: -extent,
    near: 1,
    far: 65,
  })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias = 0.013
  key.shadow.bias = -0.00015
  key.shadow.intensity = 0.72

  const sheet = metalMaps(false),
    atlas = metalMaps(true)
  const plate = steel(sheet, 0xffffff),
    frame = steel(sheet, 0xa2a3a3)
  localReflections(plate)
  localReflections(frame)
  const edge = perimeter(scene, radius, plate, frame)
  function cylinder(r: number, depth: number, y: number, m: T.Material) {
    const geometry = new T.CylinderGeometry(r, r, depth, 128)
    const uv = geometry.attributes.uv,
      position = geometry.attributes.position
    for (let i = 0; i < uv.count; i++) {
      if (Math.abs(geometry.attributes.normal.getY(i)) > 0.9)
        uv.setXY(i, position.getX(i) * 0.7, position.getZ(i) * 0.7)
    }
    const mesh = new T.Mesh(geometry, m)
    mesh.position.y = y
    mesh.receiveShadow = true
    scene.add(mesh)
  }
  const guide = new T.MeshStandardMaterial({
    color: 0x383633,
    roughness: 0.7,
    metalness: 0.64,
  })
  cylinder(edge - 0.06, 0.77, -0.535, guide)
  cylinder(edge - 0.015, 0.08, -0.89, frame)
  cylinder(radius + 0.42, 0.045, -0.137, frame)

  const bodies = steel(sheet, 0xc0c0bd)
  localReflections(bodies)
  bodies.clippingPlanes = [new T.Plane(new T.Vector3(0, 1, 0), 0.16)]
  bodies.clipShadows = true
  bodies.vertexColors = true
  const bodyGeometry = new T.BoxGeometry(0.946, stemDepth - 0.055, 0.946)
  bodyGeometry.translate(0, -0.0275, 0)
  const pos = bodyGeometry.attributes.position,
    shades = []
  for (let i = 0; i < pos.count; i++) {
    const level = pos.getY(i) > 0 ? 0.94 : 0.28
    shades.push(level, level, level)
  }
  bodyGeometry.setAttribute('color', new T.Float32BufferAttribute(shades, 3))
  const wall = new T.InstancedMesh(bodyGeometry, bodies, cells.length)
  const cap = steel(atlas, 0xffffff)
  cap.vertexColors = true
  cap.aoMap = atlas.packed
  localReflections(cap, true)
  const topGeometry = channelCap(),
    offsets = new Float32Array(cells.length * 2)
  const tops = new T.InstancedMesh(topGeometry, cap, cells.length)
  const tint = new T.Color()
  cells.forEach((c, i) => {
    const row = c.paint ? c.paint + 3 : Math.floor(c.tile / 8)
    offsets.set([c.tile % 8, 7 - row], 2 * i)
    tops.setColorAt(i, tint.setScalar(c.tone))
    wall.setColorAt(i, tint)
  })
  topGeometry.setAttribute('plate', new T.InstancedBufferAttribute(offsets, 2))
  const indexByCell = new Map(cells.map((c, i) => [c.x + 64 * c.z, i]))
  const neighbors = new Int16Array(cells.length * 4)
  cells.forEach((c, i) => {
    const key = c.x + 64 * c.z
    ;[-1, 1, 64, -64].forEach(
      (step, d) => (neighbors[4 * i + d] = indexByCell.get(key + step) ?? -1),
    )
  })
  const contact = new T.InstancedBufferAttribute(
    new Uint8Array(cells.length * 4),
    4,
    true,
  )
  contact.setUsage(T.DynamicDrawUsage)
  topGeometry.setAttribute('contact', contact)
  for (const mesh of [wall, tops]) {
    mesh.castShadow = mesh.receiveShadow = true
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled = false
    scene.add(mesh)
  }
  // Project each back corner at the larger of its radial and horizontal travel limits.
  const aimHeight = 0.16
  const topExtent = cells.reduce((extent, cell) => {
    const peak = 6 * (1 - 0.46 * Math.min(cell.r, cell.u))
    return Math.max(extent, peak + 0.097 - aimHeight - cell.z + 0.48)
  }, 0)
  const verticalExtent =
    (Math.max(topExtent, edge + 0.94 + aimHeight) + 0.35) * Math.SQRT1_2
  camera.position.set(0, 30 + aimHeight, 30)
  camera.lookAt(0, aimHeight, 0)
  camera.near = 0.1
  camera.far = 100
  const matrix = new T.Matrix4()
  function draw(h: Float32Array) {
    cells.forEach((c, i) =>
      positionPlate(wall, tops, matrix, i, c.x, c.z, h[i]),
    )
    wall.instanceMatrix.needsUpdate = tops.instanceMatrix.needsUpdate = true
    for (let k = 0; k < neighbors.length; k++) {
      const j = neighbors[k]
      contact.array[k] =
        j < 0
          ? 0
          : Math.round(
              255 * Math.min(1, 0.1 + Math.max(0, h[j] - h[k >> 2]) * 1.8),
            )
    }
    contact.needsUpdate = true
    renderer.render(scene, camera)
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight,
      aspect = w / Math.max(1, h)
    const half = Math.max(verticalExtent, (edge + 0.65) / aspect)
    Object.assign(camera, {
      top: half,
      bottom: -half,
      right: half * aspect,
      left: -half * aspect,
    })
    camera.updateProjectionMatrix()
    renderer.setSize(w, h, false)
  }
  resize()
  return {
    cells,
    draw,
    resize,
    dispose() {
      const materials = new Set<T.Material>()
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose()
          materials.add(o.material)
          if (o instanceof T.InstancedMesh) o.dispose()
        }
      })
      materials.forEach((m) => m.dispose())
      for (const maps of [sheet, atlas])
        Object.values(maps).forEach((t) => t.dispose())
      key.shadow.dispose()
      env.dispose()
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
