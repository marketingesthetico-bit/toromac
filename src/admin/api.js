// Cliente de la API del panel. Los errores llevan el mensaje ya redactado.
export class ApiError extends Error {
  constructor(status, data) {
    super(data.message || 'No se ha podido conectar. Comprueba tu conexión e inténtalo de nuevo.');
    this.status = status;
    this.code = data.error || 'network';
    this.issues = data.issues || [];
  }
}

let onExpired = () => {};
export const setOnExpired = (fn) => {
  onExpired = fn;
};

async function request(url, init) {
  let r;
  try {
    r = await fetch(url, init);
  } catch {
    throw new ApiError(0, {});
  }
  const data = await r.json().catch(() => ({}));
  if (r.ok) return data;
  if (r.status === 401 && data.error === 'auth') onExpired();
  throw new ApiError(r.status, data);
}

export const get = (r, params = {}) => request(`/api/shop-admin?${new URLSearchParams({ r, ...params })}`);
export const post = (action, body = {}) =>
  request('/api/shop-admin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, action }),
  });

// Reduce la foto en el propio móvil u ordenador antes de subirla.
export async function uploadImage(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error(`«${file.name}» no se puede leer. Usa una foto JPG, PNG o WebP.`);
  }
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blobOf = (type) => new Promise((ok) => canvas.toBlob(ok, type, 0.86));
  let blob = await blobOf('image/webp');
  if (blob?.type !== 'image/webp') blob = await blobOf('image/jpeg'); // Safari antiguo
  const data = await new Promise((ok, ko) => {
    const reader = new FileReader();
    reader.onload = () => ok(String(reader.result).split(',')[1]);
    reader.onerror = ko;
    reader.readAsDataURL(blob);
  });
  return (await post('image.upload', { data })).url;
}

// Borradores: lo que se está editando no se pierde al cambiar de pantalla.
const KEY = 'toromac-admin-draft:';
export const drafts = {
  get(id) {
    try {
      return JSON.parse(sessionStorage.getItem(KEY + id) || 'null');
    } catch {
      return null;
    }
  },
  set(id, value) {
    try {
      if (value) sessionStorage.setItem(KEY + id, JSON.stringify(value));
      else sessionStorage.removeItem(KEY + id);
    } catch {
      // almacenamiento no disponible
    }
  },
};
