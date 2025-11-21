
export type Seconds = number;
export type StopId = number;
export type TripId = number;

export interface Connection {
    tripId: TripId;
    fromStopId: StopId;
    toStopId: StopId;
    departureTime: Seconds;
    arrivalTime: Seconds;
}

export interface Stop {
    stopId: StopId;
    stopName: string;
    lat: number;
    lon: number;
}

export interface Transfer {
    fromStopId: StopId;
    toStopId: StopId;
    transferTime: Seconds;
}

export interface Timetable {
    connections: Connection[];
    stops: Stop[];
    transfers: Transfer[];
}



