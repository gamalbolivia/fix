/** Vacía la cola al volver la señal o cuando el service worker lo pide. Devuelve la función para desconectar. */
export function attachOutboxFlush(win: EventTarget, sw: EventTarget | null, flush: () => void): () => void {
  const onOnline = () => flush();
  const onMessage = (e: Event) => { if ((e as MessageEvent).data?.type === "flush") flush(); };
  win.addEventListener("online", onOnline);
  sw?.addEventListener("message", onMessage);
  return () => {
    win.removeEventListener("online", onOnline);
    sw?.removeEventListener("message", onMessage);
  };
}
