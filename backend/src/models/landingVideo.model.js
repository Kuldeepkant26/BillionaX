import mongoose from "mongoose";
import { LANDING_VIDEO_AUDIENCE_VALUES } from "../config/constants.js";

/**
 * A video on the public landing page, in one of its two sections.
 *
 * Its own collection, not a Content row. Content is hotel-scoped
 * (`hotelId` is required) and guest-facing, with likes and comments. These
 * belong to the platform and are shown to visitors who are not signed in.
 *
 * Each row owns up to two Cloudinary assets, the video and an optional cover
 * image. Rows are only ever removed through landingVideo.service, which also
 * deletes those files. Never add a TTL index here: it would delete rows
 * without running that cleanup, and the files would stay in storage, still
 * billed, with nothing pointing at them.
 */
const landingVideoSchema = new mongoose.Schema(
  {
    // Which section shows it. Set when the row is created and never changed.
    audience: { type: String, enum: LANDING_VIDEO_AUDIENCE_VALUES, required: true },

    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 400, default: "" },

    // Both checked against our own Cloudinary landing folder before they are
    // saved (see landingVideo.service), so they can never point at another
    // host, or at an asset that belongs to a hotel.
    videoUrl: { type: String, required: true, trim: true },
    posterUrl: { type: String, trim: true },

    // The "1:20" badge. Free text and display only, as on Content.
    duration: { type: String, trim: true, maxlength: 12 },

    // Position within its section, ascending. The first live video is the one
    // the player opens on.
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },

    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

// The landing page reads one section's live rows in order.
landingVideoSchema.index({ audience: 1, isActive: 1, sortOrder: 1 });

export const LandingVideo = mongoose.model("LandingVideo", landingVideoSchema);
