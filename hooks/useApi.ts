import {useInfiniteQuery, useQuery, useQueryClient} from '@tanstack/react-query';
import axios from 'axios';
import {API_ENDPOINTS, ENV} from '@/env';
import {socketAuthQuery} from '@/utils/session';

// Types
export type CropPrice = {
    _id: string;
    city: string;
    date: string;
    crop: string;
    min_price: string;
    max_price: string;
    fqp: string;
    quantity: string;
    scraped_at: string;
};

export type City = {
    _id: string;
    name: string;
};

export type Crop = {
    _id: string;
    name: string;
};

// Chat API Types
export type ChatMessage = {
    query: string;
    language?: 'english' | 'urdu';
};

export type ChatResponse = {
    response: string;
    field_analysis: any | null;
};

export type ChatHistoryMessage = {
    type: 'HumanMessage' | 'AIMessage';
    content: string;
};

export type ChatHistory = {
    thread_id: string;
    message_count: number;
    messages: ChatHistoryMessage[];
};

export type TranscribeAudioPayload = {
    uri: string;
    language: 'en-US' | 'ur-PK';
};

export type TranscribeAudioResponse = {
    transcript?: string;
    text?: string;
};

// Disease Detection Types
export type DiseaseDetectionResponse = {
    predicted_class: string;
    confidence_percent: number;
    is_healthy: boolean;
    status: string;
    severity_range: string;
    description: string;
    description_ur: string;
    recommended_action: string;
    recommended_action_ur: string;
    confidence_level: string;
    top_3_predictions: {
        class_name: string;
        confidence: number;
    }[];
};

export type DiseaseScanResult = DiseaseDetectionResponse & {
    id: string;
    timestamp: string;
    imageUri: string;
};

export type DiseaseClassesResponse = {
    total: number;
    classes: string[];
};

// API Functions
export const fetchCities = async (): Promise<City[]> => {
    const response = await axios.get(API_ENDPOINTS.CITIES);
    const data = response.data;
    if (data && data.status === 'success' && data.data && Array.isArray(data.data)) {
        return data.data.map((cityName: string, index: number) => ({
            _id: `city_${index}`,
            name: cityName
        }));
    } else {
        throw new Error('Invalid cities data format');
    }
};

export const fetchCrops = async (): Promise<Crop[]> => {
    const response = await axios.get(API_ENDPOINTS.CROPS);
    const data = response.data;
    if (data && data.status === 'success' && data.data && Array.isArray(data.data)) {
        return data.data.map((cropName: string, index: number) => ({
            _id: `crop_${index}`,
            name: cropName
        }));
    } else {
        throw new Error('Invalid crops data format');
    }
};


export type PricesResponse = {
    data: CropPrice[];
    pagination: {
        page: number;
        limit: number;
        total_pages: number;
        total_records: number;
        returned_records: number;
        has_next: boolean;
        has_prev: boolean;
    };
};

export const fetchPrices = async (filters?: {
    city?: string;
    crop?: string;
    date?: string;
    page?: number;
    limit?: number;
}): Promise<PricesResponse> => {
    let url = API_ENDPOINTS.PRICES;
    const queryParams = new URLSearchParams();

    if (filters?.city && filters.city.trim() !== '') {
        queryParams.append('city', filters.city);
    }

    if (filters?.crop && filters.crop.trim() !== '') {
        queryParams.append('crop', filters.crop);
    }

    if (filters?.date && filters.date.trim() !== '') {
        queryParams.append('date', filters.date);
    }

    // Add pagination parameters
    if (filters?.page) {
        queryParams.append('page', filters.page.toString());
    }

    if (filters?.limit) {
        queryParams.append('limit', filters.limit.toString());
    }

    if (queryParams.toString()) {
        url += `?${queryParams.toString()}`;
    }
    try {
        const response = await axios.get(url);
        const data = response.data;

        if (data && data.data && Array.isArray(data.data) && data.pagination) {
            return {
                data: data.data,
                pagination: data.pagination
            };
        } else {
            throw new Error('Invalid prices data format');
        }
    } catch (error) {
        // @ts-ignore
        console.error('Error fetching prices:', error.message || error);
        throw error;
    }
};

export const sendChatMessage = async (
    message: string,
    threadId: string = 'default-thread',
    language: 'english' | 'urdu' = 'english'
): Promise<ChatResponse> => {
    const response = await axios.post(`${API_ENDPOINTS.CHAT}/${threadId}`, {
        query: message,
        language,
    }, {
        headers: {
            'accept': 'application/json',
            'Content-Type': 'application/json',
        }
    });

    return response.data;
};

