// Cifrado de los datos publicados. Lo usan la aplicación y los scripts de Node.
// AES-GCM de 256 bits con clave derivada por PBKDF2-SHA256.
const ITERACIONES = 600000;

const aB64 = bytes => {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
};
const deB64 = texto => Uint8Array.from(atob(texto), c => c.charCodeAt(0));

async function derivar(clave, salt, iterations, uso) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(clave.normalize("NFC")), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt, iterations },
    base, { name: "AES-GCM", length: 256 }, false, [uso]);
}

export async function cifrar(texto, clave) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await derivar(clave, salt, ITERACIONES, "encrypt");
  const datos = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(texto));
  return JSON.stringify({ v: 1, iter: ITERACIONES, salt: aB64(salt), iv: aB64(iv), data: aB64(new Uint8Array(datos)) });
}

// ¿El texto es un sobre generado por cifrar()?
export const estaCifrado = texto => /^\uFEFF?\s*\{"v":\d+,"iter":/.test(texto);

// Con una clave equivocada lanza un error de nombre "OperationError"
export async function descifrar(sobre, clave) {
  const s = JSON.parse(sobre);
  if (s.v !== 1) throw new Error("Versión de cifrado desconocida");
  // El número de iteraciones viene del archivo: se acota para que uno ajeno no congele la página
  if (!Number.isInteger(s.iter) || s.iter < 100000 || s.iter > 2000000) throw new Error("Parámetros de cifrado no válidos");
  const key = await derivar(clave, deB64(s.salt), s.iter, "decrypt");
  const datos = await crypto.subtle.decrypt({ name: "AES-GCM", iv: deB64(s.iv) }, key, deB64(s.data));
  return new TextDecoder().decode(datos);
}
