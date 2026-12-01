import axios from "axios";

const api = axios.create({
  baseURL: `https://io.adafruit.com/api/v2/${process.env.EXPO_PUBLIC_ADAFRUIT_USER}/feeds/`,
  timeout: 10000,
  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
    "X-AIO-Key": process.env.EXPO_PUBLIC_ADAFRUIT_KEY,
  },
});

const adafruitApi = {
  // LED
  toggleLED: (estado) =>
    api.post("estadoled/data", {
      value: String(estado),
    }),

  getLED: () =>
    api.get("estadoled/data/last"),

  // LUMINOSIDADE
  getLuminosidade: () =>
    api.get("luminosidade/data/last"),

  // MODO AUTOMÁTICO
  getModoAutomatico: () =>
    api.get("modoautomatico/data/last"),

  setModoAutomatico: (estado) =>
    api.post("modoautomatico/data", {
      value: String(estado),
    }),

  // LIMITE DE LUZ
  getLimiteLuz: () =>
    api.get("limiteluz/data/last"),

  setLimiteLuz: (limite) =>
    api.post("limiteluz/data", {
      value: limite,
    }),
};

export default adafruitApi;