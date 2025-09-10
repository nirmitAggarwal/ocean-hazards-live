const mongoose = require("mongoose");

const ReportSchema = new mongoose.Schema(
  {
    username: { type: String, default: "anonymous" },
    images: { type: [String], default: [] },
    hashtags: { type: [String], default: [] },
    location: {
      lat: { type: Number, required: true },
      long: { type: Number, required: true },
    },
    text: { type: String, default: "" },
    createdAt: { type: Date, default: Date.now },
    expiresAt: { type: Date, required: true },
  },
  { collection: "reports" }
);

// TTL index: Mongo will remove documents shortly after expiresAt
ReportSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("Report", ReportSchema);
