import { ConnectionScanner } from "./ConnectionScanner";
import { Timetable } from "./timetable";
import L from 'leaflet';
import * as d3 from 'd3';


console.time("Downloading timetable");
const resp = await fetch("https://storage.googleapis.com/csa-timetable/connections-2025-10-24.pbf");
const bytes = await resp.bytes();
console.timeEnd("Downloading timetable");

console.time("Decoding timetable");
const timetable = Timetable.decode(bytes);
console.timeEnd("Decoding timetable");



console.time("Constructing scanner");
const scanner = new ConnectionScanner(timetable);
console.timeEnd("Constructing scanner");



const map = L.map('map', {
    center: L.latLng(54.00366, -2.547855),
    zoom: 6,
});

L.tileLayer('http://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}.png', {
    attribution: '&copy; <a href="http://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, &copy; <a href="http://cartodb.com/attributions">CartoDB</a>'
}).addTo(map);

const lastStation = localStorage.getItem("lastStation");
if (lastStation !== null && lastStation.length > 0) {
    document.querySelector<HTMLInputElement>("#station")!.value = lastStation;
}

// Populate station input with all stations
const dataList = document.getElementById('stations')! as HTMLDataListElement;
timetable.stops.forEach((s) => {
    const option = document.createElement('option');
    option.value = s.stopName;
    dataList.appendChild(option);
})



let scale = d3.scaleDiverging([10 * 3600, 5 * 3600, 0], d3.interpolateRdBu);
const geoJsonLayer = L.geoJSON(null, {
    pointToLayer: (feature, coords) => {
        const seconds = feature.properties.cost;
        const color = scale(seconds);

        return L.circleMarker(coords, { radius: 4, fillOpacity: 1, fillColor: color, stroke: false });
    },
    onEachFeature: (feature, layer) => {
        const cost = feature.properties.cost;
        const hours = Math.floor(cost / 3600);
        const minutes = Math.floor((cost % 3600) / 60);

        const message = `Stop: <strong>${feature.properties.stopName}</strong><br>Time: <strong>${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}</strong>`;

        layer.bindTooltip(message);
    }
}).addTo(map);

const submitButton = document.getElementById("submit")! as HTMLButtonElement;
submitButton.onclick = updateMap;

async function updateMap() {
    const stationName = document.querySelector<HTMLInputElement>('#station')!.value;
    if (stationName.length == 0) return;
    localStorage.setItem("lastStation", stationName);

    const station = timetable.stops.find((s) => s.stopName == stationName);
    if (station === undefined) {
        return;
    }
    const depart = document.querySelector<HTMLInputElement>('#departure-time')!.valueAsNumber / 1000;

    const arrivalTimes = scanner.query([station.lon, station.lat], depart);
    const maxArrival = d3.max(arrivalTimes.features.map((f) => f.properties.cost))!;
    const medianArrival = d3.median(arrivalTimes.features.map((f) => f.properties.cost))!;

    scale = d3.scaleDiverging([maxArrival, medianArrival, 0], d3.interpolateRdBu);

    geoJsonLayer.clearLayers();
    geoJsonLayer.addData(arrivalTimes);
}

updateMap();


