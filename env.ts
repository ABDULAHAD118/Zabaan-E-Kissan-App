// Environment Configuration
export const ENV = {
    // Dev builds talk to the backend on this Mac's Wi-Fi IP (phone on the same Wi-Fi);
    // release APKs built by CI use the production server
    API_BASE_URL: __DEV__ ? 'http://192.168.1.8:8000' : 'https://fyp.abdulahadhussain.tech',
    SOCKET_URL: __DEV__ ? 'ws://192.168.1.8:8000' : 'wss://fyp.abdulahadhussain.tech',
    APP_NAME: 'Zabaan-E-Kissan',
    APP_VERSION: '1.0.0',
} as const;

// API Endpoints
export const API_ENDPOINTS = {
    CITIES: `${ENV.API_BASE_URL}/crop/cities`,
    PRICES: `${ENV.API_BASE_URL}/crop/prices`,
    CHAT: `${ENV.API_BASE_URL}/chat`,
    TRANSCRIBE: `${ENV.API_BASE_URL}/transcribe/google`,
    CROPS: `${ENV.API_BASE_URL}/crop/crops`,
    PREDICT: `${ENV.API_BASE_URL}/disease/predict`,
    CLASSES: `${ENV.API_BASE_URL}/disease/classes`,
} as const;
