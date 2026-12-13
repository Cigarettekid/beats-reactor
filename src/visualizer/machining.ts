import * as T from 'three'

// Each closed strip has its own face normals so the machined chamfers catch light.
export function channelCap() {
  const positions: number[] = [],
    uvs: number[] = [],
    shades: number[] = []
  const profiles = [
    { r: 0.48, y: -0.056, square: true, shade: 0.69 },
    { r: 0.48, y: -0.028, square: true, shade: 0.88 },
    { r: 0.453, y: 0, square: true, shade: 1 },
    { r: 0.088, y: 0, square: false, shade: 1 },
    { r: 0.059, y: -0.027, square: false, shade: 0.72 },
    { r: 0.059, y: -0.051, square: false, shade: 0.38 },
    { r: 0, y: -0.051, square: false, shade: 0.24 },
  ]
  function vertex(row: number, i: number) {
    const p = profiles[row],
      a = (i * Math.PI) / 8
    const dx = Math.cos(a),
      dz = Math.sin(a)
    const r = p.square ? p.r / Math.max(Math.abs(dx), Math.abs(dz)) : p.r
    const x = r * dx,
      z = r * dz
    positions.push(x, p.y, z)
    uvs.push(0.5 + x, 0.5 - z)
    shades.push(p.shade, p.shade, p.shade)
  }
  for (let row = 0; row < profiles.length - 1; row++)
    for (let i = 0; i < 16; i++) {
      vertex(row, i)
      vertex(row + 1, i)
      vertex(row, i + 1)
      if (row < profiles.length - 2) {
        vertex(row, i + 1)
        vertex(row + 1, i)
        vertex(row + 1, i + 1)
      }
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2))
  g.setAttribute('color', new T.Float32BufferAttribute(shades, 3))
  g.computeVertexNormals()
  return g
}

function sector(
  inner: number,
  outer: number,
  angle: number,
  height: number,
  bevel: number,
) {
  const outline = new T.Shape()
  outline.absarc(0, 0, outer, 0, angle, false)
  outline.absarc(0, 0, inner, angle, 0, true)
  outline.closePath()
  const g = new T.ExtrudeGeometry(outline, {
    depth: height,
    curveSegments: 6,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    steps: 1,
  })
  g.rotateX(-Math.PI / 2)
  return g
}

export function perimeter(
  scene: T.Scene,
  radius: number,
  plate: T.MeshStandardMaterial,
  frame: T.MeshStandardMaterial,
) {
  const inner = radius + 0.41,
    outer = inner + 0.93,
    n = 40,
    pitch = (2 * Math.PI) / n
  function repeat(
    g: T.BufferGeometry,
    m: T.Material,
    count: number,
    place: (o: T.Object3D, i: number) => void,
  ) {
    const batch = new T.InstancedMesh(g, m, count),
      o = new T.Object3D(),
      tone = new T.Color()
    for (let i = 0; i < count; i++) {
      place(o, i)
      o.updateMatrix()
      batch.setMatrixAt(i, o.matrix)
      batch.setColorAt(
        i,
        tone.setScalar(0.81 + 0.19 * Math.pow(Math.sin(i * 51.2), 2)),
      )
    }
    batch.castShadow = batch.receiveShadow = true
    scene.add(batch)
  }
  function course(
    a: number,
    b: number,
    y: number,
    h: number,
    bevel: number,
    offset: number,
    m: T.Material,
  ) {
    const gap = (0.045 + bevel * 2) / a
    repeat(sector(a, b, pitch - gap, h, bevel), m, n, (o, i) => {
      o.rotation.y = i * pitch + offset
      o.position.y = y
    })
  }
  course(inner - 1.32, inner + 0.08, -0.2, 0.115, 0.012, pitch * 0.5, frame)
  course(inner - 0.05, outer, -0.88, 0.57, 0.024, pitch * 0.5, frame)
  course(inner, outer + 0.025, -0.28, 0.25, 0.023, 0, plate)
  // Seated washers and hex heads sit on the outer edge of each cover plate.
  const hardware = new T.MeshStandardMaterial({
    color: 0x8b8271,
    metalness: 0.9,
    roughness: 0.37,
  })
  for (const head of [false, true]) {
    const r = head ? 0.062 : 0.095
    repeat(
      new T.CylinderGeometry(
        head ? r * 0.85 : r,
        r,
        head ? 0.046 : 0.022,
        head ? 6 : 12,
      ),
      head ? hardware : frame,
      n * 2,
      (o, i) => {
        const a = (Math.floor(i / 2) + (i % 2 ? 0.84 : 0.14)) * pitch
        o.position.set(
          Math.cos(a) * (outer - 0.23),
          head ? 0.045 : 0.014,
          -Math.sin(a) * (outer - 0.23),
        )
        o.rotation.y = a
      },
    )
  }
  return outer
}
