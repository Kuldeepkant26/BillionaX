import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { ApiError } from "../utils/ApiError.js";
import { ROLES, SUPPORT_PARTIES, PURCHASE_REVERSAL_HOURS } from "../config/constants.js";
import * as hotelService from "../services/hotel.service.js";
import * as coinService from "../services/coin.service.js";
import * as reportService from "../services/report.service.js";
import * as settingsService from "../services/settings.service.js";
import * as adminUserService from "../services/adminUser.service.js";
import * as rebateService from "../services/rebate.service.js";
import * as paymentSettingsService from "../services/paymentSettings.service.js";
import * as onboardingService from "../services/onboarding.service.js";
import * as supportService from "../services/support.service.js";
import * as invoiceService from "../services/invoice.service.js";
import * as invoiceTemplateService from "../services/invoiceTemplate.service.js";
import * as enquiryService from "../services/enquiry.service.js";
import * as landingVideoService from "../services/landingVideo.service.js";

export const dashboard = asyncHandler(async (req, res) => {
  const data = await reportService.adminDashboard();
  res.status(200).json(new ApiResponse(200, data));
});

/**
 * Coins redeemed by month across the network, or for one hotel via ?hotelId.
 * ?from / ?to override the default trailing window.
 */
export const monthlyRedemptions = asyncHandler(async (req, res) => {
  const { hotelId, from, to, months } = req.query;
  const data = await reportService.monthlyRedemptions({
    hotelId: hotelId || null,
    from,
    to,
    months: months ? Number(months) : undefined,
  });
  res.status(200).json(new ApiResponse(200, data));
});

export const listSettlements = asyncHandler(async (req, res) => {
  const { hotelId, limit } = req.query;
  const settlements = await rebateService.listSettlements({
    hotelId: hotelId || null,
    limit: limit ? Number(limit) : undefined,
  });
  res.status(200).json(new ApiResponse(200, { settlements }));
});

/**
 * Distributes a month's coins to hotels — the distribution tab's button.
 *
 * Once per month: a completed period answers 409. Defaults to the previous
 * calendar month. `expectedRatePercent` is the rate on the admin's screen when
 * they confirmed; if the setting has moved since, the run is refused rather
 * than paid at a rate nobody approved.
 */
export const runRebate = asyncHandler(async (req, res) => {
  const { period, dryRun, expectedRatePercent } = req.body;

  const result = await rebateService.runMonthlyRebate({
    period: period || undefined,
    runBy: req.user._id,
    dryRun: Boolean(dryRun),
    expectedRatePercent: expectedRatePercent ?? null,
  });

  const message = result.dryRun
    ? `${result.settled.length} hotel(s) would be credited ${result.totalCredited.toLocaleString("en-IN")} coins`
    : `Distributed ${result.run.coinsCredited.toLocaleString("en-IN")} coins to ${result.run.hotelsCredited} hotel(s)`;

  res.status(200).json(new ApiResponse(200, result, message));
});

/** One month's distribution picture: per-hotel figures, status and history. */
export const distributionOverview = asyncHandler(async (req, res) => {
  const data = await rebateService.distributionOverview({ period: req.query.period || undefined });
  res.status(200).json(new ApiResponse(200, data));
});

/** Whether last month is waiting to be distributed — drives the nav badge. */
export const distributionPending = asyncHandler(async (req, res) => {
  const data = await rebateService.distributionPending();
  res.status(200).json(new ApiResponse(200, data));
});

export const listHotels = asyncHandler(async (req, res) => {
  const { q, isActive, city, lowInventory, page = 1, limit = 25 } = req.query;
  const data = await hotelService.listHotels({
    q,
    isActive,
    city,
    lowInventory,
    page: Number(page),
    limit: Number(limit),
  });
  res.status(200).json(new ApiResponse(200, data));
});

/** Distinct cities for the hotels filter dropdown. */
export const listHotelCities = asyncHandler(async (req, res) => {
  const cities = await hotelService.listHotelCities();
  res.status(200).json(new ApiResponse(200, { cities }));
});

export const createHotel = asyncHandler(async (req, res) => {
  const hotel = await hotelService.createHotel(req.body);
  res.status(201).json(new ApiResponse(201, { hotel }, `${hotel.name} registered`));
});

