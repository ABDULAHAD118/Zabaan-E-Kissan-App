// react-native-maps has no web build; on web the map picker is simply unavailable.
export default function LocationPicker(_props: {
    visible: boolean;
    onClose: () => void;
    onLocationSelect: (lat: number, lng: number, address?: string) => void;
    initialLocation?: { latitude: number; longitude: number };
}) {
    return null;
}
