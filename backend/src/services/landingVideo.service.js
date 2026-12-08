import { ApiError } from "../utils/ApiError.js";
import { env } from "../config/env.js";
import {
  LANDING_VIDEO_AUDIENCES,
  MAX_LANDING_VIDEOS_PER_AUDIENCE,
} from "../config/constants.js";
import { LandingVideo } from "../models/landingVideo.model.js";
import {
  createUploadSignature,
  destroyAsset,
  isOwnCloudinaryUrl,
  publicIdFromUrl,
  resourceTypeFromUrl,
} from "./upload.service.js";

/**
 * The landing page's two video sections, managed from the admin panel.
 *
 * STORAGE. Every file these rows point at is deleted once nothing points at it
 * any more, in four cases:
 *   - replaced: an edit that saves a new video or cover deletes the old one
 *   - removed:  clearing the cover deletes it
 *   - deleted:  deleting a row deletes its video and its cover
 *   - unsaved:  an upload the admin then cancels, or replaces before saving,
 *               is deleted through discardUploads
 *
 * Deletes are best-effort and run after the database write, as everywhere
 * else here: a Cloudinary outage must not stop the admin saving, and an
 * orphaned file costs less than a save that fails.
 */

/** Cloudinary sub-folder for every landing asset, under env.cloudinary.folder. */
const FOLDER = "landing";

/** Fields a visitor may see. Nothing about who uploaded what, or when. */
const PUBLIC_FIELDS = "title description videoUrl posterUrl duration";

/** Every landing asset's public_id starts with this. */
const folderPrefix = () => `${env.cloudinary.folder}/${FOLDER}/`;

/**
 * True only for a file uploaded to the landing folder of our own account.
 *
 * Being on our account is not enough. These URLs come from the browser, and
 * every one of them is deleted later. If a hotel's video URL were saved here,
 * deleting this row would delete the hotel's video too. Checking the folder
 * makes that impossible, and it limits discardUploads to landing files.
 */
const isLandingAsset = (url, resourceType) => {
  if (!isOwnCloudinaryUrl(url)) return false;
  if (resourceTypeFromUrl(url) !== resourceType) return false;
  return Boolean(publicIdFromUrl(url)?.startsWith(folderPrefix()));
};

const assertLandingAsset = (url, resourceType, field) => {
  if (isLandingAsset(url, resourceType)) return;
  throw new ApiError(400, `That ${resourceType} could not be verified`, [
    { field, message: `Upload the ${resourceType} again` },
  ]);
};

/** Best-effort delete of the file behind a delivery URL. */
const removeAsset = (url) => {
  const publicId = publicIdFromUrl(url);
  // Scoped by resource type: destroying a video through the image endpoint
  // reports "not found" and leaves the file in place.
  if (publicId) destroyAsset(publicId, resourceTypeFromUrl(url)).catch(() => {});
};

/**
 * Deletes `previous` only if it is a different file from `next`. Compared by
 * public_id, not URL: two URLs for the same file can differ in version or
 * transformation, and deleting on that difference would destroy the live file.
 */
const replaceAsset = (previous, next) => {
  const previousId = publicIdFromUrl(previous);
  if (previousId && previousId !== publicIdFromUrl(next)) removeAsset(previous);
};

/* ---- uploads ----------------------------------------------------------- */

/**
 * One-shot signature for a landing video or cover image.
 *
 * A fresh public_id for every upload, never the row id. The old file is
 * deleted on purpose once the new one is saved, and reusing an id would let
 * the CDN keep serving the old video from cache after a replace.
 */