export const getHotel = asyncHandler(async (req, res) => {
  const [hotel, staffPage, purchasePage, qr] = await Promise.all([
    hotelService.getHotelOrFail(req.params.hotelId),
    // Bounded rather than unlimited: this composite previously loaded every
    // staff row and every purchase a hotel had ever made. The detail page only
    // renders a summary, so a generous cap is enough.
    hotelService.listHotelStaff({ hotelId: req.params.hotelId, limit: 100 }),
    coinService.listPurchases({ hotelId: req.params.hotelId, limit: 100 }),
    hotelService.getQrToken(req.params.hotelId),
  ]);

  res.status(200).json(
    new ApiResponse(200, {
      hotel,
      // Kept as bare arrays — the detail page maps over them directly.
      staff: staffPage.staff,
      purchases: purchasePage.purchases,
      staffTotal: staffPage.total,
      purchaseTotal: purchasePage.total,
      // The panel's Reverse countdown; the server re-checks the window itself.
      reversalHours: PURCHASE_REVERSAL_HOURS,
      qr,
    })
  );
});

export const updateHotel = asyncHandler(async (req, res) => {
  const hotel = await hotelService.updateHotel(req.params.hotelId, req.body);
  res.status(200).json(new ApiResponse(200, { hotel }, "Hotel updated"));
});

export const createHotelAdmin = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;
  const user = await hotelService.createHotelUser({
    hotelId: req.params.hotelId,
    name,
    email,
    password,
    role: role || ROLES.HOTEL_ADMIN,
  });
  res.status(201).json(new ApiResponse(201, { user }, "Hotel account created"));
});

export const sellCoins = asyncHandler(async (req, res) => {
  const { coins, amountPaid, paymentRef, note } = req.body;

  const result = await coinService.recordPurchase({
    hotelId: req.params.hotelId,
    coins: Number(coins),
    amountPaid: Number(amountPaid),
    paymentRef,
    note,
    recordedBy: req.user._id,
  });

  res
    .status(201)
    .json(new ApiResponse(201, result, `${coins} coins added to the hotel's inventory`));
});

/** Takes back a coin credit within the reversal window. */
export const reversePurchase = asyncHandler(async (req, res) => {
  const result = await coinService.reversePurchase({
    hotelId: req.params.hotelId,
    purchaseId: req.params.purchaseId,
    reversedBy: req.user._id,
    reason: req.body.reason,
  });

  res
    .status(200)
    .json(
      new ApiResponse(200, result, `${result.purchase.coins} coins taken back from the hotel's inventory`)
    );
});

export const hotelTransactions = asyncHandler(async (req, res) => {
  const { type, outlet, minCoins, from, to, page = 1, limit = 25 } = req.query;
  const data = await reportService.listTransactions({
    hotelId: req.params.hotelId,
    type,
    outlet,
    minCoins,
    from,
    to,
    page: Number(page),
    limit: Number(limit),
  });
  res.status(200).json(new ApiResponse(200, data));
});

export const listTransactions = asyncHandler(async (req, res) => {
  const { type, hotelId, outlet, minCoins, minBillAmount, from, to, page = 1, limit = 25 } =
    req.query;

  /**
   * Hotels buying coin inventory from the platform ride along with the ledger,
   * each with the invoice issued for it — see the hotel controller's copy for
   * why they are a second feed and why they are placed page by page.
   *
   * The hotel and date filters apply to a purchase as they do to a ledger row.
   * The other four describe a ledger row and nothing else, so a view filtered
   * by any of them must not gain purchases.
   */
  const wantsPurchases = !type && !outlet && !minCoins && !minBillAmount;

  const { nextAt, ...data } = await reportService.listTransactions({
    type,
    hotelId,
    outlet,
    minCoins,
    minBillAmount,
    from,
    to,
    page: Number(page),
    limit: Number(limit),
    peekNext: wantsPurchases,
  });

  /**
   * The invoices behind this page's rows, keyed by bill id, in one extra
   * query — see the hotel controller's copy for why the id is recovered from
   * `idempotencyKey` rather than a billId column.
   */
  const billIds = data.items
    .map((t) => (t.idempotencyKey || "").startsWith("bill:") && t.idempotencyKey.slice(5))
    .filter(Boolean);

  const [invoices, purchases] = await Promise.all([
    invoiceService.invoiceIdsForBills(billIds),
    wantsPurchases
      ? coinService.purchasesForLedgerPage({
          hotelId,
          page: Number(page),
          items: data.items,
          nextAt,
          from,
          to,
        })
      : [],
  ]);

  res.status(200).json(new ApiResponse(200, { ...data, invoices, purchases }));
});

