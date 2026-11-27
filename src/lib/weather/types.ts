export type WeatherCondition =
  | "clear"
  | "partly-cloudy"
  | "clouds"
  | "fog"
  | "rain"
  | "snow"
  | "thunderstorm"
  | "unknown";

export type WeatherDay = {
  date: string;
  condition: WeatherCondition;
  min: number | null;
  max: number | null;
};

export type WeatherResponse = {
  location: {
    latitude: number;
    longitude: number;
    timeZone: string;
  };
  current: {
    temperature: number;
    condition: WeatherCondition;
  };
  today: {
    min: number;
    max: number;
  };
  days: WeatherDay[];
};
