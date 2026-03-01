#!/usr/bin/env node

/**
 * DGHR Setup CLI
 *
 * Interactive setup script that generates the .env.local file
 * with all required environment variables.
 *
 * Usage: node scripts/setup.mjs
 */

import { createInterface } from "readline";
import { writeFileSync, existsSync, readFileSync } from "fs";
import { randomBytes } from "crypto";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const PROJECT_ROOT = resolve(__dirname, "..");
const ENV_FILE = resolve(PROJECT_ROOT, ".env.local");

// ANSI color helpers
const bold = (s) => `\x1b[1m${s}\x1b[0m`;
const green = (s) => `\x1b[32m${s}\x1b[0m`;
const yellow = (s) => `\x1b[33m${s}\x1b[0m`;
const red = (s) => `\x1b[31m${s}\x1b[0m`;
const dim = (s) => `\x1b[2m${s}\x1b[0m`;

function generateSecret(length = 32) {
  return randomBytes(length).toString("hex").slice(0, length);
}

function parseExistingEnv() {
  if (!existsSync(ENV_FILE)) return {};
  const content = readFileSync(ENV_FILE, "utf-8");
  const vars = {};
  for (const line of content.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    vars[key] = val;
  }
  return vars;
}

function createPrompt() {
  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  return {
    ask(question, defaultValue = "") {
      const suffix = defaultValue ? dim(` [${defaultValue}]`) : "";
      return new Promise((resolve) => {
        rl.question(`  ${question}${suffix}: `, (answer) => {
          resolve(answer.trim() || defaultValue);
        });
      });
    },
    close() {
      rl.close();
    },
  };
}

function validateSupabaseUrl(url) {
  if (!url) return "Supabase URL is required.";
  if (!url.startsWith("https://")) return "Supabase URL must start with https://";
  if (!url.includes(".supabase.co")) return 'Supabase URL must contain ".supabase.co"';
  return null;
}

function validateSupabaseKey(key, label) {
  if (!key) return `${label} is required.`;
  if (!key.startsWith("eyJ")) return `${label} should start with "eyJ" (JWT format).`;
  if (key.length < 100) return `${label} seems too short. Check your Supabase dashboard.`;
  return null;
}

async function main() {
  console.log("");
  console.log(bold("  ===================================="));
  console.log(bold("    DGHR - Initial Setup"));
  console.log(bold("  ===================================="));
  console.log("");
  console.log("  This wizard will create your .env.local file with the");
  console.log("  required configuration for the DGHR HR system.");
  console.log("");

  // Check for existing .env.local
  const existing = parseExistingEnv();
  if (Object.keys(existing).length > 0) {
    console.log(
      yellow("  WARNING: .env.local already exists. Existing values will be used as defaults.")
    );
    console.log("");
  }

  const prompt = createPrompt();

  try {
    // --------------------------------------------------
    // Step 1: Supabase URL
    // --------------------------------------------------
    console.log(bold("  Step 1/4: Supabase Connection"));
    console.log(dim("  Find these in your Supabase dashboard > Settings > API"));
    console.log("");

    let supabaseUrl = "";
    while (true) {
      supabaseUrl = await prompt.ask(
        "Supabase URL",
        existing.NEXT_PUBLIC_SUPABASE_URL || ""
      );
      const err = validateSupabaseUrl(supabaseUrl);
      if (err) {
        console.log(red(`  Error: ${err}`));
        continue;
      }
      break;
    }

    // --------------------------------------------------
    // Step 2: Supabase Anon Key
    // --------------------------------------------------
    console.log("");

    let supabaseAnonKey = "";
    while (true) {
      supabaseAnonKey = await prompt.ask(
        "Supabase Anon Key",
        existing.NEXT_PUBLIC_SUPABASE_ANON_KEY || ""
      );
      const err = validateSupabaseKey(supabaseAnonKey, "Anon Key");
      if (err) {
        console.log(red(`  Error: ${err}`));
        continue;
      }
      break;
    }

    // --------------------------------------------------
    // Step 3: Supabase Service Role Key
    // --------------------------------------------------
    console.log("");

    let supabaseServiceKey = "";
    while (true) {
      supabaseServiceKey = await prompt.ask(
        "Supabase Service Role Key",
        existing.SUPABASE_SERVICE_ROLE_KEY || ""
      );
      const err = validateSupabaseKey(supabaseServiceKey, "Service Role Key");
      if (err) {
        console.log(red(`  Error: ${err}`));
        continue;
      }
      break;
    }

    // --------------------------------------------------
    // Step 4: Optional - Google AI API Key
    // --------------------------------------------------
    console.log("");
    console.log(bold("  Step 2/4: Google AI (Optional)"));
    console.log(dim("  Used for the SlimeBot AI chatbot feature. Leave empty to skip."));
    console.log("");

    const googleApiKey = await prompt.ask(
      "Google AI API Key",
      existing.GOOGLE_GENERATIVE_AI_API_KEY || ""
    );

    // --------------------------------------------------
    // Auto-generate CRON_SECRET
    // --------------------------------------------------
    console.log("");
    console.log(bold("  Step 3/4: Security"));
    console.log("");

    const cronSecret = existing.CRON_SECRET || generateSecret(32);
    console.log(dim(`  Auto-generated CRON_SECRET: ${cronSecret.slice(0, 8)}...`));

    // --------------------------------------------------
    // App URL
    // --------------------------------------------------
    console.log("");
    console.log(bold("  Step 4/4: Application URL"));
    console.log(dim("  The public URL where this app will be hosted."));
    console.log("");

    const appUrl = await prompt.ask(
      "App URL",
      existing.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
    );

    // --------------------------------------------------
    // Generate .env.local
    // --------------------------------------------------
    console.log("");
    console.log(bold("  Generating .env.local ..."));
    console.log("");

    const envContent = [
      "# ==================================================",
      "# DGHR Environment Configuration",
      `# Generated by setup wizard on ${new Date().toISOString()}`,
      "# ==================================================",
      "",
      "# Supabase",
      `NEXT_PUBLIC_SUPABASE_URL=${supabaseUrl}`,
      `NEXT_PUBLIC_SUPABASE_ANON_KEY=${supabaseAnonKey}`,
      `SUPABASE_SERVICE_ROLE_KEY=${supabaseServiceKey}`,
      "",
      "# App",
      `NEXT_PUBLIC_APP_URL=${appUrl}`,
      "",
      "# Cron job authentication secret",
      `CRON_SECRET=${cronSecret}`,
      "",
      "# Google AI (for SlimeBot chatbot - optional)",
      googleApiKey
        ? `GOOGLE_GENERATIVE_AI_API_KEY=${googleApiKey}`
        : "# GOOGLE_GENERATIVE_AI_API_KEY=",
      "",
    ].join("\n");

    writeFileSync(ENV_FILE, envContent, "utf-8");

    console.log(green("  .env.local created successfully!"));
    console.log("");
    console.log(bold("  Next steps:"));
    console.log("");
    console.log("  1. Start the development server:");
    console.log(dim("     npm run dev"));
    console.log("");
    console.log("  2. Open the setup wizard in your browser:");
    console.log(dim(`     ${appUrl}/setup`));
    console.log("");
    console.log("  3. The setup wizard will guide you through:");
    console.log("     - Creating database tables");
    console.log("     - Setting up the admin account");
    console.log("     - Creating your first workplace");
    console.log("     - Creating your first department");
    console.log("");
    console.log(bold("  ===================================="));
    console.log("");
  } finally {
    prompt.close();
  }
}

main().catch((err) => {
  console.error(red(`\n  Fatal error: ${err.message}\n`));
  process.exit(1);
});