export const listGuests = asyncHandler(async (req, res) => {
  const { q, hasBalance, joinedFrom, joinedTo, page = 1, limit = 25 } = req.query;
  const data = await reportService.listGuests({
    q,
    hasBalance,
    joinedFrom,
    joinedTo,
    page: Number(page),
    limit: Number(limit),
  });
  res.status(200).json(new ApiResponse(200, data));
});

export const deleteHotel = asyncHandler(async (req, res) => {
  await adminUserService.deleteHotel(req.params.hotelId);
  res.status(200).json(new ApiResponse(200, null, "Hotel removed"));
});

// ---- platform admins ----

export const listAdmins = asyncHandler(async (req, res) => {
  const { isActive, page = 1, limit = 25 } = req.query;
  const data = await adminUserService.listAdmins({
    isActive,
    page: Number(page),
    limit: Number(limit),
  });
  res.status(200).json(new ApiResponse(200, data));
});

export const createAdmin = asyncHandler(async (req, res) => {
  const user = await adminUserService.createAdmin(req.body);
  res.status(201).json(new ApiResponse(201, { user }, "Admin created"));
});

export const updateAdmin = asyncHandler(async (req, res) => {
  const user = await adminUserService.updateAdmin({ userId: req.params.id, ...req.body });
  res.status(200).json(new ApiResponse(200, { user }, "Admin updated"));
});

export const deleteAdmin = asyncHandler(async (req, res) => {
  await adminUserService.deleteAdmin({ userId: req.params.id, actingUserId: req.user._id });
  res.status(200).json(new ApiResponse(200, null, "Admin removed"));
});

// ---- guests ----

export const getGuest = asyncHandler(async (req, res) => {
  const data = await adminUserService.getGuest(req.params.id);
  res.status(200).json(new ApiResponse(200, data));
});

export const updateGuest = asyncHandler(async (req, res) => {
  const guest = await adminUserService.updateGuest({ guestId: req.params.id, ...req.body });
  res.status(200).json(new ApiResponse(200, { guest }, "Guest updated"));
});

export const deleteGuest = asyncHandler(async (req, res) => {
  await adminUserService.deleteGuest(req.params.id);
  res.status(200).json(new ApiResponse(200, null, "Guest removed"));
});

export const getSettings = asyncHandler(async (req, res) => {
  const settings = await settingsService.getSettings({ fresh: true });
  res.status(200).json(new ApiResponse(200, { settings }));
});

export const updateSettings = asyncHandler(async (req, res) => {
  const settings = await settingsService.updateSettings(req.body, req.user._id);
  res.status(200).json(new ApiResponse(200, { settings }, "Settings saved"));
});

/* -------------------------------------------------------------- invoices -- */

export const listInvoices = asyncHandler(async (req, res) => {
  const { hotelId, kind, from, to, q, page = 1, limit = 25 } = req.query;
  const data = await invoiceService.listInvoices({
    hotelId,
    kind,
    from,
    to,
    q,
    page: Number(page),
    limit: Number(limit),
  });
  res.status(200).json(new ApiResponse(200, data));
});

/** One invoice plus its rendered HTML — what the preview popup shows. */
export const getInvoice = asyncHandler(async (req, res) => {
  const data = await invoiceService.getInvoiceHtml(req.params.invoiceId);
  res.status(200).json(new ApiResponse(200, data));
});

export const resendInvoice = asyncHandler(async (req, res) => {
  const invoice = await invoiceService.resendInvoice(req.params.invoiceId);
  res.status(200).json(new ApiResponse(200, { invoice }, "Invoice sent"));
});

export const getInvoiceTemplate = asyncHandler(async (req, res) => {
  const template = await invoiceTemplateService.getInvoiceTemplate({ fresh: true });
  res.status(200).json(
    new ApiResponse(200, {
      template,
      // The shipped markup, so the editor's Reset works without a round trip
      // and without the client holding its own stale copy of the defaults.
      defaults: invoiceTemplateService.DEFAULT_HTML,
    })
  );
});

