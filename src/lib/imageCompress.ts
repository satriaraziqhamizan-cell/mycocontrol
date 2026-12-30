const MAX_EDGE_PX = 1280;
const TARGET_MAX_BYTES = 200 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Gagal membaca berkas gambar.'));
    };
    img.src = objectUrl;
  });
}

function approximateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  return Math.ceil((base64.length * 3) / 4);
}

/**
 * Mengompres foto di browser: maks 1280 px sisi panjang, JPEG kualitas ~0.7,
 * menurunkan kualitas bertahap bila diperlukan agar hasil < 200 KB.
 */
export async function compressObservationPhoto(file: File): Promise<string> {
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error('Format foto harus JPG, PNG, atau WebP.');
  }

  const img = await loadImage(file);
  const longest = Math.max(img.naturalWidth, img.naturalHeight);
  let scale = longest > MAX_EDGE_PX ? MAX_EDGE_PX / longest : 1;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Peramban tidak mendukung kompresi gambar.');
  }

  let dataUrl = '';
  const qualities = [0.7, 0.58, 0.48, 0.38, 0.3];

  for (let pass = 0; pass < 3; pass += 1) {
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.width = width;
    canvas.height = height;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    for (const quality of qualities) {
      dataUrl = canvas.toDataURL('image/jpeg', quality);
      if (approximateDataUrlBytes(dataUrl) <= TARGET_MAX_BYTES) {
        return dataUrl;
      }
    }

    // Jika masih > 200 KB, kecilkan resolusi sedikit lagi
    scale *= 0.78;
  }

  if (approximateDataUrlBytes(dataUrl) > 290 * 1024) {
    throw new Error('Ukuran foto setelah kompresi masih terlalu besar. Pilih foto yang lebih sederhana.');
  }

  return dataUrl;
}
