/**
 * The icons the admin panel uses, ported from the prototype.
 *
 * Hand-rolled inline SVG rather than an icon package: they are they are
 * all one line of paths, and they inherit `currentColor` so they follow the
 * token colours automatically.
 *
 * Icons are decorative. Each is `aria-hidden`, so the surrounding control must
 * carry its own accessible name (`aria-label` or visible text).
 */

type IconProps = { className?: string; size?: number };

const base = (size: number) =>
  ({
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
    "aria-hidden": true,
    focusable: false,
  }) as const;

export const GridIcon = ({ className, size = 18 }: IconProps) => (
  <svg {...base(size)} className={className}>
    <rect x="3" y="3" width="7" height="7" rx="1.5" />
    <rect x="14" y="3" width="7" height="7" rx="1.5" />
    <rect x="3" y="14" width="7" height="7" rx="1.5" />
    <rect x="14" y="14" width="7" height="7" rx="1.5" />
  </svg>
);

export const OrdersIcon = ({ className, size = 18 }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
    <rect x="9" y="3" width="6" height="4" rx="1" />
  </svg>
);

export const UsersIcon = ({ className, size = 18 }: IconProps) => (
  <svg {...base(size)} className={className}>
    <circle cx="9" cy="8" r="3.4" />
    <path d="M3.5 20a5.5 5.5 0 0 1 11 0" />
    <path d="M16 5.2a3.4 3.4 0 0 1 0 6.4" />
    <path d="M17.5 14.2A5.5 5.5 0 0 1 20.5 20" />
  </svg>
);

export const UserIcon = ({ className, size = 18 }: IconProps) => (
  <svg {...base(size)} className={className}>
    <circle cx="12" cy="8" r="3.4" />
    <path d="M6.5 20a5.5 5.5 0 0 1 11 0" />
  </svg>
);

export const BoxIcon = ({ className, size = 18 }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M21 8 12 3 3 8v8l9 5 9-5z" />
    <path d="M3 8l9 5 9-5" />
    <path d="M12 13v8" />
  </svg>
);

export const ShieldIcon = ({ className, size = 18 }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M12 3 5 6v5c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6z" />
    <path d="m9.2 12 1.9 1.9 3.7-3.8" />
  </svg>
);

export const LogOutIcon = ({ className, size = 16 }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <path d="m16 17 5-5-5-5" />
    <path d="M21 12H9" />
  </svg>
);

export const SearchIcon = ({ className, size = 18 }: IconProps) => (
  <svg {...base(size)} className={className}>
    <circle cx="11" cy="11" r="7" />
    <path d="m21 21-4.3-4.3" />
  </svg>
);

export const PlusIcon = ({ className, size = 18 }: IconProps) => (
  <svg {...base(size)} className={className} strokeWidth={2.4}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const TrashIcon = ({ className, size = 16 }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M3 6h18" />
    <path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
    <path d="M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14" />
  </svg>
);

export const XIcon = ({ className, size = 16 }: IconProps) => (
  <svg {...base(size)} className={className} strokeWidth={2.2}>
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
);

export const CheckIcon = ({ className, size = 18 }: IconProps) => (
  <svg {...base(size)} className={className} strokeWidth={2.5}>
    <path d="M20 6 9 17l-5-5" />
  </svg>
);

export const CopyIcon = ({ className, size = 16 }: IconProps) => (
  <svg {...base(size)} className={className}>
    <rect x="8" y="8" width="14" height="14" rx="2" />
    <path d="M4 16a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2" />
  </svg>
);

export const EditIcon = ({ className, size = 16 }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M12 20h9" />
    <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
  </svg>
);

export const MapPinIcon = ({ className, size = 16 }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
);

export const ArrowLeftIcon = ({ className, size = 18 }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M19 12H5" />
    <path d="m12 19-7-7 7-7" />
  </svg>
);

export const ArrowRightIcon = ({ className, size = 18 }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M5 12h14" />
    <path d="m12 5 7 7-7 7" />
  </svg>
);

/* --- import and export ---------------------------------------------------
 * The spec's one flow, used everywhere: a file goes up, a file comes down,
 * and a list of past runs says what happened.
 */

export const UploadIcon = ({ className, size = 18 }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <path d="M7 9l5-5 5 5" />
    <path d="M12 4v12" />
  </svg>
);

export const DownloadIcon = ({ className, size = 18 }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <path d="M7 11l5 5 5-5" />
    <path d="M12 4v12" />
  </svg>
);

export const FileIcon = ({ className, size = 18 }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5" />
  </svg>
);

export const ImageIcon = ({ className, size = 18 }: IconProps) => (
  <svg {...base(size)} className={className}>
    <rect x="3" y="3" width="18" height="18" rx="2" />
    <circle cx="8.5" cy="8.5" r="1.5" />
    <path d="M21 15l-5-5L5 21" />
  </svg>
);

export const AlertIcon = ({ className, size = 18 }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
    <path d="M12 9v4" />
    <path d="M12 17h.01" />
  </svg>
);

export const InfoIcon = ({ className, size = 18 }: IconProps) => (
  <svg {...base(size)} className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 11v5" />
    <path d="M12 8h.01" />
  </svg>
);

export const ClockIcon = ({ className, size = 18 }: IconProps) => (
  <svg {...base(size)} className={className}>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);

export const ChevronDownIcon = ({ className, size = 18 }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="m6 9 6 6 6-6" />
  </svg>
);

export const ChevronUpIcon = ({ className, size = 18 }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="m18 15-6-6-6 6" />
  </svg>
);

export const PhoneIcon = ({ className, size = 18 }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z" />
  </svg>
);

export const MailIcon = ({ className, size = 18 }: IconProps) => (
  <svg {...base(size)} className={className}>
    <rect x="2" y="4" width="20" height="16" rx="2" />
    <path d="m22 7-10 6L2 7" />
  </svg>
);

/**
 * A speech bubble with a handset inside, drawn in the same stroke as the
 * rest of the set. Recognisably WhatsApp's shape without its filled logo,
 * which would sit oddly among outline icons.
 */
export const WhatsAppIcon = ({ className, size = 18 }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M3 21l1.6-4.7A9 9 0 1 1 7.9 19.6Z" />
    <path d="M9 8.6c0 3.3 3 6.4 6.4 6.4l1-1.4-2-1-.9.8a5 5 0 0 1-2.9-2.9l.8-.9-1-2Z" />
  </svg>
);

export const CropIcon = ({ className, size = 18 }: IconProps) => (
  <svg {...base(size)} className={className}>
    <path d="M6 2v14a2 2 0 0 0 2 2h14" />
    <path d="M18 22V8a2 2 0 0 0-2-2H2" />
  </svg>
);
