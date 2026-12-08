import PanelLayout from "./PanelLayout.jsx";
import { ROUTES } from "../../constants/routePaths.js";
import { useAdminSupportBadge } from "../../hooks/useAdminSupportBadge.js";
import { useDistributionBadge } from "../../hooks/useDistributionBadge.js";
import { useEnquiryBadge } from "../../hooks/useEnquiryBadge.js";

const NAV = [
  {
    to: ROUTES.ADMIN,
    label: "Dashboard",
    end: true,
    icon: "M2.5 2.5h6.5v6.5H2.5zM11 2.5h6.5v4H11zM11 8.5h6.5v9H11zM2.5 11h6.5v6.5H2.5z",
  },
  {
    to: ROUTES.ADMIN_HOTELS,
    label: "Hotels",
    icon: "M3 17V6l7-3.5L17 6v11h-5v-5H8v5zm2-2h1v-3h2v3h1V7.2l-2-1-2 1z",
  },
  {
    to: ROUTES.ADMIN_GUESTS,
    label: "Guests",
    icon: "M10 2.8a3.4 3.4 0 1 1 0 6.8 3.4 3.4 0 0 1 0-6.8zM3.6 17c.6-3.4 3.2-5.2 6.4-5.2s5.8 1.8 6.4 5.2z",
  },
  {
    // Straight after Guests: it is a queue about guests, worked every day, and
    // it belongs above the reporting pages rather than buried under them.
    // `badge` names the count PanelLayout should draw — see useAdminSupportBadge.
    to: ROUTES.ADMIN_SUPPORT,
    label: "Support",
    badge: "support",
    // A speech bubble with three dots, drawn filled like every icon here —
    // PanelLayout renders these with no stroke.
    icon: "M10 3c-4 0-7.2 2.5-7.2 5.6 0 1.8 1 3.4 2.7 4.5L4.4 17l3.6-2a9.9 9.9 0 0 0 2 .2c4 0 7.2-2.5 7.2-5.6S14 3 10 3zM6.6 9.8a1.2 1.2 0 1 1 0-2.4 1.2 1.2 0 0 1 0 2.4zm3.4 0a1.2 1.2 0 1 1 0-2.4 1.2 1.2 0 0 1 0 2.4zm3.4 0a1.2 1.2 0 1 1 0-2.4 1.2 1.2 0 0 1 0 2.4z",
  },
  {
    // With the other queues: every row here is a hotel that is not one yet.
    // `badge` counts the enquiries nobody has picked up — see useEnquiryBadge.
    to: ROUTES.ADMIN_ENQUIRIES,
    label: "Enquiries",
    badge: "enquiries",
    // An envelope, filled like every icon here.
    icon: "M3.5 4.5h13a1.5 1.5 0 0 1 1.5 1.5v.4l-8 5-8-5V6a1.5 1.5 0 0 1 1.5-1.5zM2 8.2l8 5 8-5V14a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 2 14z",
  },
  {
    to: ROUTES.ADMIN_FEED,
    label: "Feed",
    // Hidden entirely while the main admin has the feed switched off, in
    // Platform rules → Guest app. The PAGE stays routable, so a bookmark
    // still works and nothing is lost by switching it off.
    feature: "feed",
    icon: "M6.5 3.2h10.3a1 1 0 0 1 1 1v9.3M3.2 6.5v9.8a1 1 0 0 0 1 1h9.8a1 1 0 0 0 1-1V6.5a1 1 0 0 0-1-1H4.2a1 1 0 0 0-1 1zm2.1 8.4 2.8-3.1 1.9 2 1.7-1.8 1.6 1.7",
  },
  {
    // Beside Feed: both are content the admin publishes. These two sections
    // are on the public website, not in the guest app.
    to: ROUTES.ADMIN_WEBSITE_VIDEOS,
    label: "Website videos",
    // A play button cut out of a screen. The triangle winds the opposite way
    // to the frame, so it renders as a hole under either fill rule.
    icon: "M3 4.5h14A1.5 1.5 0 0 1 18.5 6v8a1.5 1.5 0 0 1-1.5 1.5H3A1.5 1.5 0 0 1 1.5 14V6A1.5 1.5 0 0 1 3 4.5zM8 7.5v5l4.5-2.5z",
  },
  {
    to: ROUTES.ADMIN_ADMINS,
    label: "Administrators",
    icon: "M7 3.5a3 3 0 1 1 0 6 3 3 0 0 1 0-6zm7 1a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM1.5 17c.5-3 2.7-5.2 5.5-5.2S12 14 12.5 17zm12.2 0c-.3-1.8-1-3.3-2.1-4.4.7-.3 1.5-.4 2.4-.4 2.2 0 3.8 1.6 4.2 4.8z",
  },
  {
    to: ROUTES.ADMIN_TRANSACTIONS,
    label: "Transactions",
    icon: "M3 6h9l-2.5-2.5L11 2l5 5-5 5-1.5-1.5L12 8H3zm14 8H8l2.5 2.5L9 18l-5-5 5-5 1.5 1.5L8 12h9z",
  },
  {
    // Beside Transactions: it is the month-end money movement, and the badge
    // lights up on the 1st while last month waits to be paid out.
    to: ROUTES.ADMIN_DISTRIBUTION,
    label: "Coin distribution",
    badge: "distribution",
    // One coin above two — a share fanning out. Filled, like every icon here.
    icon: "M10 1.8a3.6 3.6 0 1 1 0 7.2 3.6 3.6 0 0 1 0-7.2zM4.6 11a3.1 3.1 0 1 1 0 6.2 3.1 3.1 0 0 1 0-6.2zm10.8 0a3.1 3.1 0 1 1 0 6.2 3.1 3.1 0 0 1 0-6.2zM9.3 9.6h1.4v2.6l1.9 1-.6 1.2-2.7-1.4zm-1.9 3.6-.6-1.2 1.6-.9.6 1.2z",
  },
  {
    to: ROUTES.ADMIN_PAYMENTS,
    label: "Payments",
    icon: "M3 6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v1H5a2 2 0 0 0 0 4h12v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
  },
  {
    // Beside Payments, not under Platform rules: the list is worked whenever a
    // guest queries a charge, and burying it in settings would hide a daily
    // screen behind a quarterly one.
    to: ROUTES.ADMIN_INVOICES,
    label: "Invoices",
    // A document with a folded corner and two text lines.
    icon: "M5 2.5h7L16 6v11.5H5zm6.5 1.2V6.5H15zM7 9.5h6v1.3H7zm0 3h6v1.3H7z",
  },
  {
    to: ROUTES.ADMIN_SETTINGS,
    label: "Platform rules",
    icon: "M10 7.4a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 0 0 0-5.2zM9.2 2h1.6l.3 2a6 6 0 0 1 1.5.9l1.9-.8 1 1.7-1.5 1.3a6 6 0 0 1 0 1.8l1.5 1.3-1 1.7-1.9-.8a6 6 0 0 1-1.5.9l-.3 2H9.2l-.3-2a6 6 0 0 1-1.5-.9l-1.9.8-1-1.7 1.5-1.3a6 6 0 0 1 0-1.8L4.5 5.8l1-1.7 1.9.8a6 6 0 0 1 1.5-.9z",
  },
];

const AdminPanelLayout = () => {
  // Mounted here rather than in PanelLayout: the hotel panels share that shell
  // and have no support queue to count.
  useAdminSupportBadge();
  // Same reason it lives here and not in PanelLayout: only the main admin
  // distributes, and the endpoint would 403 for hotel staff.
  useDistributionBadge();
  // Same reasoning: enquiries are the main admin's queue alone.
  useEnquiryBadge();

  return <PanelLayout brand="Billionax" subtitle="Super admin" nav={NAV} />;
};

export default AdminPanelLayout;
