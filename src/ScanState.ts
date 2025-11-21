import type { TripId, StopId, Seconds } from "./types";


export class ScanState {
    boardedTrips: Set<TripId> = new Set();
    arrivalTimes: Map<StopId, Seconds> = new Map();

    board(tripId: TripId) {
        this.boardedTrips.add(tripId);
    }

    updateArrival(stopId: StopId, newArrival: Seconds) {
        this.arrivalTimes.set(stopId, newArrival);
    }

    shouldUpdateArrival(stopId: StopId, newArrival: Seconds) {
        const currentArrival = this.arrivalTimes.get(stopId) ?? Infinity;
        return newArrival < currentArrival;
    }

    alreadyBoarded(tripId: TripId) {
        return this.boardedTrips.has(tripId);
    }

    canBoard(stopId: StopId, departureTime: Seconds) {
        const arrival = this.arrivalTimes.get(stopId) ?? Infinity;
        return arrival <= departureTime;
    }
}
