/** Guarda os PDFs no navegador, só na simulação. O localStorage não comporta um livro. */
const abrir = () =>
  new Promise<IDBDatabase>((ok, falhou) => {
    const pedido = indexedDB.open('CCA_PDFS', 1);
    pedido.onupgradeneeded = () => pedido.result.createObjectStore('livros');
    pedido.onsuccess = () => ok(pedido.result);
    pedido.onerror = () => falhou(pedido.error);
  });

async function usar<T>(
  modo: IDBTransactionMode,
  acao: (s: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const banco = await abrir();
  try {
    return await new Promise<T>((ok, falhou) => {
      const t = banco.transaction('livros', modo);
      const pedido = acao(t.objectStore('livros'));
      t.oncomplete = () => ok(pedido.result);
      t.onerror = t.onabort = () => falhou(t.error);
    });
  } finally {
    banco.close();
  }
}

// Bytes, e não Blob: o Safari em janela privada recusa guardar Blob.
export const guardarPdf = (id: number, bytes: ArrayBuffer) =>
  usar('readwrite', (s) => s.put(bytes, id));
export const lerPdf = (id: number) =>
  usar<ArrayBuffer | undefined>(
    'readonly',
    (s) => s.get(id) as IDBRequest<ArrayBuffer | undefined>,
  );
export const apagarPdf = (id: number) => usar('readwrite', (s) => s.delete(id));
export const apagarPdfs = () => usar('readwrite', (s) => s.clear());
