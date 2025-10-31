// path: vscode-nooforge/src/ragPanel.ts
import * as vscode from "vscode";
import { RagAnswer } from "./types";

export class RagPanel {
  static readonly viewType = "nooforge.ragPanel";
  private panel?: vscode.WebviewPanel;

  constructor(private readonly ctx: vscode.ExtensionContext) {}

  show(answer: RagAnswer) {
    if (!this.panel) {
      this.panel = vscode.window.createWebviewPanel(RagPanel.viewType, "NooForge RAG", vscode.ViewColumn.Beside, {
        enableScripts: true,
        retainContextWhenHidden: true
      });
      this.panel.onDidDispose(() => (this.panel = undefined));
      this.panel.webview.onDidReceiveMessage(async msg => {
        if (msg?.type === "openPath" && typeof msg.path === "string") {
          openTextLocation(msg.path, msg.line, msg.column);
        }
      });
    }
    this.panel.webview.html = this.render(answer);
    this.panel.reveal();
  }

  private render(ans: RagAnswer): string {
    const sources = (ans.sources || [])
      .map(
        (s, i) => `
          <div class="src">
            <div class="src-h"><span class="badge">#${i + 1}</span>${s.title ? escape(s.title) : ""}</div>
            ${s.path ? `<div class="path">${escape(s.path)}</div>` : ""}
            ${s.preview ? `<pre class="preview">${escape(s.preview)}</pre>` : ""}
            ${s.path ? `<button class="open" data-path="${escapeAttr(s.path)}">Open</button>` : ""}
          </div>`
      )
      .join("");

    return /*html*/`
<!doctype html><html><head>
<meta charset="utf-8"/>
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline';"/>
<style>
  body { font-family: var(--vscode-font-family); padding: 12px; }
  .answer { white-space: pre-wrap; line-height: 1.4; }
  .src { border: 1px solid var(--vscode-editorWidget-border); border-radius: 8px; padding: 8px; margin: 8px 0; }
  .src-h { font-weight: 600; margin-bottom: 4px; }
  .badge { background: var(--vscode-badge-background); color: var(--vscode-badge-foreground); padding: 1px 6px; border-radius: 12px; margin-right: 6px; }
  .path { color: var(--vscode-descriptionForeground); font-size: 12px; }
  .preview { background: var(--vscode-editor-background); padding: 8px; border-radius: 6px; overflow-x: auto; }
</style>
</head><body>
  <h3>Answer</h3>
  <div class="answer">${escape(ans.answer || "")}</div>
  <h3>Sources</h3>
  ${sources || "<i>No sources</i>"}
<script>
  const vscode = acquireVsCodeApi();
  document.querySelectorAll('.open').forEach(btn => {
    btn.addEventListener('click', () => {
      const path = btn.getAttribute('data-path');
      vscode.postMessage({ type: 'openPath', path });
    });
  });
</script>
</body></html>`;
  }
}

function escape(s: string): string {
  return s.replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;" }[c] as string));
}
function escapeAttr(s: string): string {
  return escape(s).replace(/"/g, "&quot;");
}

async function openTextLocation(path: string, line?: number, column?: number) {
  try {
    if (/^https?:\/\//i.test(path)) {
      await vscode.env.openExternal(vscode.Uri.parse(path));
      return;
    }
    const uri = vscode.Uri.file(path.replace(/\\/g, "/"));
    const doc = await vscode.workspace.openTextDocument(uri);
    const editor = await vscode.window.showTextDocument(doc, vscode.ViewColumn.One, false);
    if (typeof line === "number") {
      const pos = new vscode.Position(Math.max(0, line), Math.max(0, column ?? 0));
      editor.selection = new vscode.Selection(pos, pos);
      editor.revealRange(new vscode.Range(pos, pos), vscode.TextEditorRevealType.InCenterIfOutsideViewport);
    }
  } catch (e: any) {
    vscode.window.showErrorMessage(`Open failed: ${e.message}`);
  }
}
