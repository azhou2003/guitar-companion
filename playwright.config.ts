import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://127.0.0.1:3097";
const phone = process.env.WEBKIT ? devices["iPhone 15"] : devices["Pixel 7"];
export default defineConfig({
  testDir: "tests",
  use: {
    ...phone,
    baseURL,
    channel: process.env.CHROME_CHANNEL,
    browserName: process.env.WEBKIT ? "webkit" : "chromium",
  },
  webServer: {
    command: "npm start -- --listen tcp://127.0.0.1:3097 --no-clipboard",
    url: baseURL,
  },
});
