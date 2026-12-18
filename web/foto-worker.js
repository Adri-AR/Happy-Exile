// Comprime la memoria del motor recién arrancado y la guarda en la caché del navegador (ver motor-worker.js).
// Va en su propio hilo para no frenar ni la pantalla ni los cálculos. Termina solo.
onmessage = async ev => {
  const { v, mem } = ev.data;
  try {
    const cache = await caches.open('happyexile-motor-' + v);
    if (await cache.match('motor/foto-motor')) return postMessage('ya');
    const cuerpo = new Blob([mem]).stream().pipeThrough(new CompressionStream('gzip'));
    const datos = await new Response(cuerpo).blob();
    await cache.put('motor/foto-motor', new Response(datos, { headers: { 'x-memoria': String(mem.byteLength) } }));
    postMessage('ok');
  } catch (e) { postMessage('mal'); }
};
