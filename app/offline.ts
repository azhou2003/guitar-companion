import { useEffect, useState } from "react";

export function useOfflineReady() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (
      process.env.NODE_ENV !== "production" ||
      !("serviceWorker" in navigator)
    )
      return;
    const workers = navigator.serviceWorker;
    let channel: MessageChannel | undefined;
    let disposed = false;
    function check() {
      if (disposed) return;
      channel?.port1.close();
      setReady(false);
      const controller = workers.controller;
      if (!controller) return;
      channel = new MessageChannel();
      channel.port1.onmessage = ({ data }) => {
        if (!disposed && controller === workers.controller)
          setReady(data === true);
      };
      try {
        controller.postMessage("offline-ready", [channel.port2]);
      } catch {
        channel.port1.close();
      }
    }
    function foreground() {
      if (!document.hidden) check();
    }
    workers.addEventListener("controllerchange", check);
    window.addEventListener("pageshow", check);
    window.addEventListener("offline", check);
    window.addEventListener("online", check);
    document.addEventListener("visibilitychange", foreground);
    check();
    void workers
      .register("/sw.js", { updateViaCache: "none" })
      .then(() => workers.ready)
      .then(check)
      .catch(() => {});
    return () => {
      disposed = true;
      channel?.port1.close();
      workers.removeEventListener("controllerchange", check);
      window.removeEventListener("pageshow", check);
      window.removeEventListener("offline", check);
      window.removeEventListener("online", check);
      document.removeEventListener("visibilitychange", foreground);
    };
  }, []);

  return ready;
}
