/**
 * Landing page videos: which Cloudinary files get deleted, and when.
 *
 * Two kinds of mistake here cost money or content without any error showing:
 *   - a file the site no longer uses is kept, and stays billed in storage
 *   - a file still in use is deleted, and the website shows a broken player
 *     (or a HOTEL's video disappears, if its URL was ever saved here)
 *
 * No Mongo, like the other suites: the model's statics are stubbed per test,
 * and `fetch` is replaced so each Cloudinary destroy call is recorded rather
 * than sent.
 */
import { describe, it, before, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";

process.env.CLOUDINARY_CLOUD_NAME ||= "testcloud";
process.env.CLOUDINARY_API_KEY ||= "test-key";
process.env.CLOUDINARY_API_SECRET ||= "test-secret";
process.env.CLOUDINARY_FOLDER ||= "billionax";

let service, LandingVideo;

before(async () => {
  service = await import("../src/services/landingVideo.service.js");
  ({ LandingVideo } = await import("../src/models/landingVideo.model.js"));
});

const CLOUD = process.env.CLOUDINARY_CLOUD_NAME;
const FOLDER = process.env.CLOUDINARY_FOLDER;
const video = (id, version = "v1") =>
  `https://res.cloudinary.com/${CLOUD}/video/upload/${version}/${FOLDER}/landing/${id}.mp4`;
const image = (id, version = "v1") =>
  `https://res.cloudinary.com/${CLOUD}/image/upload/${version}/${FOLDER}/landing/${id}.jpg`;

/** A Mongoose query stand-in: chainable, and awaitable to `value`. */
const query = (value) => {
  const q = {
    sort: () => q,
    lean: () => q,
    select: () => q,
    then: (resolve, reject) => Promise.resolve(value).then(resolve, reject),
  };
  return q;
};

let destroyed;
let realFetch;
const originals = {};
const stub = (name, fn) => {
  if (!(name in originals)) originals[name] = LandingVideo[name];
  LandingVideo[name] = fn;
};

beforeEach(() => {
  destroyed = [];
  realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const { public_id: publicId } = JSON.parse(init.body);
    const type = url.match(/\/(image|video)\/destroy$/)[1];
    destroyed.push(`${type}:${publicId}`);
    return { json: async () => ({ result: "ok" }) };
  };
});

afterEach(() => {
  globalThis.fetch = realFetch;
  for (const [name, fn] of Object.entries(originals)) LandingVideo[name] = fn;
});

describe("createVideo", () => {
  const base = { audience: "MEMBERS", title: "How it works" };

  it("refuses a video from another folder on the same account", async () => {
    // A hotel's content video. Saving it here would delete it from the
    // hotel's feed when this row is deleted.
    const hotelVideo = `https://res.cloudinary.com/${CLOUD}/video/upload/v1/${FOLDER}/videos/hotel_abc.mp4`;
    await assert.rejects(
      service.createVideo({ ...base, videoUrl: hotelVideo }),
      (err) => err.statusCode === 400
    );
  });

  it("refuses an image where the video should be", async () => {
    await assert.rejects(
      service.createVideo({ ...base, videoUrl: image("landing_a") }),
      (err) => err.statusCode === 400
    );
  });

  it("refuses another host", async () => {
    await assert.rejects(
      service.createVideo({ ...base, videoUrl: "https://example.com/landing/clip.mp4" }),
      (err) => err.statusCode === 400
    );
  });

  it("refuses a seventh video in a section", async () => {
    stub("countDocuments", async () => 6);
    await assert.rejects(
      service.createVideo({ ...base, videoUrl: video("landing_a") }),
      (err) => err.statusCode === 409
    );
  });

  it("adds a new video at the end of its section", async () => {
    stub("countDocuments", async () => 2);
    stub("findOne", () => query({ sortOrder: 4 }));
    let created;
    stub("create", async (doc) => (created = doc));

    await service.createVideo({ ...base, videoUrl: video("landing_a") }, "admin1");
    assert.equal(created.sortOrder, 5);
    assert.equal(created.audience, "MEMBERS");
  });
});

