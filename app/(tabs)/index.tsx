import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Image,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  RefreshControl,
  Dimensions,
  StatusBar,
  Animated,
  Easing,
} from 'react-native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
const SunCalc: any = require('suncalc');
import Constants from 'expo-constants';

const { width } = Dimensions.get('window');

// Runtime configuration (set via app.json Extra or env)
const ACCUWEATHER_API_KEY: string | null = (Constants?.manifest as any)?.extra?.ACCUWEATHER_API_KEY || process.env.ACCUWEATHER_API_KEY || null;
const LOCAL_CO2_ENDPOINT: string | null = (Constants?.manifest as any)?.extra?.LOCAL_CO2_ENDPOINT || process.env.LOCAL_CO2_ENDPOINT || null;

// Default blending weights (can be exposed in settings later)
const BLEND_WEIGHTS = {
  temperature: 0.5, // weight towards AccuWeather for temperature (0..1)
  humidity: 0.5,
  wind: 0.5,
  pressure: 0.5,
  uv: 0.6, // trust AccuWeather slightly more for UV short-term
};

interface WeatherData {
  city: string;
  country: string;
  region: string;
  temp: number;
  feelsLike: number;
  humidity: number;
  wind: number;
  pressure: number;
  visibility: number;
  description: string;
  icon: any;
  weatherCode: number;
  sunrise: number;
  sunset: number;
}

interface EnvData {
  aqi: number;
  co2?: number | null;
  uv: number;
  pm25: number;
  pm10: number;
  rainfall: number;
} 

interface City {
  name: string;
  region: string;
  lat: number;
  lng: number;
}

interface HourlyForecast {
  time: string;
  temp: number;
  icon: any;
}

interface DailyForecast {
  day: string;
  maxTemp: number;
  minTemp: number;
  icon: any;
  date?: string;
}

interface Alert {
  id: string;
  type: 'warning' | 'danger';
  icon: any;
  message: string;
  period?: string;
  severity?: 'low' | 'medium' | 'high';
  detail?: string;
  createdAt?: string;
} 

const philippineCities = {
  metroManila: [
    { name: 'Quezon City', region: 'NCR', lat: 14.6760, lng: 121.0437 },
    { name: 'Makati', region: 'NCR', lat: 14.5794, lng: 121.0359 },
    { name: 'Manila', region: 'NCR', lat: 14.5995, lng: 120.9842 },
    { name: 'Taguig', region: 'NCR', lat: 14.4792, lng: 121.0509 },
    { name: 'Pasig', region: 'NCR', lat: 14.5764, lng: 121.0851 },
    { name: 'Mandaluyong', region: 'NCR', lat: 14.5794, lng: 121.0359 },
    { name: 'Caloocan', region: 'NCR', lat: 14.6635, lng: 120.9830 },
    { name: 'Valenzuela', region: 'NCR', lat: 14.6950, lng: 120.9833 },
    { name: 'Marikina', region: 'NCR', lat: 14.6500, lng: 121.1029 },
    { name: 'San Juan', region: 'NCR', lat: 14.6012, lng: 121.0366 }
  ],
  luzon: [
    { name: 'Baguio', region: 'CAR', lat: 16.4023, lng: 120.5940 },
    { name: 'Angeles City', region: 'Pampanga', lat: 15.1400, lng: 120.5921 },
    { name: 'Clark', region: 'Pampanga', lat: 15.1850, lng: 120.5350 },
    { name: 'Olongapo', region: 'Zambales', lat: 14.8350, lng: 120.2825 },
    { name: 'Batangas City', region: 'Batangas', lat: 13.7566, lng: 121.0584 },
    { name: 'Lipa', region: 'Batangas', lat: 13.9423, lng: 121.1620 },
    { name: 'Lucena', region: 'Quezon', lat: 13.9373, lng: 121.6170 },
    { name: 'Naga', region: 'Camarines Sur', lat: 13.6192, lng: 123.1946 },
    { name: 'Legazpi', region: 'Albay', lat: 13.1421, lng: 123.7336 },
    { name: 'Iriga', region: 'Camarines Sur', lat: 13.4181, lng: 122.4100 },
    { name: 'San Fernando', region: 'La Union', lat: 16.6156, lng: 120.3167 },
    { name: 'Vigan', region: 'Ilocos Sur', lat: 17.5648, lng: 120.3864 },
    { name: 'Laoag', region: 'Ilocos Norte', lat: 18.1980, lng: 120.5931 },
    { name: 'Tarlac City', region: 'Tarlac', lat: 15.4802, lng: 120.5971 },
    { name: 'Cabanatuan', region: 'Nueva Ecija', lat: 15.4833, lng: 120.9742 },
    { name: 'San Jose', region: 'Nueva Ecija', lat: 15.7800, lng: 120.9722 }
  ],
  visayas: [
    { name: 'Cebu City', region: 'Cebu', lat: 10.3157, lng: 123.8854 },
    { name: 'Lapu-Lapu', region: 'Cebu', lat: 10.2429, lng: 123.9846 },
    { name: 'Mandaue', region: 'Cebu', lat: 10.3236, lng: 123.9425 },
    { name: 'Iloilo City', region: 'Iloilo', lat: 10.7202, lng: 122.5621 },
    { name: 'Bacolod', region: 'Negros Occidental', lat: 10.6402, lng: 122.9689 },
    { name: 'Tacloban', region: 'Leyte', lat: 11.2443, lng: 125.0038 },
    { name: 'Ormoc', region: 'Leyte', lat: 11.0060, lng: 124.6067 },
    { name: 'Dumaguete', region: 'Negros Oriental', lat: 9.3066, lng: 123.3016 },
    { name: 'Roxas', region: 'Capiz', lat: 11.5853, lng: 122.7500 },
    { name: 'Kalibo', region: 'Aklan', lat: 11.7081, lng: 122.3643 },
    { name: 'Catbalogan', region: 'Samar', lat: 11.7753, lng: 124.8828 },
    { name: 'Tagbilaran', region: 'Bohol', lat: 9.6655, lng: 123.8546 }
  ],
  mindanao: [
    { name: 'Davao City', region: 'Davao del Sur', lat: 7.0731, lng: 125.6128 },
    { name: 'Digos', region: 'Davao del Sur', lat: 6.7434, lng: 125.3550 },
    { name: 'Cagayan de Oro', region: 'Misamis Oriental', lat: 8.4542, lng: 124.6318 },
    { name: 'Iligan', region: 'Lanao del Norte', lat: 8.2289, lng: 124.2411 },
    { name: 'Zamboanga City', region: 'Zamboanga del Sur', lat: 6.9214, lng: 122.0790 },
    { name: 'General Santos', region: 'South Cotabato', lat: 6.1161, lng: 125.1717 },
    { name: 'Koronadal', region: 'South Cotabato', lat: 6.5033, lng: 124.8461 },
    { name: 'Cotabato City', region: 'Maguindanao', lat: 7.2167, lng: 124.2500 },
    { name: 'Kidapawan', region: 'North Cotabato', lat: 7.0083, lng: 125.1128 },
    { name: 'Malaybalay', region: 'Bukidnon', lat: 8.1313, lng: 125.1336 },
    { name: 'Surigao', region: 'Surigao del Norte', lat: 9.7864, lng: 125.4928 },
    { name: 'Tagum', region: 'Davao del Norte', lat: 7.4478, lng: 125.8047 }
  ]
};

