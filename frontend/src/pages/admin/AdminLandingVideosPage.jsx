import { useEffect, useRef, useState } from "react";
import {
  createLandingCoverUpload,
  createLandingVideo,
  createLandingVideoUpload,
  deleteLandingVideo,
  discardLandingUploads,
  listLandingVideos,
  reorderLandingVideos,
  updateLandingVideo,
} from "../../api/admin.api.js";
import { axiosInstance } from "../../api/axiosInstance.js";
import { useAsync } from "../../hooks/useAsync.js";
import { getAppState, useAppStore } from "../../store/useAppStore.js";
import {
  Badge,
  Button,
  Card,
  ErrorState,
  Field,
  Input,
  Loading,
  Modal,
} from "../../components/common/index.jsx";
import { PageHead } from "../../features/panel/PageHead.jsx";
import { VideoPicker } from "../../features/panel/VideoPicker.jsx";
import { ImagePicker } from "../../features/panel/ImagePicker.jsx";
import { VideoPlayer } from "../../features/guest/VideoPlayer.jsx";
import { VideoFallback } from "../../features/landing/VideoFallback.jsx";
import { feedImage, videoPoster } from "../../utils/upload.js";

/**
 * The two video sections on the public landing page.
 *
 * Each section is a short ordered list. The first visible video is the one
 * the website's player opens on; the rest form the playlist beside it. A
 * section with no visible videos shows a drawn placeholder poster instead.
 *
 * STORAGE. Files are uploaded as soon as they are picked, before Save, as on
 * every other upload form here. The server deletes the old file when an edit
 * replaces it and both files when a video is deleted. This page handles the
 * remaining case, uploads that never get saved: it keeps the URLs it uploaded
 * in this session and sends the unsaved ones to the server for deletion when
 * the form is saved or closed, when the page is left, or when the tab is
 * closed. The server checks each one is unused before deleting it.
 */

const SECTIONS = [
  {
    audience: "MEMBERS",
    variant: "members",
    title: "For members",
    about: "What Billionax is, and how to use it. Shown after “How it works”.",
  },
  {
    audience: "HOTELS",
    variant: "hotels",
    title: "For hotels",
    about: "Why a hotel should join Billionax. Shown before the partner form.",
  },
];

const BLANK = {
  title: "",
  description: "",
  videoUrl: "",
  posterUrl: "",
  duration: "",
  isActive: true,
};

const thumbFor = (video) =>
  video.posterUrl ? feedImage(video.posterUrl, 480) : videoPoster(video.videoUrl, 480);

/**
 * Sends unsaved uploads for deletion as the tab closes. A keepalive fetch, not
 * axios: the page is going away, and only a keepalive request is allowed to
 * outlive it. Best effort, like every other storage delete.
 */
const discardOnExit = (urls) => {
  const { accessToken } = getAppState();
  fetch(`${axiosInstance.defaults.baseURL}/admin/landing-videos/discard`, {
    method: "POST",
    keepalive: true,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify({ urls }),
  }).catch(() => {});
};