export const transcribeAudio = async ({uri, language}: TranscribeAudioPayload): Promise<string> => {
    const formData = new FormData();
    formData.append('audio', {
        uri,
        type: 'audio/mp4',
        name: 'recording.m4a',
    } as any);
    formData.append('language', language);

    const response = await axios.post<TranscribeAudioResponse>(API_ENDPOINTS.TRANSCRIBE, formData, {
        headers: {
            Accept: 'application/json',
            'Content-Type': 'multipart/form-data',
        },
    });

    const transcribedText = response.data?.transcript || response.data?.text;
    if (!transcribedText?.trim()) {
        throw new Error('Empty transcription');
    }

    return transcribedText.trim();
};

// Streaming chat message function
export const sendChatMessageSocket = (
    message: string,
    threadId: string = "default-thread",
    language: 'english' | 'urdu' = 'english',
    onChunk: (chunk: string, fullText: string) => void,
    onComplete?: (fullText: string) => void,
    onError?: (error: Error) => void
) => {
    try {
        const ws = new WebSocket(`${ENV.SOCKET_URL}/chat/${threadId}?${socketAuthQuery()}`);

        let fullText = "";
        ws.onopen = () => {
            console.log("✅ WebSocket connected");
            ws.send(JSON.stringify({query: message, language}));
        };

        ws.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                if (data.error_code) {
                    const err = new Error(data.error || data.error_code) as Error & { code?: string };
                    err.code = data.error_code;
                    onError?.(err);
                    ws.close();
                    return;
                }
                if (data.response) {
                    fullText += data.response;
                    onChunk(data.response, fullText);
                }
                if (data.done) {
                    onComplete?.(fullText.trim());
                    ws.close();
                }

            } catch (err) {
                console.error("❌ JSON parse error:", err);
            }
        };

        ws.onerror = (error: any) => {
            console.error("⚠️ WebSocket error:", error.message || error);
            onError?.(new Error(error.message || "WebSocket error"));
            ws.close();
        };

        ws.onclose = () => {
            console.log("🔒 WebSocket closed");
        };
    } catch (error) {
        console.error("Streaming setup error:", error);
        onError?.(error as Error);
    }
};

export const useCities = () => {
    return useQuery({
        queryKey: ['cities'],
        queryFn: fetchCities,
        staleTime: 1000 * 60 * 30,

    });
};

export const useCrops = () => {
    return useQuery({
        queryKey: ['crops'],
        queryFn: fetchCrops,
        staleTime: 1000 * 60 * 30,
    });
};

// Countries / states / cities for sign-up and profile dropdowns (static data, cache for the session)
export const useGeoCountries = () => useQuery({
    queryKey: ['geo', 'countries'],
    queryFn: async () => (await axios.get<{ countries: GeoCountry[] }>(`${ENV.API_BASE_URL}/geo/countries`)).data.countries,
    staleTime: Infinity,
});

export const useGeoStates = (country: string) => useQuery({
    queryKey: ['geo', 'states', country],
    queryFn: async () => (await axios.get<{ states: GeoState[] }>(`${ENV.API_BASE_URL}/geo/countries/${country}/states`)).data.states,
    enabled: Boolean(country),
    staleTime: Infinity,
});

export const useGeoCities = (country: string, state: string) => useQuery({
    queryKey: ['geo', 'cities', country, state],
    queryFn: async () => (await axios.get<{ cities: string[] }>(
        `${ENV.API_BASE_URL}/geo/countries/${country}/states/${encodeURIComponent(state)}/cities`)).data.cities,
    enabled: Boolean(country && state),
    staleTime: Infinity,
});

export const usePrices = (filters?: {
    city?: string;
    crop?: string;
    date?: string;
    page?: number;
    limit?: number;
}) => {
    const queryClient = useQueryClient();

    // Check if we have active filters
    const hasFilters = filters?.city || filters?.crop || filters?.date;
    const page = filters?.page ?? 1;
    const limit = filters?.limit ?? 20;

    return useQuery({
        queryKey: ['prices', filters || {}],
        queryFn: () => fetchPrices(filters),
        initialData: !hasFilters ? () => {
            const cachedData = queryClient.getQueryData(['prices', {page, limit}]);
            return cachedData as PricesResponse | undefined;
        } : undefined,
        staleTime: 1000 * 60 * 30, // 30 minutes
        gcTime: 1000 * 60 * 60, // 1 hour
        enabled: true,
    });
};

