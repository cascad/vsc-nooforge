// path: vscode-nooforge/src/codelens.ts
import * as vscode from "vscode";

export class AskSelectionCodeLensProvider implements vscode.CodeLensProvider {
  private onDidChangeCodeLensesEmitter = new vscode.EventEmitter<void>();
  readonly onDidChangeCodeLenses = this.onDidChangeCodeLensesEmitter.event;

  provideCodeLenses(document: vscode.TextDocument): vscode.CodeLens[] {
    // одна линза в начале файла (дальше можно сделать умнее на секциях)
    const top = new vscode.Range(0, 0, 0, 0);
    return [
      new vscode.CodeLens(top, {
        title: "NooForge: Ask RAG about selection",
        command: "nooforge.ask"
      })
    ];
  }
}
