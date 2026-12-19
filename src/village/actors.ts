// Match the scene's backing pixels and camera while keeping the actor layer transparent.
export function actorFrame(scene: CanvasRenderingContext2D, layer: HTMLCanvasElement) {
  const { width, height } = scene.canvas
  if (layer.width !== width) layer.width = width
  if (layer.height !== height) layer.height = height
  const ctx = layer.getContext('2d')!
  ctx.resetTransform()
  ctx.clearRect(0, 0, width, height)
  ctx.setTransform(scene.getTransform())
  return ctx
}

export function scenePhoto(scene: HTMLCanvasElement, layer: HTMLCanvasElement) {
  const photo = document.createElement('canvas')
  photo.width = scene.width
  photo.height = scene.height
  const ctx = photo.getContext('2d')!
  ctx.drawImage(scene, 0, 0)
  ctx.drawImage(layer, 0, 0)
  return photo
}