export const updateInvoiceTemplate = asyncHandler(async (req, res) => {
  const template = await invoiceTemplateService.updateInvoiceTemplate(req.body, req.user._id);
  res.status(200).json(new ApiResponse(200, { template }, "Invoice template saved"));
});

/**
 * Renders the editor's live preview against sample data.
 *
 * Takes the DRAFT template from the body rather than reading the stored one,
 * so an admin sees their unsaved edit before committing it — which is the only
 * way a raw-HTML editor is safe to hand someone. Nothing is persisted and no
 * invoice number is consumed.
 */
export const previewInvoiceTemplate = asyncHandler(async (req, res) => {
  const stored = await invoiceTemplateService.getInvoiceTemplate();

  // Mongoose doc -> plain object before spreading: a document's own keys are
  // not enumerable the way the draft's are, and the merge would silently drop
  // every stored field the body did not resend.
  const draft = { ...stored.toObject(), ...(req.body || {}) };
  const sample = invoiceService.buildSampleInvoice(draft);

  const [invoiceHtml, email] = await Promise.all([
    invoiceTemplateService.renderInvoiceHtml(sample, draft),
    invoiceTemplateService.renderInvoiceEmail(sample, draft),
  ]);

  res.status(200).json(new ApiResponse(200, { invoiceHtml, email }));
});

/* --------------------------------------------------------------- support -- */

/*
 * Two channels, one set of handlers.
 *
 * `party` arrives as a validated query/body param (see supportPartyRule) and
 * defaults to the guest queue, so the existing guest-inbox calls keep working
 * unchanged. It is passed explicitly into every service call rather than
 * inferred, which is what keeps a hotel id from ever resolving a guest thread.
 */
const partyFrom = (req) => req.query.party || req.body?.party || SUPPORT_PARTIES.GUEST;

export const listSupportThreads = asyncHandler(async (req, res) => {
  const { page = 1, limit = 25, q = "" } = req.query;
  const data = await supportService.listThreads({
    party: partyFrom(req),
    page: Number(page),
    limit: Number(limit),
    q,
  });
  res.status(200).json(new ApiResponse(200, data));
});

/** Both channels' counts in one call — the nav badge needs the total, the tabs the split. */
export const supportUnreadCount = asyncHandler(async (req, res) => {
  const data = await supportService.unreadForPlatform();
  res.status(200).json(new ApiResponse(200, data));
});

export const getSupportThread = asyncHandler(async (req, res) => {
  const data = await supportService.getThread({
    userId: req.params.userId,
    party: partyFrom(req),
  });
  if (!data) throw new ApiError(404, "Conversation not found");
  res.status(200).json(new ApiResponse(200, data));
});

export const markSupportThreadRead = asyncHandler(async (req, res) => {
  const data = await supportService.markReadByPlatform({
    userId: req.params.userId,
    party: partyFrom(req),
  });
  res.status(200).json(new ApiResponse(200, data));
});

export const replyToSupportThread = asyncHandler(async (req, res) => {
  const message = await supportService.sendFromPlatform({
    userId: req.params.userId,
    party: partyFrom(req),
    adminId: req.user._id,
    body: req.body.body,
  });
  if (!message) throw new ApiError(404, "Conversation not found");
  res.status(201).json(new ApiResponse(201, { message }, "Reply sent"));
});

/* -------------------------------------------------------------- payments -- */

/** Credential status for the panel. Never includes a secret. */
export const getPaymentSettings = asyncHandler(async (req, res) => {
  const data = await paymentSettingsService.getPaymentSettings();
  res.status(200).json(new ApiResponse(200, data));
});

/**
 * Saves Razorpay credentials.
 *
 * The key pair is checked against Razorpay before anything is stored, so a
 * typo cannot leave the platform believing it is live when it is not.
 */
export const savePaymentSettings = asyncHandler(async (req, res) => {
  const data = await paymentSettingsService.savePaymentSettings({
    keyId: req.body.keyId,
    keySecret: req.body.keySecret,
    webhookSecret: req.body.webhookSecret,
    routeEnabled: req.body.routeEnabled,
    transferHoldHours: req.body.transferHoldHours,
    userId: req.user._id,
  });
  res.status(200).json(new ApiResponse(200, data, "Payment settings saved"));
});

/** Removes stored credentials; the platform returns to demo on next restart. */
export const clearPaymentSettings = asyncHandler(async (req, res) => {
  const data = await paymentSettingsService.clearPaymentSettings(req.user._id);
  res.status(200).json(new ApiResponse(200, data, "Payment credentials removed"));
});

