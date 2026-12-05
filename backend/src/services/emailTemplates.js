/**
 * Email bodies.
 *
 * Deliberately hand-written, table-free, inline-styled HTML: mail clients strip
 * <style> blocks and understand almost no modern CSS, so a templating engine
 * would buy nothing here. Every message ships a plain-text part too — clients
 * that refuse HTML need it, and its absence is a mild spam signal.
 */

import { env } from "../config/env.js";

const BRAND = "#8d4360";

/**
 * The masthead every email opens with: the logo mark above the wordmark.
 *
 * The image is hotlinked from the live site rather than attached inline — a CID
 * attachment would make every OTP email heavier for no gain. The trade-off is
 * that most clients block remote images until the reader allows them, so the
 * `alt` text has to stand alone and the wordmark below stays plain text, never
 * part of the picture.
 *
 * `width`/`height` are HTML attributes, not CSS: Outlook ignores CSS sizing and
 * would otherwise render the file at its native 265px.
 *
 * `suffix` appends to the wordmark line, e.g. " \u00b7 SECURITY".
 */
const masthead = (suffix = "") => `<img src="${env.clientUrl}/logo.png" alt="Billionax" width="44" height="42"
         style="display:block;border:0;outline:none;text-decoration:none;width:44px;height:42px;margin-bottom:16px;" />
    <div style="font-size:11px;letter-spacing:2.4px;color:${BRAND};font-weight:700;">BILLIONAX${suffix}</div>`;

/** For free text a person typed, such as a hotel's name. */
const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Codes are read and retyped by hand, so they are spaced for legibility. */
export const otpEmailTemplate = (otp, expiresMinutes) => ({
  text:
    `${otp} is your Billionax verification code.\n\n` +
    `It expires in ${expiresMinutes} minutes. ` +
    `If you did not try to sign in, you can ignore this email — nobody can use the code without it.\n`,

  html: `<div style="margin:0;padding:32px 16px;background:#f6f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
  <div style="max-width:440px;margin:0 auto;background:#ffffff;border-radius:14px;padding:36px 32px;">
    ${masthead()}

    <h1 style="margin:18px 0 8px;font-size:21px;line-height:1.3;color:#1a1418;font-weight:600;">
      Your verification code
    </h1>
    <p style="margin:0 0 26px;font-size:14px;line-height:1.6;color:#6b6169;">
      Enter this code to sign in. It expires in ${expiresMinutes} minutes.
    </p>

    <div style="background:#faf7f8;border:1px solid #ece4e8;border-radius:10px;padding:20px;text-align:center;">
      <span style="font-size:31px;letter-spacing:9px;font-weight:700;color:#1a1418;">${otp}</span>
    </div>

    <p style="margin:26px 0 0;font-size:12.5px;line-height:1.6;color:#8b8189;">
      If you did not try to sign in, you can ignore this email — the code is
      useless to anyone who does not have it. Never share it with anyone.
    </p>
  </div>
</div>`,
});

/**
 * The month-end payout, sent to the hotel's own address.
 *
 * Every figure is passed in already formatted. This template must not compute
 * money: the settlement row is the record, and the email only repeats it.
 */
export const rebateCreditedEmailTemplate = ({
  hotelName,
  periodLabel,
  coinsCredited,
  coinsRedeemed,
  ratePercent,
  coinInventory,
}) => ({
  text:
    `${coinsCredited} coins have been added to ${hotelName}'s inventory.\n\n` +
    `This is your month-end payout for ${periodLabel}: ${ratePercent}% of the ` +
    `${coinsRedeemed} coins your guests redeemed with you.\n\n` +
    `Your inventory now stands at ${coinInventory} coins.\n`,

  html: `<div style="margin:0;padding:32px 16px;background:#f6f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
  <div style="max-width:460px;margin:0 auto;background:#ffffff;border-radius:14px;padding:36px 32px;">
    ${masthead()}

    <h1 style="margin:18px 0 8px;font-size:21px;line-height:1.3;color:#1a1418;font-weight:600;">
      Your coins for ${periodLabel} have arrived
    </h1>
    <p style="margin:0 0 26px;font-size:14px;line-height:1.6;color:#6b6169;">
      ${ratePercent}% of the ${coinsRedeemed} coins your guests redeemed at ${esc(hotelName)}
      has been credited back to your inventory.
    </p>

    <div style="background:#fbf6e9;border:1px solid #f0e2bd;border-radius:10px;padding:22px;text-align:center;">
      <div style="font-size:11px;letter-spacing:1.6px;color:#8a6a1f;font-weight:700;">COINS CREDITED</div>
      <div style="margin-top:6px;font-size:32px;font-weight:700;color:#1a1418;">+${coinsCredited}</div>
    </div>

    <p style="margin:22px 0 0;font-size:13px;line-height:1.6;color:#6b6169;">
      Your inventory now stands at <b style="color:#1a1418;">${coinInventory} coins</b>,
      ready to allocate to guests from the hotel panel.
    </p>
  </div>
</div>`,
});

/**
 * A hotel's partnership enquiry from the landing page, sent to the Billionax
 * team. Every field is what a stranger typed into a public form, so the HTML
 * part escapes all of it.
 */
