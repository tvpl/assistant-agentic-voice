import { useEffect, useRef } from "react";
import { useStore } from "./store";
import type { ServerEvent } from "./types";

function wsUrl(): string {
  const key = useStore.getState().apiKey;
  const q = key ? `?key=${encodeURIComponent(key)}` : "";
  const backend = useStore.getState().backendUrl;
  if (backend) {
    // URL absoluta do backend (modo backoffice): deriva ws/wss + host.
    try {
      const u = new URL(backend);
      const proto = u.protocol === "https:" ? "wss" : "ws";
      return `${proto}://${u.host}/ws${q}`;
    } catch {
      // cai no comportamento de mesma origem se a URL for inválida
    }
  }
  const proto = location.protocol === "https:" ? "wss" : "ws";
  return `${proto}://${location.host}/ws${q}`;
}

const BASE_DELAY = 1500;
const MAX_DELAY = 15000;
const HEARTBEAT_MS = 25000;

/** Conecta ao WebSocket com reconexão resiliente e expõe um `send` com fila. */
export function useMeetingSocket() {
  const ref = useRef<WebSocket | null>(null);
  const queue = useRef<string[]>([]);
  const seq = useRef(0);
  const setConnStatus = useStore((s) => s.setConnStatus);
  // Reconecta quando o destino (backend remoto) ou a chave mudam.
  const backendUrl = useStore((s) => s.backendUrl);
  const apiKey = useStore((s) => s.apiKey);

  useEffect(() => {
    let alive = true;
    let attempts = 0;
    let heartbeat: ReturnType<typeof setInterval> | undefined;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;

    const flush = () => {
      const sock = ref.current;
      if (!sock || sock.readyState !== WebSocket.OPEN) return;
      while (queue.current.length) sock.send(queue.current.shift()!);
    };

    const connect = () => {
      setConnStatus(attempts === 0 ? "connecting" : "reconnecting");
      const socket = new WebSocket(wsUrl());
      ref.current = socket;

      socket.onopen = () => {
        attempts = 0;
        setConnStatus("connected");
        flush();
        heartbeat = setInterval(() => {
          if (socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({ command: "ping" }));
          }
        }, HEARTBEAT_MS);
      };

      socket.onclose = () => {
        if (heartbeat) clearInterval(heartbeat);
        if (!alive) return;
        setConnStatus("reconnecting");
        const delay = Math.min(BASE_DELAY * 2 ** attempts, MAX_DELAY);
        attempts += 1;
        reconnectTimer = setTimeout(connect, delay);
      };

      socket.onmessage = (e) => {
        try {
          useStore.getState().applyEvent(JSON.parse(e.data) as ServerEvent);
        } catch (err) {
          console.warn("WS: mensagem inválida ignorada", err);
        }
      };
    };

    connect();

    return () => {
      alive = false;
      if (heartbeat) clearInterval(heartbeat);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ref.current?.close();
    };
  }, [setConnStatus, backendUrl, apiKey]);

  /** Envia um comando; anexa um id de correlação e enfileira se offline. */
  const send = (msg: Record<string, unknown>) => {
    const withId = { id: `c${++seq.current}`, ...msg };
    const payload = JSON.stringify(withId);
    const sock = ref.current;
    if (sock && sock.readyState === WebSocket.OPEN) {
      sock.send(payload);
    } else {
      queue.current.push(payload);
    }
  };

  return { send };
}
