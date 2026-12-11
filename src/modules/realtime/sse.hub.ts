import { Response } from 'express';

interface SseClient {
  id: string;
  companyId: string;
  res: Response;
}

class SseHub {
  private clients: SseClient[] = [];

  addClient(companyId: string, res: Response): string {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    this.clients.push({ id, companyId, res });

    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

    const heartbeat = setInterval(() => {
      try {
        res.write(`: ping\n\n`);
      } catch {
        clearInterval(heartbeat);
      }
    }, 25000);

    res.on('close', () => {
      clearInterval(heartbeat);
      this.removeClient(id);
    });

    return id;
  }

  removeClient(id: string): void {
    this.clients = this.clients.filter((c) => c.id !== id);
  }

  broadcast(companyId: string, event: string, payload: unknown): void {
    const targets = this.clients.filter((c) => c.companyId === companyId);
    const serialized = JSON.stringify(payload);
    for (const client of targets) {
      try {
        client.res.write(`event: ${event}\ndata: ${serialized}\n\n`);
      } catch {
        this.removeClient(client.id);
      }
    }
  }
}

export const sseHub = new SseHub();
