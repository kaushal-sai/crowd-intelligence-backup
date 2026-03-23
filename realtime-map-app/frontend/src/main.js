import L from "leaflet";
import io from "socket.io-client";
import "leaflet.heat";

const socket = io("http://192.168.29.61:3000");

const map = L.map("map").setView([17.385, 78.4867], 13);

L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png", {
  attribution: "&copy; OpenStreetMap & CARTO"
}).addTo(map);

let heatLayer = L.heatLayer([], { radius: 25 }).addTo(map);

const savedName = localStorage.getItem("username");
if (!savedName) {
  document.getElementById("username-modal").classList.remove("hidden");
  setTimeout(() => document.getElementById("username-input").focus(), 100);
}

document.getElementById("btn-save-username").addEventListener("click", () => {
  const name = document.getElementById("username-input").value.trim();
  if (name) {
    localStorage.setItem("username", name);
    document.getElementById("username-modal").classList.add("hidden");
  }
});
const categoryColors = {
  crowd: "#ef4444",
  accident: "#f97316",
  traffic: "#eab308",
  police: "#3b82f6",
  other: "#9ca3af"
};

function addMarker(report) {
  const type = report.type || "other";
  const color = categoryColors[type] || categoryColors.other;
  const currentUsername = localStorage.getItem("username");
  const isMine = report.user === currentUsername && currentUsername != null;
  const reportedBy = report.user ? (isMine ? `${report.user} (You)` : report.user) : "Anonymous";

  const marker = L.circleMarker([report.lat, report.lng], {
    radius: 9,
    fillColor: color,
    color: isMine ? "#22d3ee" : "#ffffff",
    weight: isMine ? 3 : 2,
    opacity: 1,
    fillOpacity: 0.8,
    className: "marker-fade-in"
  }).addTo(map);

  marker.bindPopup(`
    <div class="flex flex-col gap-2 min-w-[200px]">
      <div class="flex justify-between items-start gap-3">
        <b class="text-base text-white block leading-tight">${report.title}</b>
        <span class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border border-white/20 whitespace-nowrap" style="color: ${color}; background-color: ${color}20;">
          ${type}
        </span>
      </div>
      <span class="text-xs text-gray-400 -mt-1 block">Reported by: ${reportedBy}</span>
      <span class="text-sm text-gray-400 block mb-1">Upvotes: <strong class="text-cyan-400 font-medium">${report.upvotes}</strong></span>
      <div class="flex gap-2.5 mt-1">
        <button onclick="vote('${report.id}')" class="flex-1 bg-gradient-to-r from-cyan-400 to-purple-500 text-white font-medium py-1.5 px-3 rounded-lg hover:scale-105 active:scale-95 transition-all duration-200 shadow-md">Upvote</button>
        <button class="bg-red-500/20 text-red-500 border border-red-500/30 font-medium py-1.5 px-3 rounded-lg hover:bg-red-500/30 active:scale-95 transition-all duration-200" title="Admin only">Delete</button>
      </div>
    </div>
  `);
}

function updateHeat(reports) {
  const points = reports.map(r => [r.lat, r.lng, r.upvotes + 1]);
  heatLayer.setLatLngs(points);
}

window.vote = async function (id) {
  await fetch(`http://192.168.29.61:3000/vote/${id}`, {
    method: "POST"
  });
};

socket.on("vote-update", () => {
  location.reload();
});

fetch("http://192.168.29.61:3000/reports")
  .then(res => res.json())
  .then(data => {
    data.forEach(addMarker);
    updateHeat(data);
    const countEl = document.getElementById("report-count");
    if (countEl) countEl.innerText = data.length;
  });

socket.on("new-report", () => {
  location.reload();
});

let currentLatLng = null;

map.on("click", (e) => {
  currentLatLng = e.latlng;
  const modal = document.getElementById("report-modal");
  modal.classList.remove("hidden");
  document.getElementById("report-title").value = "";
  setTimeout(() => document.getElementById("report-title").focus(), 100);
});

document.getElementById("btn-cancel").addEventListener("click", () => {
  document.getElementById("report-modal").classList.add("hidden");
});

document.getElementById("btn-submit").addEventListener("click", async () => {
  const title = document.getElementById("report-title").value.trim();
  const type = document.getElementById("report-category").value;

  if (!title) return;

  document.getElementById("report-modal").classList.add("hidden");

  await fetch("http://192.168.29.61:3000/report", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      title,
      type,
      lat: currentLatLng.lat,
      lng: currentLatLng.lng,
      user: localStorage.getItem("username") || "Anonymous"
    })
  });
});