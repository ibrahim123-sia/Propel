import chromium from "@sparticuz/chromium";
import puppeteer from "puppeteer-core";

/**
 * Chromium for serverless Node hosts without a browser (Vercel), from @sparticuz/chromium.
 * Only Vercel builds get the real packages; elsewhere both are a stub (next.config.ts), so
 * the Workers bundle never carries them. Server only.
 */
export async function launchServerlessChromium() {
  // Brochures and reports need no WebGL: skips unpacking SwiftShader.
  chromium.setGraphicsMode = false;
  return puppeteer.launch({
    args: await puppeteer.defaultArgs({ args: chromium.args, headless: "shell" }),
    executablePath: await chromium.executablePath(),
    headless: "shell",
  });
}
