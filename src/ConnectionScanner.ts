import * as turf from "@turf/turf";
import type { FeatureCollection, Point, Position } from "geojson";
import { binarySearchByKey } from "./utils";
import { ScanState } from "./ScanState";
import type { Connection, Seconds, Stop, StopId, Timetable, Transfer } from "./types";

export class ConnectionScanner {
    stops: Map<StopId, Stop>;
    stopIndex: FeatureCollection<Point, { id: StopId; }>;
    transfers: Map<StopId, Transfer[]>;
    connections: Connection[];

    constructor(timetable: Timetable) {
        this.stops = new Map();
        for (const stop of timetable.stops) {
            this.stops.set(stop.stopId, stop);
        }

        // Useful for looking up the nearest stops
        this.stopIndex = turf.featureCollection(timetable.stops.map((s) => turf.point([s.lon, s.lat], { id: s.stopId })));

        this.transfers = timetable.transfers.reduce((acc, next) => {
            const current = acc.get(next.fromStopId);
            if (current) current.push(next);
            else acc.set(next.fromStopId, [next]);

            return acc;
        }, new Map());

        // Ensures that connections are sorted by departure time
        this.connections = timetable.connections.toSorted((a, b) => a.departureTime - b.departureTime);
    }

    stopsWithinRadius(point: Position, radius: number): { stopId: StopId; distance: number; }[] {
        const buffer = turf.buffer(turf.point(point), radius, { units: 'meters' })!;
        const withinRadius = turf.pointsWithinPolygon(this.stopIndex, buffer) as FeatureCollection<Point, { id: StopId; }>;
        return withinRadius.features.map((s) => {
            return {
                stopId: s.properties.id,
                distance: turf.distance(s.geometry.coordinates, point)
            };
        });
    }

    connectionsAfter(time: number): Connection[] {
        const idx = binarySearchByKey(this.connections, (c) => c.departureTime, time);
        return this.connections.slice(idx);
    }

    transfersForStop(stopId: StopId): Transfer[] {
        return this.transfers.get(stopId) ?? [];
    }

    query(point: Position, departureTime: Seconds): FeatureCollection<Point, { cost: Seconds; stopName: string; }> {
        const state = new ScanState();

        for (const { stopId: id, distance } of this.stopsWithinRadius(point, 500)) {
            const walkingTime = Math.floor(distance / 1.4);
            state.updateArrival(id, departureTime + walkingTime);

            for (const transfer of this.transfersForStop(id)) {
                const toStop = transfer.toStopId;
                const arrival = departureTime + walkingTime + transfer.transferTime;
                if (!state.shouldUpdateArrival(toStop, arrival)) continue;
                state.updateArrival(toStop, arrival);
            }
        }

        for (const c of this.connectionsAfter(departureTime)) {
            const alreadyBoarded = state.alreadyBoarded(c.tripId);
            const canBoard = state.canBoard(c.fromStopId, c.departureTime);

            if (!alreadyBoarded && !canBoard) continue;

            if (!state.shouldUpdateArrival(c.toStopId, c.arrivalTime)) continue;
            state.updateArrival(c.toStopId, c.arrivalTime);

            for (const transfer of this.transfersForStop(c.toStopId)) {
                const toStop = transfer.toStopId;
                const arrival = c.arrivalTime + transfer.transferTime;
                if (state.shouldUpdateArrival(toStop, arrival)) state.updateArrival(toStop, arrival);
            }
        }


        const arrivalTimes = [];
        for (const [stopId, time] of state.arrivalTimes) {
            const stop = this.stops.get(stopId)!;
            arrivalTimes.push(turf.point([stop.lon, stop.lat], {
                cost: time - departureTime,
                stopName: stop.stopName
            }));
        }

        return turf.featureCollection(arrivalTimes);
    }
}
