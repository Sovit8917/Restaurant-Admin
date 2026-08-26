"use client";

// Subscribes the admin panel to the backend's live `staff:<restaurantId>` WebSocket
// channel (see backend/src/modules/realtime/routes.js) and fan-outs events to any
// number of listeners via a tiny pub/sub, so multiple pages/components can each
// react to the same socket without opening multiple connections.

import { useEffect, useRef, useState } from "react";
import { API_URL } from "./api";

type RealtimeEvent = { event: string; payload: unknown; ts: string };
type Listener = (payload: unknown) => void;

class RealtimeHub {
  private socket: WebSocket | null = null;
  private listeners = new Map<string, Set<Listener>>();
  private statusListeners = new Set<(status: ConnectionStatus) => void>();
  private status: ConnectionStatus = "connecting";
  private reconnectDelay = 1000;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private manuallyClosed = false;
  private connecting = false;

  connect() {
    if (this.socket || this.connecting || typeof window === "undefined") return;
    this.connecting = true;
    this.setStatus("connecting");

    // The staff JWT lives in an httpOnly cookie the client can't read; this
    // hands us a short-lived copy of it purely so the native WebSocket API
    // (which can't send an Authorization header on the handshake) can
    // authenticate, matching the backend's ?token= query-param scheme.
    fetch("/api/auth/ws-token", { credentials: "same-origin" })
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then(({ token }: { token: string }) => {
        this.connecting = false;
        if (this.manuallyClosed) return;
        const wsUrl = API_URL.replace(/^http/, "ws");
        const socket = new WebSocket(`${wsUrl}/ws/staff?token=${encodeURIComponent(token)}`);
        this.attach(socket);
      })
      .catch(() => {
        this.connecting = false;
        this.setStatus("disconnected");
      });
  }

  private attach(socket: WebSocket) {
    this.socket = socket;

    socket.onopen = () => {
      this.reconnectDelay = 1000;
      this.setStatus("connected");
    };

    socket.onmessage = (raw) => {
      try {
        const msg: RealtimeEvent = JSON.parse(raw.data);
        this.listeners.get(msg.event)?.forEach((fn) => fn(msg.payload));
        this.listeners.get("*")?.forEach((fn) => fn(msg));
      } catch {
        // ignore malformed frames
      }
    };

    socket.onclose = () => {
      this.socket = null;
      this.setStatus("disconnected");
      if (!this.manuallyClosed) this.scheduleReconnect();
    };

    socket.onerror = () => {
      socket.close();
    };
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.reconnectDelay = Math.min(this.reconnectDelay * 1.6, 15000);
      this.connect();
    }, this.reconnectDelay);
  }

  private setStatus(status: ConnectionStatus) {
    this.status = status;
    this.statusListeners.forEach((fn) => fn(status));
  }

  getStatus() {
    return this.status;
  }

  on(event: string, fn: Listener) {
    if (!this.listeners.has(event)) this.listeners.set(event, new Set());
    this.listeners.get(event)!.add(fn);
    return () => {
      this.listeners.get(event)?.delete(fn);
    };
  }

  onStatus(fn: (status: ConnectionStatus) => void) {
    this.statusListeners.add(fn);
    return () => {
      this.statusListeners.delete(fn);
    };
  }

  disconnect() {
    this.manuallyClosed = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.socket?.close();
    this.socket = null;
  }
}

export type ConnectionStatus = "connecting" | "connected" | "disconnected";

// Single shared instance for the whole app (module-level singleton).
export const realtimeHub = new RealtimeHub();

/** Subscribe to a specific realtime event (e.g. "order:new", "table:occupied"). */
export function useRealtimeEvent<T = unknown>(event: string, handler: (payload: T) => void) {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    realtimeHub.connect();
    const unsubscribe = realtimeHub.on(event, (payload) => handlerRef.current(payload as T));
    return unsubscribe;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [event]);
}

/** Live connection status ("connected" / "connecting" / "disconnected") for a status pill. */
export function useRealtimeStatus(): ConnectionStatus {
  const [status, setStatus] = useState<ConnectionStatus>(realtimeHub.getStatus());
  useEffect(() => {
    realtimeHub.connect();
    return realtimeHub.onStatus(setStatus);
  }, []);
  return status;
}