/* ------------------------------------------------------------ onboarding -- */

/** Saves a hotel's KYC details and terms acceptance. */
export const saveOnboarding = asyncHandler(async (req, res) => {
  const hotel = await onboardingService.saveOnboarding({
    hotelId: req.params.hotelId,
    business: req.body.business,
    stakeholder: req.body.stakeholder,
    agreement: req.body.agreement,
    userId: req.user._id,
    // Recorded with the acceptance, since "they agreed" needs a where.
    ip: req.ip,
  });
  res.status(200).json(new ApiResponse(200, { hotel }, "Onboarding saved"));
});

/**
 * Starts a reverse penny drop.
 *
 * Returns a UPI link for the owner to pay ₹1 from their own app, which is what
 * proves they control the account.
 */
export const verifyBank = asyncHandler(async (req, res) => {
  const data = await onboardingService.startBankVerification({
    hotelId: req.params.hotelId,
    ifsc: req.body.ifsc,
    accountNumber: req.body.accountNumber,
    beneficiaryName: req.body.beneficiaryName,
  });
  res.status(200).json(new ApiResponse(200, data));
});

/** Creates the Route linked account from the VERIFIED bank details. */
export const createLinkedAccount = asyncHandler(async (req, res) => {
  const data = await onboardingService.createLinkedAccount({
    hotelId: req.params.hotelId,
    // An admin may override a name mismatch, but only deliberately.
    force: Boolean(req.body.force),
  });
  res.status(200).json(new ApiResponse(200, data, "Payout account created"));
});

// ---- partnership enquiries ----

export const listEnquiries = asyncHandler(async (req, res) => {
  const { status, page = 1, limit = 25 } = req.query;
  const data = await enquiryService.listEnquiries({
    status,
    page: Number(page),
    limit: Number(limit),
  });
  res.status(200).json(new ApiResponse(200, data));
});

export const newEnquiryCount = asyncHandler(async (req, res) => {
  const count = await enquiryService.countNewEnquiries();
  res.status(200).json(new ApiResponse(200, { count }));
});

export const updateEnquiry = asyncHandler(async (req, res) => {
  const enquiry = await enquiryService.updateEnquiryStatus({
    enquiryId: req.params.enquiryId,
    status: req.body.status,
    actingUserId: req.user._id,
  });
  res.status(200).json(new ApiResponse(200, { enquiry }, "Enquiry updated"));
});

// ---- landing page videos ----

export const listLandingVideos = asyncHandler(async (req, res) => {
  const data = await landingVideoService.listAll();
  res.status(200).json(new ApiResponse(200, data));
});

/**
 * Signatures for the two upload types. Two routes rather than a query flag,
 * as for hotel content: the resource type picks the Cloudinary endpoint and
 * how the file is deleted later, so a video can never be signed as an image.
 */
export const createLandingVideoUpload = asyncHandler(async (req, res) => {
  res.status(200).json(new ApiResponse(200, landingVideoService.createUpload("video")));
});

export const createLandingCoverUpload = asyncHandler(async (req, res) => {
  res.status(200).json(new ApiResponse(200, landingVideoService.createUpload("image")));
});

export const createLandingVideo = asyncHandler(async (req, res) => {
  const video = await landingVideoService.createVideo(req.body, req.user._id);
  res.status(201).json(new ApiResponse(201, { video }, "Video added"));
});

export const updateLandingVideo = asyncHandler(async (req, res) => {
  const video = await landingVideoService.updateVideo(req.params.videoId, req.body, req.user._id);
  res.status(200).json(new ApiResponse(200, { video }, "Video updated"));
});

export const deleteLandingVideo = asyncHandler(async (req, res) => {
  await landingVideoService.deleteVideo(req.params.videoId);
  res.status(200).json(new ApiResponse(200, null, "Video deleted"));
});

export const reorderLandingVideos = asyncHandler(async (req, res) => {
  const data = await landingVideoService.reorder(req.body.audience, req.body.ids);
  res.status(200).json(new ApiResponse(200, data, "Order saved"));
});

export const discardLandingUploads = asyncHandler(async (req, res) => {
  const data = await landingVideoService.discardUploads(req.body.urls);
  res.status(200).json(new ApiResponse(200, data));
});
