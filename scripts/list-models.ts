/**
 * List the models each configured provider exposes.
 *
 * Usage: npm run list:models
 *
 * Reads `.env.local` / `.env`, calls GET {baseUrl}/models for every provider
 * with a key, and prints model IDs only. Never prints URLs, keys or tokens.
 */

import { configuredProviders, loadProjectEnv } from "./lib/env";
import { fetchProviderModels } from "./lib/models";

async function main(): Promise<void> {
  loadProjectEnv();
  const providers = configuredProviders();

  if (providers.length === 0) {
    console.log("No provider keys configured in .env.local / .env.");
    return;
  }

  for (const provider of providers) {
    try {
      const models = await fetchProviderModels(provider);
      console.log(`\n${provider} — ${models.length} models`);
      for (const model of models) {
        const tags: string[] = [];
        if (provider === "openrouter") {
          if (model.free) tags.push("free");
          if (model.image) tags.push("image");
        }
        if (model.deprecated) tags.push("deprecated");
        console.log(`  ${model.id}${tags.length > 0 ? `  [${tags.join(", ")}]` : ""}`);
      }
    } catch (error) {
      // Never include the URL or request headers in the message.
      const message = error instanceof Error ? error.message : "request failed";
      console.log(`\n${provider} — unavailable (${message})`);
    }
  }
}

void main();
