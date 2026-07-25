# @agentifai/storage-sqlite

SQLite event and projection storage adapter for AgentifAI.

```bash
npm install @agentifai/storage-sqlite
```

```ts
import { SQLiteStore } from "@agentifai/storage-sqlite";

const store = new SQLiteStore("./agentifai.db");
```

Requires Node.js 22.13 or newer and uses the built-in `node:sqlite` module. Applications normally receive this adapter through `@agentifai/server`.
