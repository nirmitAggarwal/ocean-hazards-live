// Initialize the map centered on a default location (world view)
const map = L.map("map").setView([20, 0], 2);

// Add the OpenStreetMap tiles
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
  maxZoom: 19,
  attribution: "© OpenStreetMap contributors",
}).addTo(map);

// Store active markers in a Map object for easy reference/removal
const activeMarkers = new Map();

// Function to create a new marker
function createMarker(report) {
  const marker = L.marker([report.location.lat, report.location.long])
    .bindPopup(`
            <div class="popup-content">
                <h3>${report.username}'s Report</h3>
                <p>${report.text}</p>
                ${
                  report.hashtags.length
                    ? `<p>Tags: ${report.hashtags.join(", ")}</p>`
                    : ""
                }
                ${
                  report.images.length
                    ? `<div class="popup-images">
                        ${report.images
                          .map(
                            (img) => `<img src="${img}" alt="Report image" />`
                          )
                          .join("")}
                    </div>`
                    : ""
                }
                <small>Expires: ${new Date(
                  report.expiresAt
                ).toLocaleString()}</small>
            </div>
        `);

  marker.addTo(map);
  activeMarkers.set(report._id, marker);
  return marker;
}

// Function to remove a marker
function removeMarker(reportId) {
  const marker = activeMarkers.get(reportId);
  if (marker) {
    marker.remove();
    activeMarkers.delete(reportId);
  }
}

// Initialize with existing reports
if (window.INIT_REPORTS) {
  window.INIT_REPORTS.forEach((report) => {
    createMarker(report);
  });
}

// Socket.io event handling for real-time updates
const socket = io();

socket.on("new-report", (report) => {
  createMarker(report);
});

socket.on("remove-report", ({ _id }) => {
  removeMarker(_id);
});
