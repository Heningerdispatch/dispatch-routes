// Private file storage for documents (safety manual, policies, SDS): files are split into ~700 KB pieces and kept in the database
// (sfiles/{id} = { name, type, size, parts }, sfileparts/{id}_{n} = { b64 }), so only signed-in staff can open them. The real database also keeps
// the pieces in its offline cache, so a document opened once can be read again without signal.
// The test copy's made-up database lives in the browser and is too small for big files, so there the pieces go in IndexedDB instead.
const PART = 700 * 1024;
const urls = {};

const b64of = buf => { let s = ''; const a = new Uint8Array(buf); for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
const bytesOf = b64 => { const s = atob(b64), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; };

// Test copy: IndexedDB
const idb = () => new Promise((res, rej) => { const r = indexedDB.open('hl-test-files', 1); r.onupgradeneeded = () => r.result.createObjectStore('f'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const idbDo = async (mode, fn) => { const db = await idb(); return new Promise((res, rej) => { const tx = db.transaction('f', mode), st = tx.objectStore('f'), r = fn(st); tx.oncomplete = () => res(r && r.result); tx.onerror = () => rej(tx.error); }); };

export async function putFile(be, id, file, onProg = () => {}) {
  const buf = await file.arrayBuffer(), n = Math.max(1, Math.ceil(buf.byteLength / PART));
  if (be.kind === 'mock') { await idbDo('readwrite', st => st.put(new Blob([buf], { type: file.type }), id)); onProg(1); }
  else for (let i = 0; i < n; i++) { await be.set(`sfileparts/${id}_${i}`, { fid: id, i, b64: b64of(buf.slice(i * PART, (i + 1) * PART)) }); onProg((i + 1) / n); }
  await be.set('sfiles/' + id, { name: file.name || 'file', type: file.type || 'application/pdf', size: buf.byteLength, parts: n, at: Date.now() });
  return { size: buf.byteLength, parts: n };
}
export async function getFileBlob(be, id, onProg = () => {}) {
  if (be.kind === 'mock') { const b = await idbDo('readonly', st => st.get(id)); if (!b) throw new Error('File not found in this browser (test copy files are kept per browser)'); return b; }
  const m = await be.get('sfiles/' + id); if (!m) throw new Error('File not found');
  let done = 0; const parts = await Promise.all(Array.from({ length: m.parts }, (_, i) => be.get(`sfileparts/${id}_${i}`).then(p => { onProg(++done / m.parts); if (!p) throw new Error('Part of the file is missing'); return bytesOf(p.b64); })));
  return new Blob(parts, { type: m.type });
}
export async function fileURL(be, id, onProg) { if (!urls[id]) urls[id] = URL.createObjectURL(await getFileBlob(be, id, onProg)); return urls[id]; }
export async function delFile(be, id, parts) {
  if (be.kind === 'mock') await idbDo('readwrite', st => st.delete(id));
  else for (let i = 0; i < (parts || 0); i++) await be.del(`sfileparts/${id}_${i}`);
  await be.del('sfiles/' + id).catch(() => {});
  if (urls[id]) { URL.revokeObjectURL(urls[id]); delete urls[id]; }
}
