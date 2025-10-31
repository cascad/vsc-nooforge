// path: vscode-nooforge/src/extension.ts
import * as vscode from "vscode";
import { BackendClient } from "./backend";
import { RagPanel } from "./ragPanel";
import { NooForgeExplorer } from "./explorer";

export async function activate(ctx: vscode.ExtensionContext) {
  const cfg = vscode.workspace.getConfiguration();
  const out = vscode.window.createOutputChannel("NooForge");
  ctx.subscriptions.push(out);

  const backend = new BackendClient(cfg, out);
  const panel = new RagPanel(ctx);

  // StatusBar
  const status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 100);
  status.text = "$(rocket) NooForge";
  status.tooltip = `Backend: ${cfg.get<string>("nooforge.backendUrl")}`;
  status.command = "nooforge.actions";
  status.show();
  ctx.subscriptions.push(status);

  // Explorer (пока заглушка)
  const explorer = new NooForgeExplorer();
  vscode.window.registerTreeDataProvider("nooforge.explorer", explorer);

  // Глобальное меню действий (чтобы не плодить кнопки в узком заголовке)
  ctx.subscriptions.push(
    vscode.commands.registerCommand("nooforge.actions", async () => {
      const pick = await vscode.window.showQuickPick(
        [
          { label: "Ask RAG…",        command: "nooforge.ask" },
          { label: "Ingest Text…",    command: "nooforge.ingestText" },
          { label: "Ingest File(s)…", command: "nooforge.ingestFile" }
        ],
        { title: "NooForge: Actions", placeHolder: "Выберите действие" }
      );
      if (pick?.command) {
        await vscode.commands.executeCommand(pick.command);
      }
    })
  );

  // Ask RAG
  ctx.subscriptions.push(
    vscode.commands.registerCommand("nooforge.ask", async () => {
      out.appendLine("[NooForge] CMD ask: start");
      const editor = vscode.window.activeTextEditor;
      const q = await vscode.window.showInputBox({ prompt: "RAG query", placeHolder: "Что ищем?" });
      if (!q) { out.appendLine("[NooForge] CMD ask: canceled"); return; }

      const limit = cfg.get<number>("nooforge.defaultLimit", 5);
      const sel = editor && !editor.selection.isEmpty ? editor.document.getText(editor.selection) : "";
      const fullQ = sel ? `${q}\n\n[selection]\n${sel}` : q;

      status.text = "$(sync~spin) RAG…";
      try {
        const ans = await backend.askRag({ q: fullQ, limit });
        panel.show(ans);
        status.text = "$(check) RAG done";
        out.appendLine("[NooForge] CMD ask: success");
      } catch (e: any) {
        status.text = "$(error) RAG failed";
        out.appendLine(`[NooForge] CMD ask: error: ${e.message}`);
        vscode.window.showErrorMessage(e.message);
      }
    })
  );

  // Ingest Text
  ctx.subscriptions.push(
    vscode.commands.registerCommand("nooforge.ingestText", async () => {
      out.appendLine("[NooForge] CMD ingestText: start");
      const text = await vscode.window.showInputBox({ prompt: "Вставь текст для ингеста", placeHolder: "Текст…" });
      if (!text) { out.appendLine("[NooForge] CMD ingestText: canceled"); return; }
      const lang = cfg.get<string>("nooforge.defaultLang", "") || undefined;
      const title = await vscode.window.showInputBox({ prompt: "Title (optional)", placeHolder: "Название…" }) || undefined;

      status.text = "$(sync~spin) Ingest Text…";
      try {
        await backend.ingestText({ text, lang, title, explain: false });
        status.text = "$(check) Ingest Text done";
        vscode.window.showInformationMessage("Text ingested");
        out.appendLine("[NooForge] CMD ingestText: success");
      } catch (e: any) {
        status.text = "$(error) Ingest Text failed";
        out.appendLine(`[NooForge] CMD ingestText: error: ${e.message}`);
        vscode.window.showErrorMessage(e.message);
      }
    })
  );

  // Ingest File(s)
  ctx.subscriptions.push(
    vscode.commands.registerCommand("nooforge.ingestFile", async () => {
      out.appendLine("[NooForge] CMD ingestFile: start");
      const uris = await vscode.window.showOpenDialog({
        canSelectFiles: true, canSelectFolders: false, canSelectMany: true, openLabel: "Select files to ingest"
      });
      if (!uris || uris.length === 0) { out.appendLine("[NooForge] CMD ingestFile: canceled"); return; }

      const lang = cfg.get<string>("nooforge.defaultLang", "") || undefined;
      const title = await vscode.window.showInputBox({ prompt: "Title (optional)", placeHolder: "Название…" }) || undefined;

      status.text = "$(sync~spin) Ingest File(s)…";
      try {
        for (const u of uris) await backend.ingestFile(u.fsPath, lang, title);
        status.text = "$(check) Ingest File(s) done";
        vscode.window.showInformationMessage(`Ingested ${uris.length} file(s)`);
        out.appendLine("[NooForge] CMD ingestFile: success");
      } catch (e: any) {
        status.text = "$(error) Ingest File(s) failed";
        out.appendLine(`[NooForge] CMD ingestFile: error: ${e.message}`);
        vscode.window.showErrorMessage(e.message);
      }
    })
  );
}

export function deactivate() {}
