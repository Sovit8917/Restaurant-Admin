"use client";

import { useRef } from "react";
import { QRCodeCanvas } from "qrcode.react";
import type { RestaurantTable } from "@/lib/types";
import { Button, Modal } from "@/components/ui";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3001";

export function tableQrUrl(table: RestaurantTable) {
  return `${APP_URL}/t/${table.qr_token}`;
}

export default function TableQrModal({
  table,
  open,
  onClose
}: {
  table: RestaurantTable | null;
  open: boolean;
  onClose: () => void;
}) {
  const canvasWrapRef = useRef<HTMLDivElement>(null);

  if (!table) return null;
  const url = tableQrUrl(table);

  function downloadPng() {
    const canvas = canvasWrapRef.current?.querySelector("canvas");
    if (!canvas || !table) return;
    const link = document.createElement("a");
    link.download = `table-${table.table_number}-qr.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  function print() {
    const canvas = canvasWrapRef.current?.querySelector("canvas");
    if (!canvas || !table) return;
    const dataUrl = canvas.toDataURL("image/png");
    const win = window.open("", "_blank", "width=420,height=560");
    if (!win) return;
    win.document.write(`
      <html>
        <head><title>Table ${table.table_number} QR</title></head>
        <body style="display:flex;flex-direction:column;align-items:center;justify-content:center;height:100vh;margin:0;font-family:sans-serif;gap:16px;">
          <h2 style="margin:0;">Table ${table.table_number}</h2>
          <img src="${dataUrl}" style="width:260px;height:260px;" />
          <p style="color:#888;font-size:12px;">Scan to view menu &amp; order</p>
          <script>window.onload = () => { window.print(); };</script>
        </body>
      </html>
    `);
    win.document.close();
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Clipboard API can fail without HTTPS/permissions — the link is still visible to copy manually.
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={`Table ${table.table_number} — QR code`}>
      <div className="flex flex-col items-center gap-4">
        <div ref={canvasWrapRef} className="rounded-xl border border-gray-100 bg-white p-4">
          <QRCodeCanvas value={url} size={220} level="M" marginSize={2} />
        </div>
        <p className="break-all rounded-lg bg-gray-50 px-3 py-2 text-center text-xs text-gray-500">{url}</p>
        <div className="flex w-full gap-2">
          <Button variant="secondary" className="flex-1" onClick={copyLink}>
            Copy link
          </Button>
          <Button variant="secondary" className="flex-1" onClick={downloadPng}>
            Download PNG
          </Button>
          <Button className="flex-1" onClick={print}>
            Print
          </Button>
        </div>
      </div>
    </Modal>
  );
}