export const createUpload = (resourceType) =>
  createUploadSignature({
    folder: FOLDER,
    publicId: `landing_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
    resourceType,
  });

/**
 * Deletes files that were uploaded but never saved to a row.
 *
 * The form uploads a file as soon as it is picked, before Save. When the admin
 * cancels, or picks a second file to replace the first, the earlier upload
 * would otherwise stay in storage with nothing pointing at it. The panel sends
 * those URLs here.
 *
 * The browser decides what to send, so each URL is checked: it must be in the
 * landing folder, and no row may reference it. A request to discard a live
 * video is ignored.
 */
export const discardUploads = async (urls = []) => {
  const candidates = [...new Set(urls)].filter(
    (url) => isLandingAsset(url, "video") || isLandingAsset(url, "image")
  );
  if (!candidates.length) return { discarded: 0 };

  // At most two sections of six rows, so loading all of them is cheap.
  const rows = await LandingVideo.find({}, "videoUrl posterUrl").lean();
  const inUse = new Set(
    rows.flatMap((row) => [publicIdFromUrl(row.videoUrl), publicIdFromUrl(row.posterUrl)])
  );

  let discarded = 0;
  for (const url of candidates) {
    if (inUse.has(publicIdFromUrl(url))) continue;
    removeAsset(url);
    discarded += 1;
  }
  return { discarded };
};

/* ---- reads ------------------------------------------------------------- */

const ORDER = { sortOrder: 1, createdAt: 1 };

/** The landing page's live videos, grouped by section and in order. */
export const listPublic = async () => {
  const rows = await LandingVideo.find({ isActive: true }, `${PUBLIC_FIELDS} audience`)
    .sort(ORDER)
    .lean();

  const pick = (audience) =>
    rows
      .filter((row) => row.audience === audience)
      .map(({ audience: _audience, ...row }) => row);

  return {
    members: pick(LANDING_VIDEO_AUDIENCES.MEMBERS),
    hotels: pick(LANDING_VIDEO_AUDIENCES.HOTELS),
  };
};

/** Every row for the admin screen, hidden ones included. */
export const listAll = async () => {
  const items = await LandingVideo.find().sort(ORDER).lean();
  return { items, maxPerSection: MAX_LANDING_VIDEOS_PER_AUDIENCE };
};

/* ---- writes ------------------------------------------------------------ */

export const createVideo = async (payload, userId) => {
  const { audience } = payload;

  assertLandingAsset(payload.videoUrl, "video", "videoUrl");
  if (payload.posterUrl) assertLandingAsset(payload.posterUrl, "image", "posterUrl");

  const count = await LandingVideo.countDocuments({ audience });
  if (count >= MAX_LANDING_VIDEOS_PER_AUDIENCE) {
    throw new ApiError(
      409,
      `A section holds up to ${MAX_LANDING_VIDEOS_PER_AUDIENCE} videos. Delete one to add another.`
    );
  }

  // Added at the end of its section. A new video never replaces the one the
  // player opens on unless the admin moves it to the top.
  const last = await LandingVideo.findOne({ audience }, "sortOrder").sort({ sortOrder: -1 }).lean();

  return LandingVideo.create({
    audience,
    title: payload.title,
    description: payload.description || "",
    videoUrl: payload.videoUrl,
    posterUrl: payload.posterUrl || undefined,
    duration: payload.duration || undefined,
    isActive: payload.isActive ?? true,
    sortOrder: last ? last.sortOrder + 1 : 0,
    createdBy: userId,
    updatedBy: userId,
  });
};

/**
 * Edits a row. An empty string clears an optional field (posterUrl,
 * duration). The video itself cannot be cleared: a row with no video would
 * show an empty player on the website.
 */
export const updateVideo = async (id, patch, userId) => {
  const existing = await LandingVideo.findById(id);
  if (!existing) throw new ApiError(404, "Video not found");

  const set = { updatedBy: userId };
  const unset = {};

  if (patch.title !== undefined) set.title = patch.title;
  if (patch.description !== undefined) set.description = patch.description;
  if (patch.isActive !== undefined) set.isActive = patch.isActive;

  if (patch.videoUrl !== undefined) {
    if (!patch.videoUrl) {
      throw new ApiError(400, "Upload a video", [{ field: "videoUrl", message: "Upload a video" }]);
    }
    // Only a new value is checked, so re-saving a row leaves the URL alone.
    if (patch.videoUrl !== existing.videoUrl) {
      assertLandingAsset(patch.videoUrl, "video", "videoUrl");
    }
    set.videoUrl = patch.videoUrl;
  }

  for (const field of ["posterUrl", "duration"]) {
    if (patch[field] === undefined) continue;
    // $unset, not undefined: Mongoose drops undefined keys from an update, so
    // the old value would stay.
    if (patch[field] === "") unset[field] = "";
    else set[field] = patch[field];
  }
  if (set.posterUrl && set.posterUrl !== existing.posterUrl) {
    assertLandingAsset(set.posterUrl, "image", "posterUrl");
  }

  // audience and sortOrder are not taken from the patch. The section is fixed
  // when the row is created, and order changes only through reorder().
  const update = Object.keys(unset).length ? { $set: set, $unset: unset } : set;
  const video = await LandingVideo.findByIdAndUpdate(id, update, {
    new: true,
    runValidators: true,
  });

  // Saved, so delete any file the row has stopped using.
  replaceAsset(existing.videoUrl, video.videoUrl);
  replaceAsset(existing.posterUrl, video.posterUrl);

  return video;
};

export const deleteVideo = async (id) => {
  const video = await LandingVideo.findByIdAndDelete(id);
  if (!video) throw new ApiError(404, "Video not found");

  // The row is gone, so nothing references its files any more.
  removeAsset(video.videoUrl);
  removeAsset(video.posterUrl);

  return video;
};

/**
 * Sets a section's order. `ids` must list every video in the section exactly
 * once. A partial list would leave two rows with the same position and an
 * order nobody chose.
 */
export const reorder = async (audience, ids) => {
  const rows = await LandingVideo.find({ audience }, "_id").lean();
  const current = new Set(rows.map((row) => String(row._id)));
  const given = new Set(ids.map(String));

  const sameSet =
    given.size === ids.length &&
    given.size === current.size &&
    [...given].every((id) => current.has(id));
  if (!sameSet) {
    throw new ApiError(409, "The videos changed while you were sorting them. Reload and try again.");
  }

  await LandingVideo.bulkWrite(
    ids.map((id, index) => ({
      updateOne: { filter: { _id: id, audience }, update: { $set: { sortOrder: index } } },
    }))
  );

  return listAll();
};
