import axios from "axios";

const api = axios.create({
  baseURL: "/adafruit/",
  timeout: 10000,

  headers: {
    Accept: "application/json",
    "Content-Type": "application/json",
  },
});

const adafruitApi = {
  // CONTROLE DO LED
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

  // LIMITE DE LUMINOSIDADE
  getLimiteLuz: () =>
    api.get("limiteluz/data/last"),

  setLimiteLuz: (limite) =>
    api.post("limiteluz/data", {
      value: limite,
    }),
};

export default adafruitApi;