import type { FunctionArgs } from "convex/server";
import type { api } from "../../../convex/_generated/api";
type Photo = FunctionArgs<typeof api.photos.save>;
export async function sendPhoto(
  file: File,
  target: Photo["target"],
  data: Photo["data"],
  upload: (args: Photo) => Promise<unknown>,
) {
  if (
    file.size > 5 * 1024 * 1024 ||
    !["image/jpeg", "image/png", "image/webp"].includes(file.type)
  )
    throw Error("Select a JPG, PNG or WebP under 5 MB");
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 448 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    const width = (canvas.width = Math.max(
      1,
      Math.round(bitmap.width * scale),
    ));
    const height = (canvas.height = Math.max(
      1,
      Math.round(bitmap.height * scale),
    ));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw Error("Photo processing unavailable");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    const pixels = ctx.getImageData(0, 0, width, height).data.buffer;
    await upload({ target, data, width, height, pixels });
  } finally {
    bitmap.close();
  }
}
