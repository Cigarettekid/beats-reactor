import * as T from 'three'

// The probe contains only off-camera workshop luminaires. Each face has a dark
// surround, which remains visible in the reflection even on polished steel.
export function workshop(renderer: T.WebGLRenderer) {
  const room = new T.Scene()
  room.background = new T.Color(0.3, 0.31, 0.33)
  const panelGeometry = new T.PlaneGeometry()
  function panel(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    color: T.Color,
  ) {
    const p = new T.Mesh(panelGeometry, new T.MeshBasicMaterial({ color }))
    p.position.set(x, y, z)
    p.lookAt(0, 0, 0)
    p.scale.set(w, h, 1)
    room.add(p)
  }
  panel(-8, 18, -17, 13, 8, new T.Color(5.6, 5.0, 4.4))
  panel(10, 17, -14, 5, 15, new T.Color(3.1, 3.4, 3.8))
  panel(-18, 4, 5, 9, 14, new T.Color(2.5, 2.35, 2.1))
  panel(-7, -15, 19, 16, 7, new T.Color(1.45, 1.4, 1.34))
  panel(4, 2, 22, 24, 5, new T.Color(1.1, 1.2, 1.35))
  panel(19, 0, 3, 14, 12, new T.Color(0.065, 0.07, 0.08))
  const pm = new T.PMREMGenerator(renderer)
  const env = pm.fromScene(room, 0.012, 0.1, 100, { size: 128 })
  pm.dispose()
  panelGeometry.dispose()
  room.children.forEach((p) =>
    (p as T.Mesh<T.PlaneGeometry, T.MeshBasicMaterial>).material.dispose(),
  )
  return env
}

// Localize the reflection probe so the overhead strips travel across adjacent
// caps in an orthographic view and move across a block as it rises.
export function localReflections(
  material: T.MeshStandardMaterial,
  atlas = false,
) {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 probePosition;\n' +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
      vec4 probeVertex = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        probeVertex = instanceMatrix * probeVertex;
      #endif
      probePosition = (modelMatrix * probeVertex).xyz;`,
      )
    if (atlas) {
      shader.vertexShader =
        'attribute vec2 plate; attribute vec4 contact; varying vec4 nearWalls; varying vec2 faceUv;\n' +
        shader.vertexShader.replace(
          '#include <uv_vertex>',
          `#include <uv_vertex>
        faceUv=uv; nearWalls=contact;
        vMapUv = (plate + .015 + .97*uv)/8.;
        vNormalMapUv = vRoughnessMapUv = vMetalnessMapUv = vAoMapUv = vMapUv;`,
        )
    }
    if (atlas)
      shader.fragmentShader =
        'varying vec4 nearWalls; varying vec2 faceUv;\n' +
        shader.fragmentShader.replace(
          '#include <aomap_fragment>',
          T.ShaderChunk.aomap_fragment.replace(
            'reflectedLight.indirectDiffuse *= ambientOcclusion;',
            `vec4 distances=vec4(faceUv.x,1.-faceUv.x,faceUv.y,1.-faceUv.y);
        ambientOcclusion *= 1.-min(.52,dot(nearWalls,exp(-9.*distances))*.52);
        reflectedLight.indirectDiffuse *= ambientOcclusion;`,
          ),
        )
    shader.fragmentShader =
      'varying vec3 probePosition;\n' +
      shader.fragmentShader.replace(
        '#include <envmap_physical_pars_fragment>',
        T.ShaderChunk.envmap_physical_pars_fragment.replace(
          'vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec',
          `vec3 bounds = vec3(22.,18.,22.);
        vec3 ray = mix(vec3(-1.),vec3(1.),step(vec3(0.),reflectVec))*max(abs(reflectVec),vec3(.0001));
        vec3 hit = (sign(ray)*bounds - probePosition)/ray;
        reflectVec = normalize(probePosition + min(hit.x,min(hit.y,hit.z))*ray);
        vec4 envMapColor = textureLod( envMap, envMapRotation * reflectVec`,
        ),
      )
  }
  material.customProgramCacheKey = () => (atlas ? 'workshop-atlas' : 'workshop')
}
