/**
 * CLI script to synchronize locally managed InterviewKGB Double Opt-In (DOI)
 * HTML email templates to Brevo.
 *
 * Usage:
 *   npm run brevo:sync-template
 *   npm run brevo:sync-template -- --template paid-early-access
 *
 * Targets:
 *   - free-beta (default):
 *       emails/early-access-confirmation.html -> BREVO_DOI_TEMPLATE_ID
 *   - paid-early-access:
 *       emails/paid-early-access-confirmation.html -> BREVO_PAID_EARLY_ACCESS_DOI_TEMPLATE_ID
 *
 * Never falls back between template IDs, never prints secrets, and never
 * modifies `.env.local`.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  BREVO_TEMPLATE_DEFINITIONS,
  parseTemplateCliTarget,
  syncBrevoDoiTemplate,
} from "../lib/brevo-template-sync.ts";

async function main(): Promise<void> {
  const parsedArgs = parseTemplateCliTarget(process.argv.slice(2));
  if (!parsedArgs.ok) {
    console.error(`[brevo:sync-template] ${parsedArgs.message}`);
    process.exitCode = 1;
    return;
  }

  const def = BREVO_TEMPLATE_DEFINITIONS[parsedArgs.target];
  const templatePath = resolve(process.cwd(), def.filePath);

  let htmlContent: string;
  try {
    htmlContent = readFileSync(templatePath, "utf8");
  } catch {
    console.error(
      `[brevo:sync-template] Could not read local email template at ${def.filePath}.`
    );
    process.exitCode = 1;
    return;
  }

  const result = await syncBrevoDoiTemplate({
    env: process.env,
    htmlContent,
    target: def.target,
  });

  if (!result.ok) {
    console.error(
      `[brevo:sync-template] Synchronization failed (${def.label}): ${result.error}`
    );
    process.exitCode = 1;
    return;
  }

  const verb = result.action === "created" ? "Created" : "Updated";
  console.log(
    `[brevo:sync-template] ${verb} Brevo DOI template (${def.label}) successfully.`
  );
  console.log(`  Source      : ${def.filePath}`);
  console.log(`  Template ID : ${result.templateId}`);
  console.log(`  isActive    : ${result.isActive}`);
  console.log(`  doiTemplate : ${result.doiTemplate}`);

  if (result.action === "created") {
    const rerunCommand =
      def.target === "free-beta"
        ? "npm run brevo:sync-template"
        : "npm run brevo:sync-template -- --template paid-early-access";

    console.log("");
    console.log("Next steps (manual configuration — .env.local was not modified):");
    console.log(
      `  1. Add this line to .env.local:\n     ${result.envVarName}=${result.templateId}`
    );
    console.log(
      `  2. Set ${result.envVarName}=${result.templateId} in Vercel Project Settings -> Environment Variables.`
    );
    console.log(
      `  3. Re-run \`${rerunCommand}\` after future edits to ${def.filePath} to update this template in place.`
    );
  }
}

void main();
