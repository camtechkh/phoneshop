'use client';
function loadImg(file: File): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file);
    const im = new Image();
    im.onload = () => { URL.revokeObjectURL(url); res(im); };
    im.onerror = () => { URL.revokeObjectURL(url); rej(new Error('មិនអាចបើករូបភាពបានទេ')); };
    im.src = url;
  });
}
function draw(im: HTMLImageElement, max: number, q: number) {
  const k = Math.min(1, max / Math.max(im.width, im.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
  const x = c.getContext('2d')!;
  x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  x.drawImage(im, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', q);
}
export async function compressImage(file: File): Promise<{ name: string; data: string; thumb: string }> {
  if (!file.type.startsWith('image/')) throw new Error('សូមជ្រើសឯកសាររូបភាពតែប៉ុណ្ណោះ');
  const im = await loadImg(file);
  return { name: file.name, data: draw(im, 1280, 0.82), thumb: draw(im, 160, 0.7) };
}
