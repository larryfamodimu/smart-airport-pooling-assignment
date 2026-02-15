import { createApp } from "./app.js";
import { config } from "./config.js";

const app = createApp();

app.listen(config.port, () => {
  console.log(`API running on http://localhost:${config.port}`);
  console.log(`Swagger docs on http://localhost:${config.port}/docs`);
});
