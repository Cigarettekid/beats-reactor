import type { InstancedMesh, Matrix4 } from 'three'
export const stemDepth = 6.23
export function positionPlate(
  wall: InstancedMesh,
  cap: InstancedMesh,
  matrix: Matrix4,
  i: number,
  x: number,
  z: number,
  rise: number,
) {
  const surface = rise + 0.095
  wall.setMatrixAt(i, matrix.makeTranslation(x, surface - stemDepth / 2, z))
  cap.setMatrixAt(i, matrix.makeTranslation(x, surface + 0.002, z))
}
