import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";


export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");


  const username = env.EXPO_PUBLIC_ADAFRUIT_USER;
  const key = env.EXPO_PUBLIC_ADAFRUIT_KEY;


  if (!username || !key) {
    throw new Error("Credenciais do Adafruit não encontradas!");
  }


  return {
    plugins: [react()],


    server: {
      proxy: {
        "/adafruit": {
          target: "https://io.adafruit.com",
          changeOrigin: true,


          rewrite: (path) =>
            path.replace(
              /^\/adafruit/,
              `/api/v2/${encodeURIComponent(username)}/feeds`
            ),


          headers: {
            "X-AIO-Key": key,
          },
        },
      },
    },
  };
});