describe("updateVideo", () => {
  const existing = {
    _id: "row1",
    videoUrl: video("landing_old"),
    posterUrl: image("landing_cover"),
  };

  const withUpdate = (apply) => {
    let sent;
    stub("findById", async () => existing);
    stub("findByIdAndUpdate", async (_id, update) => {
      sent = update;
      return apply(update);
    });
    return () => sent;
  };

  it("deletes the old video after a replace, through the video endpoint", async () => {
    withUpdate(() => ({ ...existing, videoUrl: video("landing_new") }));
    await service.updateVideo("row1", { videoUrl: video("landing_new") }, "admin1");
    assert.deepEqual(destroyed, [`video:${FOLDER}/landing/landing_old`]);
  });

  it("keeps the file when only the version in its URL differs", async () => {
    // Same public_id, so same file: deleting it would break the live video.
    const sameFile = video("landing_old", "v2");
    withUpdate(() => ({ ...existing, videoUrl: sameFile }));
    await service.updateVideo("row1", { videoUrl: sameFile }, "admin1");
    assert.deepEqual(destroyed, []);
  });

  it("clears the cover with $unset and deletes its file", async () => {
    const sent = withUpdate(() => ({ ...existing, posterUrl: undefined }));
    await service.updateVideo("row1", { posterUrl: "" }, "admin1");
    assert.deepEqual(sent().$unset, { posterUrl: "" });
    assert.deepEqual(destroyed, [`image:${FOLDER}/landing/landing_cover`]);
  });

  it("refuses to clear the video", async () => {
    stub("findById", async () => existing);
    await assert.rejects(
      service.updateVideo("row1", { videoUrl: "" }, "admin1"),
      (err) => err.statusCode === 400
    );
    assert.deepEqual(destroyed, []);
  });

  it("never moves a video to the other section", async () => {
    const sent = withUpdate(() => existing);
    await service.updateVideo("row1", { audience: "HOTELS", title: "New title" }, "admin1");
    assert.equal(sent().audience, undefined);
    assert.equal(sent().title, "New title");
  });

  it("deletes nothing when the edit leaves the files alone", async () => {
    withUpdate(() => existing);
    await service.updateVideo("row1", { title: "Renamed" }, "admin1");
    assert.deepEqual(destroyed, []);
  });
});

describe("deleteVideo", () => {
  it("deletes the video and its cover", async () => {
    stub("findByIdAndDelete", async () => ({
      videoUrl: video("landing_a"),
      posterUrl: image("landing_b"),
    }));
    await service.deleteVideo("row1");
    assert.deepEqual(destroyed.sort(), [
      `image:${FOLDER}/landing/landing_b`,
      `video:${FOLDER}/landing/landing_a`,
    ]);
  });

  it("404s on a row that is already gone, deleting nothing", async () => {
    stub("findByIdAndDelete", async () => null);
    await assert.rejects(service.deleteVideo("row1"), (err) => err.statusCode === 404);
    assert.deepEqual(destroyed, []);
  });
});

describe("discardUploads", () => {
  it("deletes unsaved uploads but never one a row still uses", async () => {
    stub("find", () => query([{ videoUrl: video("landing_live"), posterUrl: undefined }]));

    const result = await service.discardUploads([
      video("landing_abandoned"),
      // Same file as the live video, different version: must survive.
      video("landing_live", "v9"),
      image("landing_cover_abandoned"),
    ]);

    assert.equal(result.discarded, 2);
    assert.deepEqual(destroyed.sort(), [
      `image:${FOLDER}/landing/landing_cover_abandoned`,
      `video:${FOLDER}/landing/landing_abandoned`,
    ]);
  });

  it("ignores anything outside the landing folder", async () => {
    stub("find", () => query([]));
    const hotelVideo = `https://res.cloudinary.com/${CLOUD}/video/upload/v1/${FOLDER}/videos/hotel_abc.mp4`;
    const result = await service.discardUploads([hotelVideo, "https://example.com/x.mp4"]);
    assert.equal(result.discarded, 0);
    assert.deepEqual(destroyed, []);
  });
});

describe("reorder", () => {
  it("refuses a list that leaves a video out", async () => {
    stub("find", () => query([{ _id: "a" }, { _id: "b" }, { _id: "c" }]));
    await assert.rejects(service.reorder("MEMBERS", ["a", "b"]), (err) => err.statusCode === 409);
  });

  it("refuses a list that names a video twice", async () => {
    stub("find", () => query([{ _id: "a" }, { _id: "b" }]));
    await assert.rejects(service.reorder("MEMBERS", ["a", "a"]), (err) => err.statusCode === 409);
  });

  it("writes each position in the order given", async () => {
    stub("find", () => query([{ _id: "a" }, { _id: "b" }]));
    let ops;
    stub("bulkWrite", async (o) => (ops = o));
    await service.reorder("MEMBERS", ["b", "a"]);
    assert.deepEqual(
      ops.map((op) => [op.updateOne.filter._id, op.updateOne.update.$set.sortOrder]),
      [
        ["b", 0],
        ["a", 1],
      ]
    );
  });
});
