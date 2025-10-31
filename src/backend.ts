// path: vscode-nooforge/src/backend.ts
import * as vscode from "vscode";
import * as http from "http";
import * as https from "https";
import { URL } from "url";
import { RagAnswer, RagRequest, IngestTextReq, IngestResult } from "./types";
import * as crypto from "crypto";
import * as fs from "fs";

function normalizeBaseUrl(raw: string | undefined): string {
  let s = (raw || "").trim();
  if (!/^https?:\/\//i.test(s)) s = "http://" + s;
  return s.replace(/\/+$/g, "");
}

export class BackendClient {
  private readonly base: string;

  constructor(cfg: vscode.WorkspaceConfiguration, private readonly out: vscode.OutputChannel) {
    this.base = normalizeBaseUrl(cfg.get<string>("nooforge.backendUrl", "http://127.0.0.1:8090"));
    this.out.appendLine(`[NooForge] Backend: ${this.base}`);
  }

  // ---- low-level JSON ----
  private requestJSON<T>(
    path: string,
    init?: { method?: string; body?: any; headers?: Record<string, string>; timeoutMs?: number }
  ): Promise<T> {
    const url = new URL(this.base + path);
    const isHttps = url.protocol === "https:";
    const lib = isHttps ? https : http;
    const method = init?.method ?? "GET";
    const headers: Record<string, string> = { "Content-Type": "application/json", ...(init?.headers ?? {}) };
    const timeoutMs = init?.timeoutMs ?? 20000;
    const bodyStr =
      init?.body !== undefined ? (typeof init.body === "string" ? init.body : JSON.stringify(init.body)) : undefined;

    this.out.appendLine(`[NooForge] -> ${method} ${url.toString()}`);
    if (bodyStr) this.out.appendLine(`[NooForge] -> body: ${bodyStr.slice(0, 1024)}${bodyStr.length > 1024 ? "…" : ""}`);

    return new Promise<T>((resolve, reject) => {
      const req = lib.request(
        {
          protocol: url.protocol,
          hostname: url.hostname,
          port: url.port,
          path: url.pathname + (url.search || ""),
          method,
          headers,
          timeout: timeoutMs,
          // Dev: игнор self-signed, сними в проде
          rejectUnauthorized: false as unknown as undefined
        },
        res => {
          const status = res.statusCode ?? 0;
          const chunks: Buffer[] = [];
          res.on("data", c => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
          res.on("end", () => {
            const raw = Buffer.concat(chunks).toString("utf8");
            this.out.appendLine(`[NooForge] <- ${status} ${res.statusMessage || ""} (${raw.length}b)`);
            if (status < 200 || status >= 300) return reject(new Error(`HTTP ${status}: ${raw || "<empty>"}`));
            try {
              resolve(raw ? (JSON.parse(raw) as T) : ({} as any));
            } catch (e: any) {
              reject(new Error(`JSON parse error: ${e.message}\nRaw: ${raw.slice(0, 300)}`));
            }
          });
        }
      );
      req.on("timeout", () => req.destroy(new Error(`Request timeout after ${timeoutMs} ms`)));
      req.on("error", (err: any) => reject(new Error(`Request error: ${err.code || ""} ${err.message}`)));
      if (bodyStr) req.write(bodyStr);
      req.end();
    });
  }

  // ---- multipart builder (без внешних зависимостей) ----
  private buildMultipart(fields: Record<string, string>, file?: { name: string; bytes: Buffer }) {
    const boundary = "----nooforge-" + crypto.randomBytes(12).toString("hex");
    const parts: Buffer[] = [];

    for (const [k, v] of Object.entries(fields)) {
      parts.push(
        Buffer.from(
          `--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`,
          "utf8"
        )
      );
    }

    if (file) {
      const header =
        `--${boundary}\r\n` +
        `Content-Disposition: form-data; name="file"; filename="${file.name}"\r\n` +
        `Content-Type: application/octet-stream\r\n\r\n`;
      parts.push(Buffer.from(header, "utf8"));
      parts.push(file.bytes);
      parts.push(Buffer.from("\r\n", "utf8"));
    }

    parts.push(Buffer.from(`--${boundary}--\r\n`, "utf8"));
    const body = Buffer.concat(parts);
    const headers = {
      "Content-Type": `multipart/form-data; boundary=${boundary}`,
      "Content-Length": String(body.length)
    };
    return { body, headers };
  }

  private requestMultipart<T>(path: string, fields: Record<string, string>, file?: { name: string; bytes: Buffer }): Promise<T> {
    const url = new URL(this.base + path);
    const isHttps = url.protocol === "https:";
    const lib = isHttps ? https : http;
    const { body, headers } = this.buildMultipart(fields, file);

    this.out.appendLine(`[NooForge] -> POST ${url.toString()} (multipart)`);
    this.out.appendLine(`[NooForge] -> fields: ${JSON.stringify(fields)}`);
    if (file) this.out.appendLine(`[NooForge] -> file: ${file.name} (${file.bytes.length}b)`);

    return new Promise<T>((resolve, reject) => {
      const req = lib.request(
        {
          protocol: url.protocol,
          hostname: url.hostname,
          port: url.port,
          path: url.pathname + (url.search || ""),
          method: "POST",
          headers,
          timeout: 60000,
          rejectUnauthorized: false as unknown as undefined
        },
        res => {
          const status = res.statusCode ?? 0;
          const chunks: Buffer[] = [];
          res.on("data", c => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
          res.on("end", () => {
            const raw = Buffer.concat(chunks).toString("utf8");
            this.out.appendLine(`[NooForge] <- ${status} ${res.statusMessage || ""} (${raw.length}b)`);
            if (status < 200 || status >= 300) return reject(new Error(`HTTP ${status}: ${raw || "<empty>"}`));
            try {
              resolve(raw ? (JSON.parse(raw) as T) : ({} as any));
            } catch (e: any) {
              reject(new Error(`JSON parse error: ${e.message}\nRaw: ${raw.slice(0, 300)}`));
            }
          });
        }
      );
      req.on("timeout", () => req.destroy(new Error(`Request timeout after 60000 ms`)));
      req.on("error", (err: any) => reject(new Error(`Request error: ${err.code || ""} ${err.message}`)));
      req.write(body);
      req.end();
    });
  }

  // ---- high-level API ----

  async askRag(req: RagRequest): Promise<RagAnswer> {
    // строго /api/rag
    return this.requestJSON<RagAnswer>("/api/rag", { method: "POST", body: req, timeoutMs: 60000 });
  }

  async ingestText(req: IngestTextReq): Promise<IngestResult> {
    return this.requestJSON<IngestResult>("/api/ingest/text", { method: "POST", body: req, timeoutMs: 60000 });
  }

  async ingestFile(filePath: string, lang?: string, title?: string): Promise<IngestResult> {
    const buf = await vscode.workspace.fs.readFile(vscode.Uri.file(filePath));
    const name = filePath.split(/[\\/]/).pop() || "upload.bin";
    const fields: Record<string, string> = {};
    if (lang) fields["lang"] = lang;
    if (title) fields["title"] = title;
    return this.requestMultipart<IngestResult>("/api/ingest/file", fields, { name, bytes: Buffer.from(buf) });
  }
}
