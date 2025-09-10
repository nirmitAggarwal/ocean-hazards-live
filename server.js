require("dotenv").config();
const express = require("express");
const http = require("http");
const path = require("path");
const cors = require("cors");
const { Server } = require("socket.io");
const mongoose = require("mongoose");
const Report = require("./models/Report");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

// config
const PORT = process.env.PORT || 3000;
const MONGO_URI = process.env.MONGO_URI;
if (!MONGO_URI) {
  console.error("MONGO_URI missing in .env");
  process.exit(1);
}

// middlewares
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));
app.use("/public", express.static(path.join(__dirname, "public")));

// connect mongoose
mongoose
  .connect(MONGO_URI)
  .then(async () => {
    console.log("MongoDB connected");

    // schedule removal emits for currently active reports (handles server restarts)
    const activeReports = await Report.find({
      expiresAt: { $gt: new Date() },
    }).lean();
    activeReports.forEach((r) => {
      const ms = new Date(r.expiresAt).getTime() - Date.now();
      if (ms > 0) {
        setTimeout(() => {
          io.emit("remove-report", { _id: r._id });
        }, ms);
      } else {
        // expired — emit immediate remove (safe)
        io.emit("remove-report", { _id: r._id });
      }
    });
  })
  .catch((err) => {
    console.error("MongoDB connection error:", err);
    process.exit(1);
  });

// root - shows map and live markers
app.get("/", async (req, res) => {
  const activeReports = await Report.find({
    expiresAt: { $gt: new Date() },
  }).lean();
  res.render("index", { reports: activeReports });
});

// POST API: accept JSON report, save, emit
app.post("/api/report", async (req, res) => {
  try {
    console.log("📝 New report received:", JSON.stringify(req.body, null, 2));
    const body = req.body;
    if (
      !body.location ||
      typeof body.location.lat !== "number" ||
      typeof body.location.long !== "number"
    ) {
      console.log("❌ Invalid location data:", body.location);
      return res.status(400).json({ error: "Invalid location" });
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + 30 * 60 * 1000); // 30 minutes

    const report = new Report({
      username: body.username || "anonymous",
      images: Array.isArray(body.images) ? body.images : [],
      hashtags: Array.isArray(body.hashtags) ? body.hashtags : [],
      location: {
        lat: body.location.lat,
        long: body.location.long,
      },
      text: body.text || "",
      createdAt: now,
      expiresAt,
    });

    await report.save();
    console.log("✅ Report saved successfully:", report._id.toString());

    const payload = {
      _id: report._id,
      username: report.username,
      images: report.images,
      hashtags: report.hashtags,
      location: report.location,
      text: report.text,
      createdAt: report.createdAt,
      expiresAt: report.expiresAt,
    };

    io.emit("new-report", payload);

    // schedule server-side removal emit
    const msUntilExpire = expiresAt.getTime() - Date.now();
    console.log(
      "⏰ Report will expire in:",
      Math.round(msUntilExpire / 1000 / 60),
      "minutes"
    );
    setTimeout(() => {
      io.emit("remove-report", { _id: report._id });
    }, msUntilExpire);

    return res.status(201).json({ success: true, report: payload });
  } catch (err) {
    console.error("❌ Error saving report:", err);
    return res.status(500).json({ error: "Server error" });
  }
});

// list reports (for debugging)
app.get("/api/reports", async (req, res) => {
  const reports = await Report.find().sort({ createdAt: -1 }).limit(500).lean();
  res.json(reports);
});

// socket logs
io.on("connection", (socket) => {
  console.log("client connected", socket.id);
  socket.on("disconnect", () => {
    console.log("client disconnected", socket.id);
  });
});

server.listen(PORT, () =>
  console.log(`Server listening on http://localhost:${PORT}`)
);