export default function HomeScreen() {
  const [searchInput, setSearchInput] = useState('');
  const [weatherData, setWeatherData] = useState<WeatherData | null>(null);
  const [envData, setEnvData] = useState<EnvData | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [hourlyForecast, setHourlyForecast] = useState<HourlyForecast[]>([]);
  const [dailyForecast, setDailyForecast] = useState<DailyForecast[]>([]);
  const [pressedDay, setPressedDay] = useState<number | null>(null);
  // leaf animation refs
  const leafScale = useRef(new Animated.Value(1)).current;
  const leafGlow = useRef(new Animated.Value(0)).current;
  const [leafFlash, setLeafFlash] = useState(false);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [selectedRegion, setSelectedRegion] = useState<keyof typeof philippineCities>('luzon');
  const [lastUpdate, setLastUpdate] = useState('');
  const [showAlertsPanel, setShowAlertsPanel] = useState(false);
  const alertsAnim = useRef(new Animated.Value(0)).current;
  const [dismissedAlertIds, setDismissedAlertIds] = useState<string[]>([]);
  const [expandedAlert, setExpandedAlert] = useState<string | null>(null);

  // try to restore dismissed alerts from AsyncStorage (optional dependency)
  useEffect(() => {
    try {
      const AsyncStorage = require('@react-native-async-storage/async-storage');
      AsyncStorage.getItem('dismissedAlerts').then((v: string | null) => {
        if (v) setDismissedAlertIds(JSON.parse(v));
      }).catch(() => {});
    } catch (e) {
      // AsyncStorage not available; ignore
    }
  }, []);

  const persistDismissed = (ids: string[]) => {
    try {
      const AsyncStorage = require('@react-native-async-storage/async-storage');
      AsyncStorage.setItem('dismissedAlerts', JSON.stringify(ids)).catch(() => {});
    } catch (e) { /* ignore */ }
  };

  const dismissAlert = (id: string) => {
    const next = Array.from(new Set([...dismissedAlertIds, id]));
    setDismissedAlertIds(next);
    persistDismissed(next);
    if (expandedAlert === id) setExpandedAlert(null);
  };

  const dismissAllAlerts = () => {
    const allIds = alerts.map(a => a.id);
    setDismissedAlertIds(allIds);
    persistDismissed(allIds);
    setExpandedAlert(null);
    setShowAlertsPanel(false);
  };

  const toggleAlertsPanel = () => {
    if (!showAlertsPanel) {
      setShowAlertsPanel(true);
      Animated.timing(alertsAnim, { toValue: 1, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    } else {
      Animated.timing(alertsAnim, { toValue: 0, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: true }).start(() => setShowAlertsPanel(false));
    }
  };

  // scroll & spark refs for header interactions
  const scrollRef = useRef<ScrollView | null>(null);
  const [primaryCardY, setPrimaryCardY] = useState<number | null>(null);
  const sparkAnimsRef = useRef<{ opacity: Animated.Value; tx: Animated.Value; ty: Animated.Value }[]>([]);
  const doLightningRef = useRef<((strong?: boolean) => void) | null>(null);
  // cleanup handle for any local CO2 polling
  const co2PollCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    fetchWeatherByCoords(14.5995, 120.9842, 'Manila', 'PH', 'NCR');
  }, []);

  // cleanup polling (e.g., local CO2) on unmount
  useEffect(() => {
    return () => {
      if (co2PollCleanupRef.current) {
        try { co2PollCleanupRef.current(); } catch (e) { /* ignore */ }
        co2PollCleanupRef.current = null;
      }
    };
  }, []);

  // pulsing leaf + occasional lightning flash + sparks (respecting reduced-motion)
  useEffect(() => {
    let isMounted = true;
    let reduceMotion = false;

    // check OS preference on mobile
    try {
      // dynamic import of AccessibilityInfo if available
      const AccessibilityInfo = require('react-native').AccessibilityInfo;
      AccessibilityInfo.isReduceMotionEnabled().then((v: boolean) => { reduceMotion = v; });
    } catch (e) {
      // fall back to false
      reduceMotion = false;
    }

    // pulse only if not reduced - match web: 2s ease-in-out infinite (1s up, 1s down)
    const pulseAnim = !reduceMotion ? Animated.loop(
      Animated.sequence([
        Animated.timing(leafScale, { toValue: 1.08, duration: 1000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(leafScale, { toValue: 1, duration: 1000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    ) : null;

    if (pulseAnim && isMounted) pulseAnim.start();

    // prepare sparks (persisted across renders)
    const sparkCount = 6;
    if (sparkAnimsRef.current.length === 0) {
      sparkAnimsRef.current = Array.from({ length: sparkCount }).map(() => ({
        opacity: new Animated.Value(0),
        tx: new Animated.Value(0),
        ty: new Animated.Value(0),
      }));
    }
    const sparkAnims = sparkAnimsRef.current; 

    const doLightning = (strong = false) => {
      if (reduceMotion) return;
      setLeafFlash(true);

      const multiplier = strong ? 1.6 : 1;

      // glow + scale sequence (slightly stronger and faster when user-triggered)
      Animated.sequence([
        Animated.parallel([
          Animated.timing(leafGlow, { toValue: 1, duration: Math.round(110 * multiplier), useNativeDriver: true }),
          Animated.timing(leafScale, { toValue: 1.28 * multiplier, duration: Math.round(110 * multiplier), useNativeDriver: true }),
        ]),
        Animated.parallel([
          Animated.timing(leafGlow, { toValue: 0, duration: Math.round(260 * multiplier), useNativeDriver: true }),
          Animated.timing(leafScale, { toValue: 1, duration: Math.round(260 * multiplier), useNativeDriver: true }),
        ])
      ]).start(() => setLeafFlash(false));

      // spark bursts
      sparkAnims.forEach((s) => {
        const dx = (Math.random() - 0.5) * 80 * (1 + (strong ? 0.8 : 0));
        const dy = (Math.random() - 0.8) * 40 * (1 + (strong ? 0.6 : 0)) - 10;
        s.tx.setValue(0); s.ty.setValue(0); s.opacity.setValue(1);
        Animated.parallel([
          Animated.timing(s.tx, { toValue: dx, duration: Math.round(650 * multiplier), easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(s.ty, { toValue: dy, duration: Math.round(650 * multiplier), easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(s.opacity, { toValue: 0, duration: Math.round(650 * multiplier), easing: Easing.linear, useNativeDriver: true }),
        ]).start();
      });
    };

    // expose to outside so logo can trigger a stronger burst
    doLightningRef.current = doLightning;

    let active = true;

    // schedule lightning like the frontend: every 8s (linear infinite)
    let intervalId: ReturnType<typeof setInterval> | null = null;
    if (!reduceMotion) {
      intervalId = setInterval(() => {
        if (!active) return;
        doLightning();
      }, 8000);

      // initial small stagger so it's not always perfectly aligned across devices
      setTimeout(() => { if (active) doLightning(); }, 1200);
    }

    return () => {
      isMounted = false;
      active = false;
      if (pulseAnim) pulseAnim.stop();
      if (intervalId) clearInterval(intervalId);
    };
  }, [leafGlow, leafScale]);

  const getWeatherInfoFromCode = (code: number) => {
    const weatherCodes: { [key: number]: { main: string; description: string; short: string } } = {
      0: { main: 'Clear', description: 'Clear sky', short: 'clear' },
      1: { main: 'Clear', description: 'Mainly clear', short: 'mainly-clear' },
      2: { main: 'Clouds', description: 'Partly cloudy', short: 'partly-cloudy' },
      3: { main: 'Clouds', description: 'Overcast', short: 'overcast' },
      45: { main: 'Fog', description: 'Fog', short: 'fog' },
      48: { main: 'Fog', description: 'Depositing rime fog', short: 'fog' },
      51: { main: 'Drizzle', description: 'Light drizzle', short: 'drizzle' },
      53: { main: 'Drizzle', description: 'Moderate drizzle', short: 'drizzle' },
      55: { main: 'Drizzle', description: 'Dense drizzle', short: 'drizzle' },
      56: { main: 'Drizzle', description: 'Light freezing drizzle', short: 'drizzle' },
      57: { main: 'Drizzle', description: 'Dense freezing drizzle', short: 'drizzle' },
      61: { main: 'Rain', description: 'Slight rain', short: 'rain' },
      63: { main: 'Rain', description: 'Moderate rain', short: 'rain' },
      65: { main: 'Rain', description: 'Heavy rain', short: 'rain' },
      66: { main: 'Rain', description: 'Light freezing rain', short: 'rain' },
      67: { main: 'Rain', description: 'Heavy freezing rain', short: 'rain' },
      71: { main: 'Snow', description: 'Slight snow', short: 'snow' },
      73: { main: 'Snow', description: 'Moderate snow', short: 'snow' },
      75: { main: 'Snow', description: 'Heavy snow', short: 'snow' },
      77: { main: 'Snow', description: 'Snow grains', short: 'snow' },
      80: { main: 'Rain', description: 'Slight rain showers', short: 'showers' },
      81: { main: 'Rain', description: 'Moderate rain showers', short: 'showers' },
      82: { main: 'Rain', description: 'Violent rain showers', short: 'heavy-showers' },
      85: { main: 'Snow', description: 'Slight snow showers', short: 'snow-showers' },
      86: { main: 'Snow', description: 'Heavy snow showers', short: 'snow-showers' },
      95: { main: 'Thunderstorm', description: 'Thunderstorm', short: 'thunderstorm' },
      96: { main: 'Thunderstorm', description: 'Thunderstorm with slight hail', short: 'thunderstorm' },
      99: { main: 'Thunderstorm', description: 'Thunderstorm with heavy hail', short: 'thunderstorm' }
    };
    return weatherCodes[code] || { main: 'Unknown', description: 'Unknown', short: 'cloudy' };
  };

  // map code to MaterialCommunityIcons name with optional night handling
  const mapWeatherCodeToIcon = (code: number, isNight: boolean = false, cloud: number = 0) => {
    const def = getWeatherInfoFromCode(code).short;
    // cloud is percentage (0-100)
    switch (def) {
      case 'clear':
        if (!isNight && cloud > 20) return 'weather-partly-cloudy';
        return isNight ? 'weather-night' : 'weather-sunny';
      case 'mainly-clear':
        if (!isNight && cloud > 50) return 'weather-cloudy';
        return isNight ? 'weather-night' : 'weather-partly-cloudy';
      case 'partly-cloudy':
        return cloud > 60 ? 'weather-cloudy' : 'weather-partly-cloudy';
      case 'overcast':
        return 'weather-cloudy';
      case 'fog':
        return 'weather-fog';
      case 'drizzle':
        return 'weather-rainy';
      case 'rain':
      case 'heavy-showers':
      case 'showers':
        return 'weather-pouring';
      case 'snow':
      case 'snow-showers':
        return 'weather-snowy';
      case 'thunderstorm':
        return 'weather-lightning';
      default:
        return cloud > 60 ? 'weather-cloudy' : 'weather-partly-cloudy';
    }
  };

  // small helper to select background & icon colors per weather condition
  const getConditionColors = (iconName: string | undefined) => {
    switch (iconName) {
      case 'weather-sunny':
        return { bg: '#FFD166', color: '#0b1220', border: '#f7c948' };
      case 'weather-night':
        return { bg: '#0b1220', color: '#f8fafc', border: '#0b1220' };
      case 'weather-partly-cloudy':
      case 'weather-cloudy':
      case 'weather-fog':
        return { bg: 'rgba(99,102,241,0.12)', color: '#f8fafc', border: 'rgba(99,102,241,0.08)' };
      case 'weather-rainy':
      case 'weather-pouring':
        // use the same green/neutral styling as the default theme for consistency
        return { bg: 'rgba(34,197,94,0.08)', color: '#ffffff', border: 'rgba(34,197,94,0.06)' };
      case 'weather-lightning':
        return { bg: '#7C3AED', color: '#ffffff', border: '#7C3AED' };
      case 'weather-snowy':
        return { bg: '#BFDBFE', color: '#0b1220', border: '#BFDBFE' };
      default:
        return { bg: 'rgba(34,197,94,0.08)', color: '#ffffff', border: 'rgba(34,197,94,0.06)' };
    }
  };

  const normalizePressure = (p: number | undefined) => {
    if (p === undefined || p === null) return undefined;
    // If pressure looks like Pascals (very large) convert to hPa
    if (p > 5000) return Math.round(p / 100);
    return Math.round(p);
  };

  // --- AccuWeather client (best-effort) ---
  const fetchAccuWeatherByCoords = async (lat: number, lng: number) => {
    if (!ACCUWEATHER_API_KEY) return null;
    try {
      // 1) Get location key by geoposition
      const q = `${lat},${lng}`;
      const locRes = await fetch(`https://dataservice.accuweather.com/locations/v1/cities/geoposition/search?apikey=${ACCUWEATHER_API_KEY}&q=${encodeURIComponent(q)}`);
      if (!locRes.ok) return null;
      const locJson = await locRes.json();
      const locationKey = locJson?.Key;
      if (!locationKey) return null;

      // 2) Current conditions (with details)
      const curRes = await fetch(`https://dataservice.accuweather.com/currentconditions/v1/${locationKey}?apikey=${ACCUWEATHER_API_KEY}&details=true`);
      if (!curRes.ok) return null;
      const curJson = (await curRes.json())?.[0];

      // 3) Hourly forecast (next 12hr) and daily 5-day (for UV)
      const hrRes = await fetch(`https://dataservice.accuweather.com/forecasts/v1/hourly/12hour/${locationKey}?apikey=${ACCUWEATHER_API_KEY}&metric=true`);
      const hrJson = hrRes.ok ? await hrRes.json() : null;
      const dayRes = await fetch(`https://dataservice.accuweather.com/forecasts/v1/daily/5day/${locationKey}?apikey=${ACCUWEATHER_API_KEY}&metric=true`);
      const dayJson = dayRes.ok ? await dayRes.json() : null;

      const accu = {
        current: {
          temp_c: curJson?.Temperature?.Metric?.Value,
          humidity: curJson?.RelativeHumidity,
          wind_kmh: curJson?.Wind?.Speed?.Metric?.Value ? curJson.Wind.Speed.Metric.Value * 3.6 / 3.6 : curJson?.Wind?.Speed?.Metric?.Value, // already metric (km/h)
          pressure_hpa: curJson?.Pressure?.Metric?.Value,
        },
        hourly: hrJson, // raw
        daily: dayJson // raw
      };
      return accu;
    } catch (e) {
      console.warn('AccuWeather fetch failed', e);
      return null;
    }
  };

  const blendScalar = (openVal: number|undefined, accuVal: number|undefined, weight=0.5) => {
    if (typeof accuVal === 'number' && typeof openVal === 'number') return weight*accuVal + (1-weight)*openVal;
    if (typeof openVal === 'number') return openVal;
    if (typeof accuVal === 'number') return accuVal;
    return undefined;
  };

  // Poll a local CO2 endpoint if configured. Endpoint can return { co2: <ppm> } or numeric body.
  const pollLocalCO2 = async (lat: number, lng: number, interval = 60000) => {
    if (!LOCAL_CO2_ENDPOINT) return;
    let timer: number | null = null;
    const poll = async () => {
      try {
        const url = LOCAL_CO2_ENDPOINT.replace('{lat}', String(lat)).replace('{lng}', String(lng));
        const res = await fetch(url);
        if (!res.ok) return;
        const j = await res.json();
        const val = (typeof j === 'number') ? j : j?.co2 ?? j?.co2_ppm ?? null;
        if (typeof val === 'number') {
          setEnvData((prev) => ({ ...(prev as any), co2: Math.round(val) }));
        }
      } catch (e) {
        console.warn('Local CO2 poll failed', e);
      }
    };
    // initial poll
    poll();
    timer = setInterval(poll, interval) as unknown as number;
    return () => { if (timer) clearInterval(timer); };
  };

  const generateEnvironmentalData = (weather: any, apiData: any): EnvData => {
    const baseTemp = weather.temp;
    return {
      aqi: apiData?.current?.us_aqi || Math.floor(Math.random() * 150) + 20,
      co2: 400 + Math.floor(Math.random() * 200), // Add this line - simulated CO2 (400-600 ppm)
      uv: apiData?.daily?.uv_index_max?.[0] || Math.max(0, Math.min(11, Math.floor((baseTemp + 10) / 3))),
      pm25: apiData?.current?.pm2_5 || Math.floor(Math.random() * 50) + 5,
      pm10: apiData?.current?.pm10 || Math.floor(Math.random() * 80) + 10,
      rainfall: apiData?.current?.rain || 0
    };
  }; 

  const checkAlerts = (weather: WeatherData, env: EnvData, apiData: any) => {
    const newAlerts: Alert[] = [];

    const makeAlert = (o: Partial<Alert>) => ({
      id: `${Date.now()}-${Math.random().toString(36).slice(2,7)}`,
      createdAt: new Date().toISOString(),
      detail: o.detail || '',
      type: o.type as any || 'warning',
      icon: o.icon || 'notifications',
      message: o.message || '',
      period: o.period,
      severity: o.severity,
    }) as Alert;

    // Use daily values where available
    const todayMax = apiData?.daily?.temperature_2m_max?.[0];
    const todayPrecip = apiData?.daily?.precipitation_sum?.[0] ?? 0; // mm
    const todayWeatherCode = apiData?.daily?.weather_code?.[0];
    const todayUV = apiData?.daily?.uv_index_max?.[0];

    // Find current hour index in hourly data
    const now = new Date();
    const times: string[] = apiData?.hourly?.time || [];
    let startIndex = 0;
    for (let i = 0; i < times.length; i++) {
      if (new Date(times[i]) >= now) { startIndex = i; break; }
    }

    // Helper to get max of a series safely
    const safeMax = (arr: any[]|undefined) => Array.isArray(arr) && arr.length ? Math.max(...arr.map((v:any)=>Number(v)||0)) : 0;

    // Precipitation windows and probabilities
    const precipSeries = apiData?.hourly?.precipitation || [];
    const precipProbSeries = apiData?.hourly?.precipitation_probability || [];
    const next6Precip = precipSeries.slice(startIndex, startIndex + 6);
    const next12Precip = precipSeries.slice(startIndex, startIndex + 12);
    const maxNext6 = safeMax(next6Precip);
    const maxNext12 = safeMax(next12Precip);
    const maxProbNext6 = safeMax(precipProbSeries.slice(startIndex, startIndex + 6));

    if (maxNext6 >= 15 || maxProbNext6 >= 80 || todayPrecip >= 30) {
      newAlerts.push(makeAlert({
        type: 'danger',
        icon: 'rainy',
        message: `Heavy Rainfall Expected: up to ${Math.round(Math.max(maxNext6, todayPrecip))}mm - Flooding possible.`,
        period: 'Next 6-12h',
        severity: 'high',
        detail: 'Avoid low-lying routes and do not attempt to drive through flooded roads. Follow local advisories.'
      }));
    } else if (maxNext12 >= 5 || todayPrecip >= 10) {
      newAlerts.push(makeAlert({
        type: 'warning',
        icon: 'rainy',
        message: `Periods of Rain Likely: up to ${Math.round(Math.max(maxNext12, todayPrecip))}mm.`,
        period: 'Next 12h',
        severity: 'medium',
        detail: 'Use caution while driving; expect wet roads and reduced visibility.'
      }));
    }

    // Thunderstorm detection using WMO codes (>=95)
    const upcomingCodes = apiData?.hourly?.weather_code?.slice(startIndex, startIndex + 24) || [];
    const thunderInNext24 = upcomingCodes.some((c:any) => c >= 95);
    if (thunderInNext24 || (todayWeatherCode >= 95)) {
      newAlerts.push(makeAlert({
        type: 'danger',
        icon: 'thunderstorm',
        message: `Thunderstorm Risk: Lightning and gusty winds possible.`,
        period: 'Next 24h',
        severity: 'high',
        detail: 'Avoid open areas and seek shelter; unplug sensitive electronics.'
      }));
    }

    // Wind checks
    const windSeries = apiData?.hourly?.wind_speed_10m || [];
    const maxWindNext6 = safeMax(windSeries.slice(startIndex, startIndex + 6));
    if (weather.wind > 80 || maxWindNext6 > 80) {
      newAlerts.push(makeAlert({
        type: 'danger',
        icon: 'alert-circle',
        message: `Extreme Winds: gusts may exceed ${Math.round(Math.max(weather.wind, maxWindNext6))} km/h.`,
        period: 'Next 6h',
        severity: 'high',
        detail: 'Secure loose outdoor objects and avoid coastal promenades.'
      }));
    } else if (weather.wind > 60 || maxWindNext6 > 60) {
      newAlerts.push(makeAlert({
        type: 'warning',
        icon: 'alert',
        message: `Strong Wind Warning: ${Math.round(Math.max(weather.wind, maxWindNext6))} km/h.`,
        period: 'Next 6h',
        severity: 'medium',
        detail: 'Caution for falling branches and light debris.'
      }));
    }

    // Heat advisory
    if (todayMax !== undefined) {
      if (todayMax > 37) {
        newAlerts.push(makeAlert({ type: 'danger', icon: 'thermometer', message: `Heat Alert: High of ${Math.round(todayMax)}°C expected today.`, period: 'Today', severity: 'high', detail: 'Stay hydrated, avoid strenuous activity during midday, and check on vulnerable people.' }));
      } else if (todayMax > 33) {
        newAlerts.push(makeAlert({ type: 'warning', icon: 'thermometer', message: `Heat Advisory: High of ${Math.round(todayMax)}°C.`, period: 'Today', severity: 'medium', detail: 'Drink plenty of water and seek shade if outdoors.' }));
      }
    } else {
      if (weather.temp > 37) newAlerts.push(makeAlert({ type: 'danger', icon: 'thermometer', message: `Heat Alert: ${weather.temp.toFixed(1)}°C.`, period: 'Now', severity: 'high' }));
      else if (weather.temp > 33) newAlerts.push(makeAlert({ type: 'warning', icon: 'thermometer', message: `Heat Advisory: ${weather.temp.toFixed(1)}°C.`, period: 'Now', severity: 'medium' }));
    }

    // AQI specifics
    if (env.aqi >= 300) {
      newAlerts.push(makeAlert({ type: 'danger', icon: 'cloudy', message: `Hazardous Air Quality: AQI ${env.aqi}. Avoid all outdoor exertion.`, period: 'Now', severity: 'high', detail: 'Avoid outdoor exercising; keep windows closed if possible.' }));
    } else if (env.aqi >= 200) {
      newAlerts.push(makeAlert({ type: 'danger', icon: 'cloudy', message: `Very Unhealthy Air Quality: AQI ${env.aqi}.`, period: 'Now', severity: 'high', detail: 'Reduce prolonged outdoor activities and consider masks for sensitive groups.' }));
    } else if (env.aqi >= 150) {
      newAlerts.push(makeAlert({ type: 'warning', icon: 'cloudy', message: `Unhealthy Air Quality: AQI ${env.aqi}.`, period: 'Now', severity: 'medium' }));
    } else if (env.aqi >= 100) {
      newAlerts.push(makeAlert({ type: 'warning', icon: 'cloudy', message: `Moderate Air Quality: AQI ${env.aqi}.`, period: 'Now', severity: 'medium' }));
    }

    // UV index advisory
    if (todayUV !== undefined) {
      if (todayUV >= 11) newAlerts.push(makeAlert({ type: 'warning', icon: 'sunny', message: `Extreme UV Index: ${todayUV}. Seek shade and use SPF 50+.`, period: 'Today', severity: 'medium' }));
      else if (todayUV >= 8) newAlerts.push(makeAlert({ type: 'warning', icon: 'sunny', message: `Very High UV Index: ${todayUV}. Use sunscreen.`, period: 'Today', severity: 'medium' }));
    } else if (env.uv > 8) {
      newAlerts.push(makeAlert({ type: 'warning', icon: 'sunny', message: `High UV Index: ${env.uv}.`, period: 'Today', severity: 'medium' }));
    }

    // Flood watch
    const sustainedHighPrecip = (next12Precip.length >= 3 && next12Precip.filter((p:any)=>p >= 5).length >= 3);
    if ((todayPrecip >= 30 && sustainedHighPrecip) || (maxNext12 >= 20 && sustainedHighPrecip)) {
      newAlerts.push(makeAlert({ type: 'danger', icon: 'warning', message: `Flood Watch: Prolonged heavy rainfall expected.`, period: 'Now - Next 24h', severity: 'high' }));
    }

    // Dedupe and sort by severity (high first)
    const dedupedMap = new Map<string, Alert>();
    for (const a of newAlerts) {
      if (!dedupedMap.has(a.message)) dedupedMap.set(a.message, a);
    }
    const deduped = Array.from(dedupedMap.values()).sort((x,y) => (y.severity === 'high' ? 1 : 0) - (x.severity === 'high' ? 1 : 0));

    setAlerts(deduped);
  };

  const fetchWeatherByCoords = async (lat: number, lng: number, cityName: string, country: string = 'PH', region: string = '', scrollToDashboard: boolean = false) => {
    try {
      setLoading(true);
      const response = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,weather_code,cloud_cover,pressure_msl,surface_pressure,wind_speed_10m,us_aqi,pm10,pm2_5&hourly=temperature_2m,weather_code,is_day,cloudcover,precipitation,precipitation_probability,wind_speed_10m,uv_index&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_sum&timezone=auto&forecast_days=7`
      );

      const data = await response.json();

      // If AccuWeather is configured, fetch it and compute blended scalars for current conditions
      let accu: any = null;
      try {
        if (ACCUWEATHER_API_KEY) accu = await fetchAccuWeatherByCoords(lat, lng);
      } catch (e) {
        console.warn('AccuWeather fallback failed', e);
      }

      // Blend core current scalars where possible (we keep hourly/daily arrays from Open-Meteo to preserve forecasts)
      const blendedTemp = blendScalar(data?.current?.temperature_2m, accu?.current?.temp_c, BLEND_WEIGHTS.temperature);
      const blendedHumidity = blendScalar(data?.current?.relative_humidity_2m, accu?.current?.humidity, BLEND_WEIGHTS.humidity);
      const blendedWind = blendScalar(data?.current?.wind_speed_10m * 3.6, accu?.current?.wind_kmh, BLEND_WEIGHTS.wind);
      const blendedPressure = blendScalar(normalizePressure(data?.current?.surface_pressure || data?.current?.pressure_msl), accu?.current?.pressure_hpa, BLEND_WEIGHTS.pressure);
      const blendedUVday = blendScalar(data?.daily?.uv_index_max?.[0], accu?.daily?.DailyForecasts?.[0]?.AirAndPollen?.find((x:any)=>x.Name === 'UVIndex')?.Value, BLEND_WEIGHTS.uv);

      // For downstream code we still use 'data' arrays but use blended scalar values for display & alerts
      const weatherCode = data.current.weather_code;
      const weatherInfo = getWeatherInfoFromCode(weatherCode);

      const weather: WeatherData = {
        city: cityName,
        country: country,
        region: region,
        temp: typeof blendedTemp === 'number' ? Math.round(blendedTemp*10)/10 : data.current.temperature_2m,
        feelsLike: data.current.apparent_temperature,
        humidity: typeof blendedHumidity === 'number' ? Math.round(blendedHumidity) : data.current.relative_humidity_2m,
        wind: typeof blendedWind === 'number' ? Math.round(blendedWind) : data.current.wind_speed_10m * 3.6,
        pressure: typeof blendedPressure === 'number' ? Math.round(blendedPressure) : (normalizePressure(data.current.surface_pressure || data.current.pressure_msl) ?? 0),
        visibility: Math.max(2, 10 - (data.current.cloud_cover / 10)),
        description: weatherInfo.description,
        icon: '', // temporarily set; will set below using mapWeatherCodeToIcon
        weatherCode: weatherCode,
        sunrise: Math.floor(new Date(data.daily.sunrise[0]).getTime() / 1000),
        sunset: Math.floor(new Date(data.daily.sunset[0]).getTime() / 1000)
      };

      // Use SunCalc to compute precise local sunrise/sunset when possible
      try {
        const sunTimes = SunCalc.getTimes(new Date(), lat, lng);
        weather.sunrise = Math.floor(sunTimes.sunrise.getTime() / 1000);
        weather.sunset = Math.floor(sunTimes.sunset.getTime() / 1000);
      } catch (e) {
        // keep API-provided times
      }

      // determine day/night for current time using sunrise/sunset from API/SunCalc
      const nowSec = Math.floor(Date.now() / 1000);
      const isNightNow = nowSec < weather.sunrise || nowSec >= weather.sunset;
      weather.icon = mapWeatherCodeToIcon(weatherCode, isNightNow);

      // compute current UV from hourly if available
      const times: string[] = data?.hourly?.time || [];
      let currentUV: number | undefined = undefined;
      if (data?.hourly?.uv_index) {
        let idx = 0;
        const now = new Date();
        for (let i = 0; i < times.length; i++) {
          if (new Date(times[i]) >= now) { idx = i; break; }
        }
        currentUV = data.hourly.uv_index[idx] ?? data.daily?.uv_index_max?.[0];
      } else {
        currentUV = data.daily?.uv_index_max?.[0];
      }

      const env = generateEnvironmentalData(weather, data);
      if (typeof currentUV === 'number') env.uv = currentUV;
      else if (typeof blendedUVday === 'number') env.uv = Math.round(blendedUVday);


      // If a local CO2 endpoint is configured, start polling it (overrides network CO2 when available)
      try {
        if (co2PollCleanupRef.current) { co2PollCleanupRef.current(); co2PollCleanupRef.current = null; }
        if (LOCAL_CO2_ENDPOINT) {
          const cleanup = await pollLocalCO2(lat, lng);
          if (typeof cleanup === 'function') co2PollCleanupRef.current = cleanup;
        }
      } catch (e) {
        console.warn('Local CO2 poll init failed', e);
      }

      setWeatherData(weather);
      setEnvData(env);
      processHourlyForecast(data);
      processDailyForecast(data);
      checkAlerts(weather, env, data);
      setLastUpdate(new Date().toLocaleString());

      // if caller requested it, smooth-scroll to the primary dashboard card
      if (scrollToDashboard && primaryCardY !== null && scrollRef.current) {
        setTimeout(() => {
          scrollRef.current?.scrollTo({ y: Math.max(0, primaryCardY - 20), animated: true });
        }, 240);
      }
    } catch (error) {
      console.error('Error fetching weather:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const searchCity = async () => {
    if (!searchInput.trim()) return;

    try {
      setLoading(true);
      const geoResponse = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(searchInput)}&count=1&language=en&format=json`
      );
      const geoData = await geoResponse.json();

      if (geoData.results?.[0]) {
        const loc = geoData.results[0];
        await fetchWeatherByCoords(
          loc.latitude,
          loc.longitude,
          loc.name,
          loc.country || 'Unknown',
          loc.admin1 || '',
          true
        );
        setSearchInput('');
      }
    } catch (error) {
      console.error('Error searching city:', error);
      setLoading(false);
    }
  };

  const processHourlyForecast = (data: any) => {
    const times = data.hourly.time;
    const temps = data.hourly.temperature_2m;
    const codes = data.hourly.weather_code;
    const isDays = data.hourly.is_day;
    const clouds = data.hourly.cloudcover;

    const now = Date.now();
    // Choose the hourly index closest to the current time, preferring a recent hour (within 30m) or soon (within 90m)
    let startIndex = 0;
    let bestIndex = -1;
    let bestAbsDiff = Infinity;
    const WINDOW_BEFORE = 30 * 60 * 1000; // 30 minutes
    const WINDOW_AFTER = 90 * 60 * 1000; // 90 minutes

    // First pass: find an index within a reasonable window around now
    for (let i = 0; i < times.length; i++) {
      const t = new Date(times[i]).getTime();
      const diff = t - now;
      if (diff >= -WINDOW_BEFORE && diff <= WINDOW_AFTER) {
        if (Math.abs(diff) < bestAbsDiff) {
          bestAbsDiff = Math.abs(diff);
          bestIndex = i;
        }
      }
    }

    // Fallback: pick the overall nearest timestamp
    if (bestIndex === -1) {
      bestAbsDiff = Infinity;
      for (let i = 0; i < times.length; i++) {
        const t = new Date(times[i]).getTime();
        const diff = Math.abs(t - now);
        if (diff < bestAbsDiff) {
          bestAbsDiff = diff;
          bestIndex = i;
        }
      }
    }

    if (bestIndex >= 0) startIndex = bestIndex;

    const forecast: HourlyForecast[] = [];
    for (let i = 0; i < Math.min(24, times.length - startIndex); i++) {
      const index = startIndex + i;
      const hourTime = new Date(times[index]);
      const isDay = Array.isArray(isDays) ? !!isDays[index] : (hourTime.getHours() >= 6 && hourTime.getHours() < 18);
      const cloud = Array.isArray(clouds) ? clouds[index] : 0;
      forecast.push({
        time: i === 0 ? 'Now' : hourTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        temp: Math.round(temps[index]),
        icon: mapWeatherCodeToIcon(codes[index], !isDay, cloud)
      });
    }
    setHourlyForecast(forecast);
  };

  const processDailyForecast = (data: any) => {
    const dates = data.daily.time;
    const tMax = data.daily.temperature_2m_max;
    const tMin = data.daily.temperature_2m_min;
    const codes = data.daily.weather_code;

    const forecast: DailyForecast[] = [];
    for (let i = 0; i < Math.min(7, dates.length); i++) {
      const forecastDate = new Date(dates[i]);
      forecast.push({
        day: i === 0 ? 'Today' : forecastDate.toLocaleDateString([], { weekday: 'short' }),
        maxTemp: Math.round(tMax[i]),
        minTemp: Math.round(tMin[i]),
        icon: mapWeatherCodeToIcon(codes[i], false),
        date: forecastDate.toLocaleDateString([], { month: 'short', day: 'numeric' })
      });
    }
    setDailyForecast(forecast);
  };

  // small helper to render consistent icon badges
  function IconBadge({ name, size = 18, bg = 'rgba(34,197,94,0.08)', color = '#ffffff' }: { name: string; size?: number; bg?: string; color?: string }) {
    return (
      <View style={[styles.iconBadge, { backgroundColor: bg }]}> 
        <Ionicons name={name as any} size={size} color={color} />
      </View>
    );
  }

  const getAQIStatus = (aqi: number) => {
    if (aqi <= 50) return { status: 'Good - Air quality is satisfactory', color: '#22c55e', width: 20 };
    if (aqi <= 100) return { status: 'Moderate - Acceptable', color: '#eab308', width: 40 };
    if (aqi <= 150) return { status: 'Unhealthy for Sensitive Groups', color: '#f97316', width: 60 };
    if (aqi <= 200) return { status: 'Unhealthy - Everyone may experience effects', color: '#ef4444', width: 80 };
    return { status: 'Very Unhealthy - Health alert', color: '#dc2626', width: 100 };
  };

  const onRefresh = () => {
    setRefreshing(true);
    if (weatherData) {
      fetchWeatherByCoords(14.5995, 120.9842, weatherData.city, weatherData.country, weatherData.region);
    }
  };

  const visibleAlerts = alerts.filter(a => !dismissedAlertIds.includes(a.id));

  return (
    <View style={styles.container}> 
      <StatusBar barStyle="light-content" backgroundColor="#0f172a" />
      
      <ScrollView
        ref={scrollRef}
        style={styles.scrollView}
        refreshControl={
          <RefreshControl 
            refreshing={refreshing} 
            onRefresh={onRefresh} 
            tintColor="#22c55e"
            colors={['#22c55e']}
          />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.logoContainer}>
            <TouchableOpacity onPress={() => { if (doLightningRef.current) doLightningRef.current(true); }} accessible accessibilityRole="button" accessibilityLabel="Verde logo">
              <Animated.View style={[styles.leafWrapper, { transform: [{ scale: leafScale }] }]}> 
                <Animated.View style={[styles.leafGlow, { opacity: leafGlow }]}/>

                {/* sparks for lightning burst */}
                <View style={styles.sparkContainer} pointerEvents="none">
                  {sparkAnimsRef.current.map((s, i) => (
                    <Animated.View
                      key={i}
                      style={[
                        styles.spark,
                        {
                          opacity: s.opacity,
                          transform: [
                            { translateX: s.tx },
                            { translateY: s.ty },
                            { scale: s.tx.interpolate ? s.tx.interpolate({ inputRange: [-80, 0, 80], outputRange: [0.6, 1, 0.6] }) : 1 }
                          ]
                        }
                      ]}
                    />
                  ))}
                </View>

                <View style={[styles.iconBadgeLogo, leafFlash && styles.iconBadgeActive]}> 
                  <Ionicons name="leaf" size={20} color={leafFlash ? '#0b1220' : '#ffffff'} />
                </View> 
              </Animated.View>
            </TouchableOpacity>
            <Text style={[styles.logoText, leafFlash && styles.logoTextFlash]}>VERDE</Text>
          </View>
          <Text style={styles.tagline}>Urban Climate Monitoring System</Text>

          {/* notification button (top-right) */}
          <TouchableOpacity style={styles.notificationButton} onPress={toggleAlertsPanel} accessible accessibilityRole="button" accessibilityLabel="Toggle alerts">
            <View style={[styles.iconBadgeSmall, showAlertsPanel && styles.iconBadgeActive]}>
              <Image source={require('../../assets/images/icon.png')} style={{ width: 20, height: 20, tintColor: showAlertsPanel ? '#0b1220' : '#ffffff' }} />
            </View>
            {visibleAlerts.length > 0 && (
              <View style={[styles.notificationBadge, visibleAlerts.some(a => a.type === 'danger') && styles.notificationBadgeDanger]}>
                <Text style={styles.notificationBadgeText}>{visibleAlerts.length > 9 ? '9+' : visibleAlerts.length}</Text>
              </View>
            )}  
          </TouchableOpacity>


        </View>

        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <View style={styles.searchBar}>
            <TextInput
              style={styles.searchInput}
              placeholder="Search City"
              placeholderTextColor="#64748b"
              value={searchInput}
              onChangeText={setSearchInput}
              onSubmitEditing={searchCity}
            />
            <TouchableOpacity style={styles.searchButton} onPress={searchCity}>
              <Ionicons name="search" size={20} color="white" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Featured Cities */}
        <View style={styles.featuredCities}>
          <View style={styles.sectionHeader}>
            <IconBadge name="business" size={16} />
            <Text style={styles.sectionTitle}>URBAN Philippines</Text>
          </View>

          {/* Metro Manila */}
          <View style={styles.cityCategory}>
            <View style={styles.categoryHeader}>
              <IconBadge name="business" size={14} />
              <Text style={styles.categoryTitle}>METRO MANILA</Text>
            </View>
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              style={styles.cityScrollContainer}
            >
              <View style={styles.cityGrid}>
                {philippineCities.metroManila.map((city) => (
                  <TouchableOpacity
                    key={city.name}
                    style={styles.cityCard}
                    onPress={() => fetchWeatherByCoords(city.lat, city.lng, city.name, 'PH', city.region, true)}
                  >
                    <View style={styles.iconBadgeSmall}>
                      <Ionicons name="location" size={16} color="#ffffff" />
                    </View>
                    <Text style={styles.cityName}>{city.name}</Text>
                    <Text style={styles.cityRegion}>{city.region}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>

          {/* Major Urban Areas */}
          <View style={styles.cityCategory}>
            <View style={styles.categoryHeader}>
              <IconBadge name="map" size={14} />
              <Text style={styles.categoryTitle}>MAJOR URBAN AREAS</Text>
            </View>
            <View style={styles.tabs}>
              {(['luzon', 'visayas', 'mindanao'] as const).map((region) => (
                <TouchableOpacity
                  key={region}
                  style={[styles.tab, selectedRegion === region && styles.tabActive]}
                  onPress={() => setSelectedRegion(region)}
                >
                  <Text style={[styles.tabText, selectedRegion === region && styles.tabTextActive]}>
                    {region.charAt(0).toUpperCase() + region.slice(1)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <ScrollView 
              horizontal 
              showsHorizontalScrollIndicator={false}
              style={styles.cityScrollContainer}
            >
              <View style={styles.cityGrid}>
                {philippineCities[selectedRegion].map((city) => (
                  <TouchableOpacity
                    key={city.name}
                    style={styles.cityCard}
                    onPress={() => fetchWeatherByCoords(city.lat, city.lng, city.name, 'PH', city.region, true)}
                  >
                    <View style={styles.iconBadgeSmall}>
                      <Ionicons name="location" size={16} color="#ffffff" />
                    </View>
                    <Text style={styles.cityName}>{city.name}</Text>
                    <Text style={styles.cityRegion}>{city.region}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </ScrollView>
          </View>
        </View>

        {loading && !weatherData ? (
          <ActivityIndicator size="large" color="#22c55e" style={styles.loader} />
        ) : weatherData && envData ? (
          <>
            {/* Primary Weather Card */}
            <View style={styles.primaryCard} onLayout={(e) => setPrimaryCardY(e.nativeEvent.layout.y)}>
              <View style={styles.topBorder} />
              <View style={styles.cityContainer}>
                <Text style={styles.city}>{weatherData.city}</Text>
                <Text style={styles.country}>{weatherData.country}</Text>
              </View>
              <View style={styles.tempContainer}>
                <Text style={styles.celsius}>{Math.round(weatherData.temp)}°C</Text>
                <Text style={styles.fahrenheit}>
                  {Math.round(weatherData.temp * 9/5 + 32)}°F
                </Text>
                <Text style={styles.feelsLike}>
                  Feels like {Math.round(weatherData.feelsLike)}°C
                </Text>
              </View>
              <View style={styles.weatherIconContainer}>
                {(() => {
                  const colors = getConditionColors(weatherData.icon as string | undefined);
                  return (
                    <View style={[styles.iconBadgeLarge, { backgroundColor: colors.bg, borderColor: colors.border }]}> 
                      <MaterialCommunityIcons name={weatherData.icon as any} size={36} color={colors.color} />
                    </View>
                  );
                })()}
              </View>
              <Text style={styles.description}>{weatherData.description}</Text>
            </View>

            {/* Metrics Grid */}
            <View style={styles.metricsGrid}>
              {/* Air Quality */}
              <View style={styles.metricCard}>
                <View style={styles.metricHeader}>
                  <IconBadge name="cloudy" size={16} />
                  <Text style={styles.metricLabel}>AIR QUALITY INDEX</Text>
                </View>
                <Text style={styles.metricValueLarge}>{envData.aqi}</Text>
                <Text style={styles.metricSubtext}>AQI</Text>
                <View style={styles.aqiBar}>
                  <View style={[
                    styles.aqiLevel,
                    { 
                      width: `${getAQIStatus(envData.aqi).width}%`, 
                      backgroundColor: getAQIStatus(envData.aqi).color 
                    }
                  ]} />
                </View>
                <Text style={[styles.aqiStatus, { color: getAQIStatus(envData.aqi).color }]}>
                  {getAQIStatus(envData.aqi).status}
                </Text>
              </View>

              {/* Humidity */}
              <View style={styles.metricCard}>
                <View style={styles.metricHeader}>
                  <IconBadge name="water" size={16} />
                  <Text style={styles.metricLabel}>HUMIDITY</Text>
                </View>
                <Text style={styles.metricValue}>{weatherData.humidity}%</Text>
                <Text style={styles.metricSubtext}>Relative Humidity</Text>
              </View>

              {/* Wind Speed */}
              <View style={styles.metricCard}>
                <View style={styles.metricHeader}>
                  <IconBadge name="speedometer" size={16} />
                  <Text style={styles.metricLabel}>WIND SPEED</Text>
                </View>
                <Text style={styles.metricValue}>{weatherData.wind.toFixed(1)}</Text>
                <Text style={styles.metricSubtext}>km/h</Text>
              </View>

              {/* UV Index */}
              <View style={styles.metricCard}>
                <View style={styles.metricHeader}>
                  <IconBadge name="sunny" size={16} />
                  <Text style={styles.metricLabel}>UV INDEX</Text>
                </View>
                <Text style={styles.metricValue}>{envData.uv}</Text>
                <Text style={styles.metricSubtext}>UV Radiation</Text>
              </View>

              {/* Pressure */}
              <View style={styles.metricCard}>
                <View style={styles.metricHeader}>
                  <IconBadge name="speedometer-outline" size={16} />
                  <Text style={styles.metricLabel}>PRESSURE</Text>
                </View>
                <Text style={styles.metricValue}>{weatherData.pressure}</Text>
                <Text style={styles.metricSubtext}>hPa</Text>
              </View>

              {/* CO2 */}
              <View style={[styles.metricCard, styles.co2Card]}>
                <View style={styles.metricHeader}>
                  <Ionicons name="cloud" size={20} color="#eab308" />
                  <Text style={styles.metricLabel}>CO2 LEVEL</Text>
                </View>
                <Text style={[styles.metricValue, styles.co2Value]}>{envData.co2 ?? '--'}</Text>
                <Text style={styles.metricSubtext}>ppm</Text>
              </View>

              {/* Visibility */}
              <View style={styles.metricCard}>
                <View style={styles.metricHeader}>
                  <IconBadge name="eye" size={16} />
                  <Text style={styles.metricLabel}>VISIBILITY</Text>
                </View>
                <Text style={styles.metricValue}>{weatherData.visibility.toFixed(1)}</Text>
                <Text style={styles.metricSubtext}>km</Text>
              </View>

              {/* Sun Cycle */}
              <View style={styles.metricCard}>
                <View style={styles.metricHeader}>
                  <IconBadge name="sunny-outline" size={16} />
                  <Text style={styles.metricLabel}>SUN CYCLE</Text>
                </View>
                <View style={styles.sunTimes}>
                  <View style={styles.sunTime}>
                    <View style={[styles.iconBadgeSmall, { backgroundColor: 'rgba(234,179,8,0.1)', borderColor: 'rgba(234,179,8,0.24)' }]}>
                      <Ionicons name="arrow-up" size={16} color="#eab308" />
                    </View>
                    <Text style={styles.sunValue}>
                      {new Date(weatherData.sunrise * 1000).toLocaleTimeString([], { 
                        hour: '2-digit', 
                        minute: '2-digit' 
                      })}
                    </Text>
                    <Text style={styles.sunLabel}>SUNRISE</Text>
                  </View>
                  <View style={styles.sunTime}>
                    <View style={[styles.iconBadgeSmall, { backgroundColor: 'rgba(234,179,8,0.1)', borderColor: 'rgba(234,179,8,0.24)' }]}>
                      <Ionicons name="arrow-down" size={16} color="#eab308" />
                    </View>
                    <Text style={styles.sunValue}>
                      {new Date(weatherData.sunset * 1000).toLocaleTimeString([], { 
                        hour: '2-digit', 
                        minute: '2-digit' 
                      })}
                    </Text>
                    <Text style={styles.sunLabel}>SUNSET</Text>
                  </View>
                </View>
              </View>

              {/* Hourly Forecast */}
              <View style={[styles.metricCard, styles.forecastCard]}>
                <View style={styles.metricHeader}>
                  <IconBadge name="time" size={16} />
                  <Text style={styles.metricLabel}>HOURLY FORECAST</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.forecastScroll}>
                  {hourlyForecast.map((hour, index) => (
                    <View key={index} style={styles.hourCard}>
                      <Text style={styles.hourTime}>{hour.time}</Text>
                      {(() => {
                        const colors = getConditionColors(hour.icon as string | undefined);
                        return (
                          <View style={[styles.iconBadgeSmall, { backgroundColor: colors.bg, borderColor: colors.border }]}> 
                            <MaterialCommunityIcons name={hour.icon as any} size={18} color={colors.color} />
                          </View>
                        );
                      })()}
                      <Text style={styles.hourTemp}>{hour.temp}°C</Text>
                    </View>
                  ))}
                </ScrollView>
              </View>

              {/* Daily Forecast */}
              <View style={[styles.metricCard, styles.forecastCard]}>
                <View style={styles.metricHeader}>
                  <IconBadge name="calendar" size={16} />
                  <Text style={styles.metricLabel}>7-DAY FORECAST</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.dailyForecastScroll}>
                  {dailyForecast.map((day, index) => (
                    <TouchableOpacity
                      key={index}
                      activeOpacity={0.9}
                      onPressIn={() => setPressedDay(index)}
                      onPressOut={() => setPressedDay(null)}
                      style={{ marginHorizontal: 6 }}
                    >
                      <View style={[
                        styles.dayCardHorizontal,
                        index === 0 && styles.dayCardToday,
                        pressedDay === index && styles.dayCardPressed,
                      ]}>
                        <Text style={[styles.dayName, index === 0 && styles.dayNameToday]}>{day.day}</Text>
                        {(() => {
                          let colors = getConditionColors(day.icon as string | undefined);
                          // normalize rain icons to match other icons' green styling in 7-day forecast
                          if (day.icon?.includes('rain') || day.icon === 'weather-pouring') {
                            colors = { bg: 'rgba(34,197,94,0.08)', color: '#ffffff', border: 'rgba(34,197,94,0.06)' };
                          }
                          const bgStyle = index === 0 ? { backgroundColor: '#22c55e', borderColor: 'rgba(34,197,94,0.9)' } : { backgroundColor: colors.bg, borderColor: colors.border };
                          const iconColor = index === 0 ? '#0b1220' : colors.color;
                          return (
                            <View style={[styles.iconBadge, bgStyle]}> 
                              <MaterialCommunityIcons name={day.icon as any} size={20} color={iconColor} />
                            </View>
                          );
                        })()}
                        <Text style={[styles.dayTemp, index === 0 && styles.dayTempToday]}>
                          <Text style={[styles.dayMax, index === 0 && styles.dayMaxToday]}>{day.maxTemp}°</Text> / <Text style={[styles.dayMin, index === 0 && styles.dayMinToday]}>{day.minTemp}°</Text>
                        </Text>
                        <Text style={[styles.dayLabel, index === 0 && styles.dayLabelToday]}>{day.date}</Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            </View>



            {/* Footer */}
            <View style={styles.footer}>
              <Text style={styles.footerText}>Verde Urban Climate Monitoring System</Text>
              <Text style={styles.lastUpdate}>
                Last updated: <Text style={styles.lastUpdateTime}>{lastUpdate}</Text>
              </Text>
            </View>
          </>
        ) : null}
      </ScrollView>

      {showAlertsPanel && (
        <>
          {/* animated dim backdrop */}
          <Animated.View style={[styles.overlay, { opacity: alertsAnim.interpolate({ inputRange: [0,1], outputRange: [0, 0.45] }) }]} pointerEvents="box-none">
            <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={toggleAlertsPanel} />
          </Animated.View>

          {/* floating alerts panel */}
          <Animated.View style={[styles.topAlertsFloating, { opacity: alertsAnim, transform: [{ translateY: alertsAnim.interpolate({ inputRange: [0,1], outputRange: [-12,0] }) }] }]} pointerEvents="box-none">
            <View style={styles.alertsPanelCompact}>
              <View style={styles.alertsHeader}>
                <View style={[styles.iconBadgeSmall, { backgroundColor: 'rgba(234,179,8,0.08)', borderColor: 'rgba(234,179,8,0.18)' }]}> 
                  <Ionicons name="notifications" size={16} color="#eab308" />
                </View>
                <Text style={styles.alertsTitle}>Environmental Alerts</Text>
                <TouchableOpacity onPress={toggleAlertsPanel} style={{ marginLeft: 'auto' }}>
                  <Ionicons name="close" size={20} color="#94a3b8" />
                </TouchableOpacity>
              </View>

              {visibleAlerts.length === 0 ? (
                <Text style={styles.noAlerts}>No active alerts</Text>
              ) : (
                <>
                  <ScrollView style={styles.alertsList} contentContainerStyle={{ paddingVertical: 6 }}>
                    {visibleAlerts.slice(0, 3).map((alert, idx) => (
                      <View key={alert.id}>
                        <TouchableOpacity activeOpacity={0.85} onPress={() => setExpandedAlert(expandedAlert === alert.id ? null : alert.id)} style={styles.alertRowCompact}>
                          <View style={[styles.alertDot, alert.type === 'danger' ? styles.alertDotDanger : styles.alertDotWarning]} />
                          <View style={styles.alertIconWrapCompact}>
                            <Ionicons name={alert.icon} size={14} color={alert.type === 'danger' ? '#ef4444' : '#eab308'} />
                          </View>
                          <View style={styles.alertTextWrap}>
                            <Text style={styles.alertMessageText} numberOfLines={1} ellipsizeMode="tail">{alert.message}</Text>
                            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                              {alert.period && <Text style={styles.alertPeriodText}>{alert.period}</Text>}
                              <Text style={[styles.alertPeriodText, { fontStyle: 'italic' }]}>{new Date(alert.createdAt || '').toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</Text>
                            </View>
                          </View>
                          <TouchableOpacity onPress={() => dismissAlert(alert.id)} style={{ marginLeft: 10 }}>
                            <Text style={styles.dismissButton}>Dismiss</Text>
                          </TouchableOpacity>
                        </TouchableOpacity>

                        {expandedAlert === alert.id && alert.detail ? (
                          <View style={{ paddingHorizontal: 12, paddingBottom: 8 }}>
                            <Text style={styles.alertDetailText}>{alert.detail}</Text>
                          </View>
                        ) : null}
                      </View>
                    ))}

                    {visibleAlerts.length > 3 && (
                      <View style={{ paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center' }}>
                        <Text style={{ color: '#94a3b8', fontSize: 12 }}>and {visibleAlerts.length - 3} more…</Text>
                      </View>
                    )}
                  </ScrollView>
                </>
              )} 
            </View>
          </Animated.View>
        </>
      )} 
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0f172a',
  },
  scrollView: {
    flex: 1,
  },
  header: {
    paddingTop: 60,
    paddingBottom: 20,
    paddingHorizontal: 20,
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(34, 197, 94, 0.2)',
  },
  logoContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  leafWrapper: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  leafGlow: {
    position: 'absolute',
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: 'rgba(34,197,94,0.25)',
    zIndex: -1,
  },
  sparkContainer: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    width: 80,
    height: 80,
    marginLeft: -40,
    marginTop: -40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spark: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.98)',
    shadowColor: '#22c55e',
    shadowOpacity: 0.9,
    shadowRadius: 6,
    elevation: 2,
  },
  logoText: {
    fontSize: 48,
    fontWeight: '800',
    color: '#22c55e',
    letterSpacing: 4,
  },
  logoTextFlash: {
    color: '#ffffff'
  },
  tagline: {
    color: '#94a3b8',
    fontSize: 14,
  },
  searchContainer: {
    padding: 20,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: 'rgba(34, 197, 94, 0.2)',
    paddingLeft: 20,
    paddingRight: 8,
    paddingVertical: 8,
  },
  searchInput: {
    flex: 1,
    color: '#f8fafc',
    fontSize: 16,
    paddingVertical: 8,
    textAlign: 'center',
    fontWeight: '500',
  },
  searchButton: {
    backgroundColor: '#22c55e',
    borderRadius: 12,
    padding: 12,
    width: 45,
    height: 45,
    justifyContent: 'center',
    alignItems: 'center',
  },
  featuredCities: {
    padding: 20,
    paddingTop: 0,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(34, 197, 94, 0.2)',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginBottom: 25,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(34, 197, 94, 0.2)',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#f8fafc',
  },
  cityCategory: {
    marginBottom: 25,
  },
  categoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 15,
  },
  categoryTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94a3b8',
    letterSpacing: 1,
  },
  tabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 15,
  },
  tab: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.2)',
  },
  tabActive: {
    backgroundColor: '#22c55e',
    borderColor: 'transparent',
  },
  tabText: {
    color: '#94a3b8',
    fontSize: 13,
    fontWeight: '500',
  },
  tabTextActive: {
    color: 'white',
  },
  cityGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  cityScrollContainer: {
    marginHorizontal: -20,
    paddingHorizontal: 20,
  },
  cityCard: {
    width: 110,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.2)',
    padding: 15,
    alignItems: 'center',
  },
  cityName: {
    color: '#f8fafc',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 8,
    textAlign: 'center',
  },
  cityRegion: {
    color: '#64748b',
    fontSize: 10,
    marginTop: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  loader: {
    marginTop: 50,
  },
  primaryCard: {
    margin: 20,
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.2)',
    padding: 30,
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  topBorder: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: '#22c55e',
  },
  cityContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 15,
    marginTop: 5,
  },
  city: {
    fontSize: 32,
    fontWeight: '700',
    color: '#f8fafc',
  },
  country: {
    fontSize: 14,
    fontWeight: '500',
    color: '#22c55e',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  tempContainer: {
    alignItems: 'center',
    marginVertical: 20,
  },
  celsius: {
    fontSize: 72,
    fontWeight: '800',
    color: '#22c55e',
    lineHeight: 80,
  },
  fahrenheit: {
    fontSize: 20,
    fontWeight: '500',
    color: '#94a3b8',
    marginTop: 5,
  },
  feelsLike: {
    fontSize: 14,
    color: '#64748b',
    marginTop: 8,
  },
  weatherIconContainer: {
    marginVertical: 20,
  },
  description: {
    fontSize: 18,
    fontWeight: '500',
    color: '#94a3b8',
    textTransform: 'capitalize',
  },
  metricsGrid: {
    paddingHorizontal: 20,
    gap: 15,
  },
  metricCard: {
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.2)',
    padding: 20,
  },
  metricHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  metricLabel: {
    fontSize: 11,
    color: '#94a3b8',
    fontWeight: '500',
    letterSpacing: 0.5,
  },
  metricValue: {
    fontSize: 28,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 4,
  },
  metricValueLarge: {
    fontSize: 40,
    fontWeight: '700',
    color: '#f8fafc',
    marginBottom: 4,
  },
  metricSubtext: {
    fontSize: 12,
    color: '#64748b',
  },
  aqiBar: {
    width: '100%',
    height: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 4,
    marginVertical: 12,
    overflow: 'hidden',
  },
  aqiLevel: {
    height: '100%',
    borderRadius: 4,
  },
  aqiStatus: {
    fontSize: 13,
    fontWeight: '500',
  },
  co2Card: {
    borderColor: 'rgba(234, 179, 8, 0.3)',
  },
  co2Value: {
    color: '#eab308',
  },
  sunTimes: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 10,
  },
  sunTime: {
    alignItems: 'center',
    gap: 5,
  },
  sunValue: {
    fontSize: 18,
    fontWeight: '600',
    color: '#f8fafc',
  },
  sunLabel: {
    fontSize: 10,
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  forecastCard: {
    width: width - 40,
  },
  forecastScroll: {
    marginTop: 10,
    marginHorizontal: -10,
  },
  hourCard: {
    backgroundColor: 'rgba(34, 197, 94, 0.1)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.2)',
    padding: 15,
    marginHorizontal: 5,
    minWidth: 80,
    alignItems: 'center',
  },
  hourTime: {
    fontSize: 13,
    color: '#94a3b8',
    marginBottom: 8,
    fontWeight: '600',
  },
  hourTemp: {
    fontSize: 16,
    fontWeight: '600',
    color: '#f8fafc',
    marginTop: 8,
  },
  dailyForecastScroll: {
    marginTop: 10,
    marginHorizontal: -10,
    paddingVertical: 4,
  },
  dayCardHorizontal: {
    backgroundColor: 'rgba(34, 197, 94, 0.08)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.12)',
    padding: 12,
    marginHorizontal: 6,
    minWidth: 110,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  dayCardToday: {
    backgroundColor: '#22c55e',
    borderColor: 'rgba(34, 197, 94, 0.9)',
  },
  dayCardPressed: {
    transform: [{ scale: 0.98 }],
  },
  dayName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#94a3b8',
    marginBottom: 8,
  },
  dayNameToday: {
    color: '#0b1220',
  },
  dayTemp: {
    fontSize: 15,
    fontWeight: '600',
    color: '#f8fafc',
    marginTop: 8,
  },
  dayTempToday: {
    color: '#0b1220',
  },
  dayMax: {
    fontSize: 18,
    fontWeight: '800',
    color: '#f8fafc',
  },
  dayMaxToday: {
    color: '#0b1220',
  },
  dayMin: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94a3b8',
  },
  dayMinToday: {
    color: '#0b1220',
  },
  dayLabel: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 6,
  },
  dayLabelToday: {
    color: '#0b1220',
  },
  alertsPanel: {
    margin: 20,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.2)',
    padding: 25,
  },
  alertsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  alertsTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#f8fafc',
  },
  noAlerts: {
    textAlign: 'center',
    color: '#64748b',
    padding: 12,
    fontStyle: 'italic',
  },
  alertItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: 8,
    marginBottom: 8,
  },
  alertWarning: {
    backgroundColor: 'rgba(234, 179, 8, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(234, 179, 8, 0.12)',
  },
  alertDanger: {
    backgroundColor: 'rgba(239, 68, 68, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.12)',
  },
  alertMessage: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#f8fafc',
  },
  // compact styles for minimal alerts
  alertRowCompact: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.03)'
  },
  alertDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 10,
  },
  alertDotDanger: { backgroundColor: '#ef4444' },
  alertDotWarning: { backgroundColor: '#eab308' },
  alertIconWrapCompact: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.02)',
    marginRight: 10,
  },

  footer: {
    padding: 25,
    borderTopWidth: 1,
    borderTopColor: 'rgba(34, 197, 94, 0.2)',
    alignItems: 'center',
    gap: 8,
  },
  footerText: {
    color: '#64748b',
    fontSize: 13,
  },
  lastUpdate: {
    color: '#64748b',
    fontSize: 12,
  },
  lastUpdateTime: {
    color: '#22c55e',
    fontWeight: '500',
  },
  iconBadgeSmall: {
    width: 44,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(34,197,94,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.06)',
    shadowColor: '#22c55e',
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 6,
  },
  iconBadge: {
    width: 44,
    height: 44,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(34,197,94,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.06)',
    shadowColor: '#22c55e',
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  iconBadgeLarge: {
    width: 96,
    height: 96,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#22c55e',
    shadowColor: '#06b6d4',
    shadowOpacity: 0.16,
    shadowRadius: 20,
    elevation: 6,
    marginVertical: 6,
  },
  iconBadgeLogo: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(34,197,94,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.06)',
  },
  iconBadgeActive: {
    backgroundColor: '#22c55e',
  },
  notificationButton: {
    position: 'absolute',
    right: 20,
    top: 28,
    zIndex: 20,
  },
  notificationBadge: {
    position: 'absolute',
    right: -6,
    top: -6,
    backgroundColor: '#ef4444',
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#0f172a',
    zIndex: 21,
  },
  notificationBadgeText: {
    color: 'white',
    fontSize: 11,
    fontWeight: '700',
  },
  dismissButton: {
    color: '#94a3b8',
    fontSize: 12,
    fontWeight: '700'
  },
  alertDetailText: {
    color: '#cbd5e1',
    fontSize: 13,
    lineHeight: 18,
  },
  dismissAllButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.03)'
  },
  dismissAllText: {
    color: '#94a3b8',
    fontSize: 13,
    fontWeight: '700'
  },
  topAlertsContainer: {
    width: '100%',
    marginTop: 12,
    paddingHorizontal: 20,
  },
  overlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: '#000',
    zIndex: 18,
  },
  topAlertsFloating: {
    position: 'absolute',
    left: 12,
    right: 12,
    top: 48,
    paddingHorizontal: 0,
    zIndex: 20,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 6 },
    elevation: 12,
  },
  alertsPanelCompact: {
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(34,197,94,0.12)',
  },
  alertsList: {
    maxHeight: 260,
  },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.03)'
  },
  alertSeverity: {
    width: 8,
    height: 40,
    borderRadius: 4,
    marginRight: 12,
  },
  alertSeverityDanger: {
    backgroundColor: '#ef4444'
  },
  alertSeverityWarning: {
    backgroundColor: '#eab308'
  },
  alertIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.03)',
    marginRight: 12,
  },
  alertTextWrap: {
    flex: 1,
  },
  alertMessageText: {
    color: '#f8fafc',
    fontWeight: '600',
    fontSize: 13,
  },
  alertPeriodText: {
    color: '#94a3b8',
    fontSize: 11,
    marginTop: 4,
  },
  notificationBadgeDanger: {
    backgroundColor: '#ef4444',
    borderColor: '#000'
  }
});