export const partnerEnquiryEmailTemplate = ({
  name,
  hotelName,
  email,
  phone,
  city,
  roomsLabel,
  message,
  receivedLabel,
  inboxUrl,
}) => {
  const rows = [
    ["Hotel", hotelName],
    ["City", city],
    ["Size", roomsLabel || "Not given"],
    ["Contact", name],
    ["Email", email],
    ["Phone", phone],
  ];

  const text =
    `New partnership enquiry from ${hotelName}, ${city}.\n\n` +
    rows.map(([label, value]) => `${label}: ${value}`).join("\n") +
    `\n\nMessage:\n${message || "(none)"}\n\n` +
    `Received ${receivedLabel}. Reply to this email to answer ${name} directly.\n` +
    `All enquiries: ${inboxUrl}\n`;

  const html = `<div style="margin:0;padding:32px 16px;background:#f6f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
  <div style="max-width:520px;margin:0 auto;background:#ffffff;border-radius:14px;padding:36px 32px;">
    ${masthead(" · PARTNER ENQUIRY")}

    <h1 style="margin:18px 0 6px;font-size:21px;line-height:1.3;color:#1a1418;font-weight:600;">
      ${esc(hotelName)} wants to join
    </h1>
    <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#6b6169;">
      Sent from the website on ${esc(receivedLabel)}. Reply to this email to answer ${esc(name)} directly.
    </p>

    <div style="background:#faf7f8;border:1px solid #ece4e8;border-radius:10px;padding:6px 18px;">
      ${rows
        .map(
          ([label, value], i) => `<div style="padding:11px 0;${i ? "border-top:1px solid #ece4e8;" : ""}font-size:14px;line-height:1.5;">
        <span style="display:inline-block;width:84px;color:#8b8189;">${label}</span>
        <span style="color:#1a1418;font-weight:600;">${esc(value)}</span>
      </div>`
        )
        .join("\n      ")}
    </div>

    <div style="margin-top:22px;font-size:11px;letter-spacing:1.6px;color:#8b8189;font-weight:700;">MESSAGE</div>
    <p style="margin:8px 0 0;font-size:14px;line-height:1.65;color:#1a1418;white-space:pre-line;">${
      message ? esc(message) : '<span style="color:#8b8189;">No message.</span>'
    }</p>

    <a href="${esc(inboxUrl)}" style="display:inline-block;margin-top:28px;padding:12px 22px;border-radius:999px;background:#1a1418;color:#ffffff;font-size:13px;font-weight:600;text-decoration:none;">
      Open the Enquiries inbox
    </a>
  </div>
</div>`;

  return { text, html };
};

/**
 * A hotel's UPI payment accounts changed.
 *
 * Sent to every manager of the hotel on any add, edit, delete or default
 * change. Guests pay these accounts directly, so whoever edits one decides
 * where the next guest's money goes — this email is how a manager finds out
 * that somebody did, while it can still be undone.
 *
 * `rows` is [label, before, after] with before/after already formatted; a
 * missing side renders as a dash.
 */
export const paymentAccountChangedEmailTemplate = ({
  hotelName,
  actionLabel,
  actorName,
  whenLabel,
  rows,
}) => {
  const dash = (value) => (value == null || value === "" ? "—" : value);

  const text =
    `${actionLabel} at ${hotelName}.\n\n` +
    `Changed by ${actorName} on ${whenLabel}.\n\n` +
    rows.map(([label, before, after]) => `${label}: ${dash(before)} → ${dash(after)}`).join("\n") +
    `\n\nGuests pay these accounts directly. If you did not expect this change, ` +
    `review Payment accounts in the hotel panel straight away.\n`;

  const html = `<div style="margin:0;padding:32px 16px;background:#f6f4f5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;">
  <div style="max-width:500px;margin:0 auto;background:#ffffff;border-radius:14px;padding:36px 32px;">
    ${masthead(" · SECURITY")}

    <h1 style="margin:18px 0 6px;font-size:21px;line-height:1.3;color:#1a1418;font-weight:600;">
      ${esc(actionLabel)}
    </h1>
    <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#6b6169;">
      At ${esc(hotelName)}, by ${esc(actorName)} on ${esc(whenLabel)}.
    </p>

    <div style="background:#faf7f8;border:1px solid #ece4e8;border-radius:10px;padding:6px 18px;">
      ${rows
        .map(
          ([label, before, after], i) => `<div style="padding:11px 0;${i ? "border-top:1px solid #ece4e8;" : ""}font-size:14px;line-height:1.5;">
        <div style="color:#8b8189;font-size:12px;">${esc(label)}</div>
        <div style="color:#1a1418;font-weight:600;">${esc(dash(before))} &rarr; ${esc(dash(after))}</div>
      </div>`
        )
        .join("\n      ")}
    </div>

    <p style="margin:22px 0 0;font-size:13px;line-height:1.6;color:#6b6169;">
      Guests pay these accounts directly. If you did not expect this change,
      review <b style="color:#1a1418;">Payment accounts</b> in the hotel panel straight away.
    </p>
  </div>
</div>`;

  return { text, html };
};