const AdminLandingVideosPage = () => {
  const toastSuccess = useAppStore((s) => s.toastSuccess);
  const toastError = useAppStore((s) => s.toastError);

  const { data, loading, error, run, setData } = useAsync(listLandingVideos, []);
  const items = data?.items || [];
  const max = data?.maxPerSection ?? 6;

  // The form. `audience` doubles as "is it open": null means closed.
  const [audience, setAudience] = useState(null);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(BLANK);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  const [preview, setPreview] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [sorting, setSorting] = useState(false);

  /*
   * Every URL uploaded since the last discard. Some of them never get saved:
   * the form was cancelled, or a second file replaced the first before Save.
   * A ref, not state: nothing renders from it.
   */
  const uploads = useRef(new Set());

  const discard = (keep = []) => {
    const urls = [...uploads.current].filter((url) => !keep.includes(url));
    uploads.current.clear();
    if (urls.length) discardLandingUploads(urls).catch(() => {});
  };

  // Leaving the page with the form open, by navigating in the app or by
  // closing the tab. The Set is mutated in place and never replaced, so the
  // one captured here is the one every handler fills.
  useEffect(() => {
    const pending = uploads.current;
    const onHide = () => {
      const urls = [...pending];
      pending.clear();
      if (urls.length) discardOnExit(urls);
    };
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      const urls = [...pending];
      pending.clear();
      if (urls.length) discardLandingUploads(urls).catch(() => {});
    };
  }, []);

  // Each records the upload, then puts it in the form.
  const onVideo = (url) => {
    if (url) uploads.current.add(url);
    setForm((f) => ({ ...f, videoUrl: url }));
  };
  const onCover = (url) => {
    if (url) uploads.current.add(url);
    setForm((f) => ({ ...f, posterUrl: url }));
  };

  const change = (key) => (e) =>
    setForm((f) => ({
      ...f,
      [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value,
    }));

  const openNew = (section) => {
    setEditing(null);
    setForm(BLANK);
    setErrors({});
    setMessage("");
    setAudience(section);
  };

  const openEdit = (video) => {
    setEditing(video);
    setForm({
      title: video.title || "",
      description: video.description || "",
      videoUrl: video.videoUrl || "",
      posterUrl: video.posterUrl || "",
      duration: video.duration || "",
      isActive: video.isActive,
    });
    setErrors({});
    setMessage("");
    setAudience(video.audience);
  };

  const close = () => {
    discard();
    setAudience(null);
  };

  const submit = async () => {
    setErrors({});
    setMessage("");

    // A row with no video would be an empty player on the website.
    if (!form.videoUrl) return setErrors({ videoUrl: "Upload a video first" });

    setBusy(true);
    try {
      // On an edit an empty optional field is sent as "", which the API reads
      // as "remove it". On create it is simply left out.
      const blank = editing ? "" : undefined;
      const payload = {
        title: form.title.trim(),
        description: form.description.trim(),
        videoUrl: form.videoUrl,
        posterUrl: form.posterUrl || blank,
        duration: form.duration || blank,
        isActive: form.isActive,
      };

      if (editing) await updateLandingVideo(editing._id, payload);
      else await createLandingVideo({ ...payload, audience });

      // The saved files stay. Anything else uploaded in this form goes.
      discard([form.videoUrl, form.posterUrl].filter(Boolean));
      toastSuccess(editing ? "Video updated" : "Video added");
      setAudience(null);
      run();
    } catch (err) {
      setErrors(err.fieldErrors || {});
      setMessage(err.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setDeleting(true);
    try {
      await deleteLandingVideo(confirmDelete._id);
      toastSuccess("Video deleted");
      setConfirmDelete(null);
      run();
    } catch (err) {
      toastError(err.message);
    } finally {
      setDeleting(false);
    }
  };

  /** Moves a video one place up (-1) or down (+1) within its section. */
  const move = async (list, index, step) => {
    const next = [...list];
    [next[index], next[index + step]] = [next[index + step], next[index]];

    setSorting(true);
    try {
      const result = await reorderLandingVideos(
        list[0].audience,
        next.map((v) => v._id)
      );
      setData(result);
    } catch (err) {
      toastError(err.message);
      run();
    } finally {
      setSorting(false);
    }
  };

  const section = SECTIONS.find((s) => s.audience === audience);

  return (
    <div>
      <PageHead
        title="Website videos"
        subtitle="The two video sections on the public website. Changes show the next time the page is opened."
      />

      {loading ? (
        <Loading />
      ) : error ? (
        <ErrorState error={error} onRetry={run} />
      ) : (
        <div className="flex flex-col gap-5">
          {SECTIONS.map((s) => {
            const list = items.filter((v) => v.audience === s.audience);
            const firstLive = list.find((v) => v.isActive);
            const full = list.length >= max;

            return (
              <Card
                key={s.audience}
                title={s.title}
                action={
                  <Button size="sm" onClick={() => openNew(s.audience)} disabled={full}>
                    Add video
                  </Button>
                }
              >
                <p className="-mt-1 mb-4 text-[12.5px] text-muted">
                  {s.about}
                  {full && ` A section holds up to ${max} videos.`}
                </p>

                {!list.length ? (
                  <div className="flex flex-wrap items-center gap-5">
                    <div className="w-full max-w-[360px] overflow-hidden rounded-token-sm">
                      <VideoFallback variant={s.variant} />
                    </div>
                    <p className="max-w-[300px] text-[12.5px] leading-[1.55] text-muted">
                      No videos yet. Until you add one, the website shows this placeholder in
                      the section.
                    </p>
                  </div>
                ) : (
                  <>
                    {!firstLive && (
                      <div className="notice-warn mb-3.5">
                        Every video here is hidden, so the website shows the placeholder.
                      </div>
                    )}
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-3.5">
                      {list.map((video, i) => (
                        <div
                          key={video._id}
                          className="overflow-hidden rounded-token-sm border border-hairline bg-surface"
                        >
                          <button
                            type="button"
                            onClick={() => setPreview(video)}
                            aria-label={`Play ${video.title}`}
                            className="group relative block aspect-video w-full cursor-pointer overflow-hidden border-0 bg-[var(--hero)] p-0"
                          >
                            {thumbFor(video) && (
                              <img
                                src={thumbFor(video)}
                                alt=""
                                className="block h-full w-full object-cover"
                              />
                            )}
                            <span className="absolute inset-0 grid place-items-center bg-black/20 transition-colors duration-150 group-hover:bg-black/35">
                              <span className="grid h-10 w-10 place-items-center rounded-full bg-white/95 shadow-[0_2px_10px_rgba(0,0,0,.35)]">
                                <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
                                  <path d="M8 5.5v13l11-6.5z" fill="#14120f" />
                                </svg>
                              </span>
                            </span>
                            <span className="absolute left-2 top-2 rounded-[5px] bg-black/65 px-1.5 py-px text-[10px] font-semibold tabular-nums text-white">
                              {String(i + 1).padStart(2, "0")}
                            </span>
                            {video.duration && (
                              <em className="absolute bottom-2 right-2 rounded-[5px] bg-black/65 px-1.5 py-px text-[10px] font-semibold not-italic tabular-nums text-white">
                                {video.duration}
                              </em>
                            )}
                          </button>

                          <div className="p-3.5">
                            <div className="flex items-start justify-between gap-2">
                              <b className="font-display text-[14px] font-semibold leading-snug">
                                {video.title}
                              </b>
                              <div className="flex shrink-0 gap-1">
                                {video === firstLive && <Badge tone="ok">Shown first</Badge>}
                                {!video.isActive && <Badge>Hidden</Badge>}
                              </div>
                            </div>
                            {video.description && (
                              <p className="mt-1.5 line-clamp-2 text-xs leading-[1.5] text-muted">
                                {video.description}
                              </p>
                            )}

                            <div className="mt-3 flex flex-wrap items-center gap-[7px]">
                              <Button size="sm" variant="ghost" onClick={() => openEdit(video)}>
                                Edit
                              </Button>
                              <Button size="sm" variant="ghost" onClick={() => setConfirmDelete(video)}>
                                Delete
                              </Button>
                              {list.length > 1 && (
                                <span className="ml-auto flex gap-1">
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => move(list, i, -1)}
                                    disabled={sorting || i === 0}
                                    aria-label={`Move ${video.title} up`}
                                  >
                                    ↑
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => move(list, i, 1)}
                                    disabled={sorting || i === list.length - 1}
                                    aria-label={`Move ${video.title} down`}
                                  >
                                    ↓
                                  </Button>
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* The same player the website uses. */}
      <Modal
        open={Boolean(preview)}
        title={preview?.title || "Preview"}
        onClose={() => setPreview(null)}
        size="wide"
      >
        {preview && (
          <div className="overflow-hidden rounded-token-sm">
            <VideoPlayer
              src={preview.videoUrl}
              poster={preview.posterUrl ? feedImage(preview.posterUrl, 960) : undefined}
              title={preview.title}
              fallbackDuration={preview.duration}
              startMuted={false}
              autoPlay
            />
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(audience)}
        title={`${editing ? "Edit" : "Add"} video: ${section?.title.toLowerCase() || ""}`}
        onClose={close}
        footer={
          <Button block onClick={submit} disabled={busy}>
            {busy ? "Saving…" : "Save"}
          </Button>
        }
      >
        {message && <div className="notice-bad">{message}</div>}

        <VideoPicker
          label="Video"
          hint="MP4, MOV or WEBM, up to 100MB."
          value={form.videoUrl}
          onChange={onVideo}
          onDurationDetected={(duration) => setForm((f) => ({ ...f, duration }))}
          getSignature={createLandingVideoUpload}
        />
        {errors.videoUrl && <span className="err -mt-2 mb-3 block">{errors.videoUrl}</span>}

        <Field label="Title" error={errors.title}>
          <Input
            value={form.title}
            onChange={change("title")}
            error={errors.title}
            maxLength={120}
            placeholder={audience === "HOTELS" ? "Why hotels join Billionax" : "How Billionax works"}
          />
        </Field>

        <Field label="Description" hint="Optional. Shown under the player." error={errors.description}>
          <textarea
            className="input"
            rows={3}
            maxLength={400}
            value={form.description}
            onChange={change("description")}
          />
        </Field>

        <ImagePicker
          label="Cover image"
          hint="Optional. Shown before the video plays. Without one, the video's first frame is used."
          aspect="wide"
          value={form.posterUrl}
          onChange={onCover}
          getSignature={createLandingCoverUpload}
        />

        {form.videoUrl && (
          <Field label="Duration" hint="Read from the video. Shown on the playlist." error={errors.duration}>
            <Input value={form.duration} onChange={change("duration")} placeholder="1:20" maxLength={12} />
          </Field>
        )}

        <label className="flex cursor-pointer items-center gap-[9px] text-[13px]">
          <input type="checkbox" checked={form.isActive} onChange={change("isActive")} />
          Show on the website
        </label>
      </Modal>

      <Modal
        open={Boolean(confirmDelete)}
        title="Delete this video?"
        onClose={() => setConfirmDelete(null)}
        footer={
          <div className="flex items-center gap-[9px]">
            <Button variant="ghost" block onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button variant="danger" block onClick={remove} disabled={deleting}>
              {deleting ? "Deleting…" : "Delete video"}
            </Button>
          </div>
        }
      >
        <p className="confirm-text">
          <b>{confirmDelete?.title}</b> comes off the website, and its video and cover image are
          deleted from storage. This cannot be undone.
        </p>
      </Modal>
    </div>
  );
};

export default AdminLandingVideosPage;