export const useInfinitePrices = (filters?: {
    city?: string;
    crop?: string;
    date?: string;
    limit?: number;
}) => {
    const limit = filters?.limit ?? 20;

    return useInfiniteQuery({
        queryKey: ['prices-infinite', filters || {}],
        queryFn: ({ pageParam }) => fetchPrices({
            ...filters,
            page: Number(pageParam) || 1,
            limit,
        }),
        initialPageParam: 1,
        getNextPageParam: (lastPage) => {
            if (!lastPage.pagination.has_next) {
                return undefined;
            }
            return lastPage.pagination.page + 1;
        },
        staleTime: 1000 * 60 * 30,
        gcTime: 1000 * 60 * 60,
    });
};

// Disease Detection API Functions
export const detectDisease = async ({imageUri, clientId}: { imageUri: string; clientId: string }): Promise<DiseaseDetectionResponse> => {
    const formData = new FormData();

    // Extract filename from URI
    const filename = imageUri.split('/').pop() || 'image.jpg';

    // Create file object for React Native
    const file = {
        uri: imageUri,
        type: 'image/jpeg',
        name: filename,
    } as any;

    formData.append('file', file);
    formData.append('client_id', clientId);

    const response = await axios.post(API_ENDPOINTS.PREDICT, formData, {
        headers: {
            'Content-Type': 'multipart/form-data',
        },
    });

    return response.data;
};

export const fetchDiseaseClasses = async (): Promise<DiseaseClassesResponse> => {
    const response = await axios.get(API_ENDPOINTS.CLASSES);
    return response.data;
};

export const useDiseaseClasses = () => {
    return useQuery({
        queryKey: ['diseaseClasses'],
        queryFn: fetchDiseaseClasses,
        staleTime: 1000 * 60 * 60 * 24, // 24 hours
    });
};



// ── Accounts ─────────────────────────────────────────────────────────────────
export type User = {
    id: string; name: string; email: string; email_verified: boolean; phone: string;
    country_code: string; country: string; state_code: string; state: string; city: string; created_at?: string;
};
export type SignupBody = {
    name: string; email: string; phone: string; phone_country: string; password: string;
    country: string; state: string; city: string;
};
export type LocationBody = { country: string; state: string; city: string };
export type GeoCountry = { code: string; name: string; flag: string; dial: string };
export type GeoState = { code: string; name: string };
export type AuthResponse = { token: string; user: User };
export type Usage = { guest: boolean; usage: null | Record<'scan' | 'chat', { used: number; limit: number }> };
export type ChatThread = { thread_id: string; title: string; last_message: string; updated_at: string };
export type ThreadMessage = { sender: 'user' | 'ai'; message: string; timestamp: string };

export const signupApi = async (body: SignupBody) =>
    (await axios.post<{ verification_sent: boolean; email: string }>(`${ENV.API_BASE_URL}/auth/signup`, body)).data;

export const loginApi = async (body: { identifier: string; phone_country: string; password: string }) =>
    (await axios.post<AuthResponse>(`${ENV.API_BASE_URL}/auth/login`, body)).data;

export const resendVerificationApi = async (email: string) =>
    (await axios.post(`${ENV.API_BASE_URL}/auth/resend-verification`, {email})).data;

export const fetchMe = async () => (await axios.get<User>(`${ENV.API_BASE_URL}/auth/me`)).data;

export const updateMeApi = async (body: Partial<LocationBody> & { name?: string }) =>
    (await axios.patch<User>(`${ENV.API_BASE_URL}/auth/me`, body)).data;

export const fetchUsage = async () => (await axios.get<Usage>(`${ENV.API_BASE_URL}/auth/usage`)).data;

export const fetchScanHistory = async () =>
    (await axios.get<{ scans: DiseaseScanResult[] }>(`${ENV.API_BASE_URL}/history/scans`)).data.scans;

export const clearScanHistory = async () => {
    await axios.delete(`${ENV.API_BASE_URL}/history/scans`);
};

export const fetchChatThreads = async () =>
    (await axios.get<{ threads: ChatThread[] }>(`${ENV.API_BASE_URL}/history/chats`)).data.threads;

export const fetchThreadMessages = async (threadId: string) =>
    (await axios.get<{ messages: ThreadMessage[] }>(`${ENV.API_BASE_URL}/history/chats/${threadId}`)).data.messages;

export const deleteChatThread = async (threadId: string) => {
    await axios.delete(`${ENV.API_BASE_URL}/history/chats/${threadId}`);
};
