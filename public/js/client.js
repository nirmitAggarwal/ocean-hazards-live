// client-side: connects to socket.io and manages leaflet markers
const socket = io();
const map = L.map("map").setView([20, 0], 2);

// tile layer (OpenStreetMap)
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: "© OpenStreetMap contributors",
}).addTo(map);

const markers = {}; // id -> marker

function makePopupHtml(r) {
  const imgs = (r.images || [])
    .slice(0, 3)
    .map(
      (src) =>
        `<img src="${src}" style="width:80px;height:60px;object-fit:cover;margin-right:6px;border-radius:4px"/>`
    )
    .join("");
  const tags = (r.hashtags || [])
    .map((h) => `<span class="tag">${h}</span>`)
    .join(" ");
  return `
    <div style="max-width:260px">
      <strong>@${r.username}</strong>
      <p style="font-size:13px">${escapeHtml(r.text || "")}</p>
      <div style="display:flex">${imgs}</div>
      <div style="margin-top:6px">${tags}</div>
      <div style="font-size:11px;color:#666;margin-top:6px">Reported: ${new Date(
        r.createdAt
      ).toLocaleString()}</div>
    </div>
  `;
}

function escapeHtml(unsafe) {
  return ("" + unsafe).replace(/[&<"'>]/g, function (m) {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[m];
  });
}

function addMarker(report) {
  try {
    const id = report._id;
    if (markers[id]) return;

    const lat = report.location.lat;
    const lon = report.location.long;

    const icon = L.divIcon({
      className: "custom-marker",
      html: `<div class="pulse"></div>`,
      iconSize: [18, 18],
      iconAnchor: [9, 9],
    });

    const m = L.marker([lat, lon], { icon }).addTo(map);
    m.bindPopup(makePopupHtml(report), { maxWidth: 320 });

    markers[id] = { marker: m, expiresAt: new Date(report.expiresAt) };

    const ms = new Date(report.expiresAt).getTime() - Date.now();
    if (ms > 0) {
      setTimeout(() => removeMarkerById(id), ms + 1000);
    }
  } catch (e) {
    console.error("addMarker error", e);
  }
}

function removeMarkerById(id) {
  const entry = markers[id];
  if (!entry) return;
  try {
    map.removeLayer(entry.marker);
  } catch (e) {}
  delete markers[id];
}

if (window.INIT_REPORTS && window.INIT_REPORTS.length) {
  window.INIT_REPORTS.forEach((r) => addMarker(r));
  const coords = window.INIT_REPORTS.map((r) => [
    r.location.lat,
    r.location.long,
  ]);
  if (coords.length) {
    try {
      map.fitBounds(coords, { maxZoom: 12 });
    } catch (e) {}
  }
}

socket.on("new-report", (report) => {
  addMarker(report);
});

socket.on("remove-report", ({ _id }) => {
  removeMarkerById(_id);
});
