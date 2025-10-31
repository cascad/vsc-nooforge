// path: vscode-nooforge/src/types.ts
export interface RagSource {
  id?: string;
  title?: string;
  path?: string;            // локальный путь или URL
  span?: [number, number];  // байтовый диапазон (если есть)
  preview?: string;
}

export interface RagAnswer {
  answer: string;
  sources?: RagSource[];
}

export interface RagRequest {
  q: string;
  limit?: number;
  stream?: boolean;
  model?: string;
  temperature?: number;
  max_tokens?: number;
}

export interface IngestTextReq {
  text: string;
  lang?: string;
  title?: string;
  explain?: boolean;
}

export interface IngestResult {
  ok: boolean;
  // любые доп. поля — оставим индекс
  [k: string]: any;
}
