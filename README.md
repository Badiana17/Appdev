# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.

---

## Local CO2 sensors & AccuWeather fallback (new)

- To use a local CO2 sensor endpoint, add **LOCAL_CO2_ENDPOINT** to `app.json` under `expo.extra` or set the environment variable. The endpoint can be a URL that returns JSON like `{ "co2": 412 }` or a plain number. You may use `{lat}` and `{lng}` placeholders in the URL which will be replaced with the current location.

- To enable AccuWeather as a fallback / ensemble source, add **ACCUWEATHER_API_KEY** to `app.json` under `expo.extra` or set the environment variable. The app will automatically query AccuWeather and blend short-term scalars (temperature, humidity, wind, pressure, UV) with Open‑Meteo using configurable weights.

- BLE sensors: BLE integrations require native modules (e.g., `react-native-ble-plx`) and a dev build (or eject). For reliability, consider exposing sensor output via a small local HTTP server (MQTT → HTTP bridge) and point **LOCAL_CO2_ENDPOINT** to it — this works with Expo Go and is generally simpler.

If you'd like, I can add a settings UI to edit weights and sensor endpoints from the app UI.
