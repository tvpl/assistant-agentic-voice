import { useEffect, useRef } from "react";
import { useStore } from "./store";
import type { ServerEvent } from "./types";

function wsUrl(): string {
  const proto = location.protocol === "https:" ? "wss" : "ws";
  return `${proto}://${location.host}/ws`;
}

/** Conecta ao WebSocket, aplica eventos no store e expõe um `send`. */
export function useMeetingSocket() {
  const ref = useRef<WebSocket | null>(null);
  const applyEvent = useStore((s) => s.applyEvent);
  const setConnected = useStore((s) => s.setConnected);

  useEffect(() => {
    let alive = true;
    let socket: WebSocket;

    const connect = () => {
      socket = new WebSocket(wsUrl());
      ref.current = socket;
      socket.onopen = () => setConnected(true);
      socket.onclose = () => {
        setConnected(false);
        if (alive) setTimeout(connect, 1500); // reconexão simples
      };
      socket.onmessage = (e) => {
        try {
          applyEvent(JSON.parse(e.data) as ServerEvent);
        } catch {
          /* ignore */
        }
      };
    };
    connect();

    return () => {
      alive = false;
      socket?.close();
    };
  }, [applyEvent, setConnected]);

  const send = (msg: Record<string, unknown>) => {
    ref.current?.send(JSON.stringify(msg));
  };

  return { send };
}
