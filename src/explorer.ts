// path: vscode-nooforge/src/explorer.ts
import * as vscode from "vscode";

export class NooForgeExplorer implements vscode.TreeDataProvider<vscode.TreeItem> {
  private _onDidChangeTreeData = new vscode.EventEmitter<void>();
  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  refresh() { this._onDidChangeTreeData.fire(); }

  getTreeItem(el: vscode.TreeItem): vscode.TreeItem { return el; }

  async getChildren(): Promise<vscode.TreeItem[]> {
    const info = new vscode.TreeItem(
      "Collections API not implemented yet",
      vscode.TreeItemCollapsibleState.None
    );
    info.tooltip = "Добавь /api/collections и /api/collections/:name/docs — и здесь появится дерево.";
    info.iconPath = new vscode.ThemeIcon("info");
    return [info];
  }
}
