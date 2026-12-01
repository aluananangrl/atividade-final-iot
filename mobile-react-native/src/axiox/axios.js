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
  toggleLED: (stateLED) =>
    api.post("estadoled/data", {
      value: stateLED ? "true" : "false",
    }),

  getLED: () => api.get("estadoled/data/last"),

  getLuminosidade: () => api.get("luminosidade/data/last"),
};

export default adafruitApi;