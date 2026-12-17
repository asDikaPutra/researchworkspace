import { loadAuthConfig } from "./auth/config.js";
import { createApp } from "./app.js";

async function main() {
  const app = await createApp(loadAuthConfig());
  await app.listen(4100, "127.0.0.1");
  console.log("Risetku API · http://127.0.0.1:4100");
}
void main();
