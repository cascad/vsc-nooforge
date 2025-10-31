<!-- path: vscode-nooforge/README.md -->
# NooForge (VS Code Extension)

Тонкий клиент для вашего RAG/поиска/ингеста.

## Команды
- **NooForge: Ingest File/Folder…** — отправить файлы/папки в коллекцию (`nooforge.defaultCollection`).
- **NooForge: Ask RAG…** — спросить у RAG (учитывает выделение в редакторе).
- **NooForge: Open Source Span** — открыть исходник по `id[@offset]`.

## Панели
- **NooForge / Explorer** — коллекции и документы (обновляется после ingest).

## Настройки
- `nooforge.backendUrl` — базовый URL бэкенда (HTTP/JSON).
- `nooforge.defaultCollection` — коллекция по умолчанию.
- `nooforge.defaultLimit` — лимит результатов.

## Сборка и установка локально
```bash
npm i
npm run compile
npx vsce package
code --install-extension nooforge-0.1.0.vsix


----

npm i -D @types/node@^20.11.0