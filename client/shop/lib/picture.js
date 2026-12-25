// Re-encode selected images locally. Only the resized JPEG leaves the device.
export async function picture(file, logo = false) {
  if (
    !file ||
    !/^image\/(png|jpeg|webp)$/.test(file.type) ||
    file.size > 10 * 1024 * 1024
  )
    throw Error("Choose a JPG, PNG or WebP up to 10 MB.");
  const img = await createImageBitmap(file);
  try {
    const w = img.width,
      h = img.height;
    if (!w || !h || w * h > 42000000)
      throw Error("Choose an image below 42 megapixels.");
    const canvas = document.createElement("canvas"),
      ctx = canvas.getContext("2d");
    for (
      let edge = logo ? 600 : 1200;
      edge >= 300;
      edge = Math.floor(edge * 0.75)
    ) {
      const scale = Math.min(1, edge / Math.max(w, h));
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const encoded = canvas.toDataURL("image/jpeg", 0.86).split(",")[1];
      if (encoded.length < (logo ? 100000 : 235000)) return encoded;
    }
    throw Error("Choose a smaller image.");
  } finally {
    img.close();
  }
}
export const dataPhoto = (s) => "data:image/jpeg;base64," + s;
export function copyKey(value) {
  return navigator.clipboard.writeText(value);
}
