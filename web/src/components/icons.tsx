/**
 * One stroke-icon vocabulary for Talab chrome (UI Taste: no emoji/unicode
 * glyphs as icons). All icons are decorative — the adjacent label carries
 * the meaning, so they are hidden from assistive tech.
 */
interface IconProps {
  className?: string;
}

function Base({
  className,
  children,
}: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      {children}
    </svg>
  );
}

export function CaptureIcon({ className }: IconProps) {
  return (
    <Base className={className}>
      <path d="M12 5v14M5 12h14" />
    </Base>
  );
}

export function OrdersIcon({ className }: IconProps) {
  return (
    <Base className={className}>
      <path d="M9 6h11M9 12h11M9 18h11" />
      <path d="M4 6h.01M4 12h.01M4 18h.01" />
    </Base>
  );
}

export function DraftIcon({ className }: IconProps) {
  return (
    <Base className={className}>
      <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
      <path d="M14 3v6h6M9 15l5-5M12.5 13.5l-1.7 1.7H9z" />
    </Base>
  );
}

export function CustomersIcon({ className }: IconProps) {
  return (
    <Base className={className}>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
      <path d="M16 5.2a3.5 3.5 0 0 1 0 6.1M17.5 14.3c2 .8 3.5 2.7 3.5 5.2" />
    </Base>
  );
}

export function SummaryIcon({ className }: IconProps) {
  return (
    <Base className={className}>
      <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
      <path d="M2 20h20" />
    </Base>
  );
}

/** Points left = "forward" in RTL reading order; flips in LTR. */
export function ForwardIcon({ className }: IconProps) {
  return (
    <Base className={`ltr:-scale-x-100 ${className ?? ""}`}>
      <path d="M14.5 5.5 8 12l6.5 6.5" />
    </Base>
  );
}

export function CameraIcon({ className }: IconProps) {
  return (
    <Base className={className}>
      <path d="M4 8h3l2-2.5h6L17 8h3v11H4z" />
      <circle cx="12" cy="13.5" r="3.5" />
    </Base>
  );
}

export function MicIcon({ className }: IconProps) {
  return (
    <Base className={className}>
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />
    </Base>
  );
}

/** Points right = "back" in RTL reading order; flips in LTR. */
export function BackIcon({ className }: IconProps) {
  return (
    <Base className={`ltr:-scale-x-100 ${className ?? ""}`}>
      <path d="M9.5 5.5 16 12l-6.5 6.5" />
    </Base>
  );
}

export function ClipboardIcon({ className }: IconProps) {
  return (
    <Base className={className}>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 4.5V3h6v1.5" />
      <path d="M9 11h6M9 15h4" />
    </Base>
  );
}

export function CheckIcon({ className }: IconProps) {
  return (
    <Base className={className}>
      <path d="M4.5 12.5 10 18 19.5 6.5" />
    </Base>
  );
}

/** ChatGPT-style send: arrow up inside the composer's round button. */
export function SendIcon({ className }: IconProps) {
  return (
    <Base className={className}>
      <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" />
    </Base>
  );
}

/** Attachment: paperclip for picking an image/audio file from the composer. */
export function AttachIcon({ className }: IconProps) {
  return (
    <Base className={className}>
      <path d="M20 11.5 12.5 19a5 5 0 0 1-7-7L13 4.5a3.5 3.5 0 0 1 5 5L10.5 17a2 2 0 0 1-3-3L14 7.5" />
    </Base>
  );
}

export function MissingIcon({ className }: IconProps) {
  return (
    <Base className={className}>
      <path d="M6 6l12 12M18 6 6 18" />
    </Base>
  );
}

export function ClockIcon({ className }: IconProps) {
  return (
    <Base className={className}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </Base>
  );
}

export function TruckIcon({ className }: IconProps) {
  return (
    <Base className={className}>
      <path d="M3 6.5h10v10H3z" />
      <path d="M13 10h4l3 3.5v3h-7" />
      <circle cx="7" cy="18.5" r="1.75" />
      <circle cx="17" cy="18.5" r="1.75" />
    </Base>
  );
}

export function WalletIcon({ className }: IconProps) {
  return (
    <Base className={className}>
      <rect x="3" y="6" width="18" height="13" rx="2.5" />
      <path d="M3 9.5h18M16 14.5h2" />
    </Base>
  );
}

/** WhatsApp channel: speech bubble carrying a phone handset. */
export function WhatsAppIcon({ className }: IconProps) {
  return (
    <Base className={className}>
      <path d="M20.5 11.7a8.5 8.5 0 0 1-12.6 7.5l-4.4 1.3 1.3-4.4a8.5 8.5 0 1 1 15.7-4.4Z" />
      <path d="M9.2 7.9c.2-.4.6-.5 1-.3l.9 1.4c.2.3.2.6 0 .9l-.6.7c.6 1.3 1.6 2.3 2.9 2.9l.7-.6c.3-.2.6-.2.9 0l1.4.9c.3.3.3.7.1 1-.4.7-1.2 1.1-2 1-3.3-.5-5.9-3.1-6.4-6.4-.1-.5 0-1 .1-1.5Z" />
    </Base>
  );
}

/** Lightbulb: "try a sample order" suggestion. */
export function SampleIcon({ className }: IconProps) {
  return (
    <Base className={className}>
      <path d="M9 18h6M10 21h4" />
      <path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" />
    </Base>
  );
}
