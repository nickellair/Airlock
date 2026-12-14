import Svg, { Circle, Path, Rect } from "react-native-svg";
import { colors } from "@/theme";

/**
 * The Acme icon set, ported 1:1 from
 * prototype/src/components/mobile/icons.tsx.
 *
 * Hand-drawn rather than taken from a library: these are Lucide-*styled* but
 * not Lucide glyphs (ShopIcon is a house, CartIcon has 1.4r wheels), so
 * swapping in a family would change the approved design. A font-based icon
 * set also cannot hold a crisp 2px round-cap stroke at the 11px the header
 * map-pin uses, and @expo/vector-icons is no longer bundled with expo in SDK
 * 57, so it would be a real new dependency shipping 1-3MB of icon font.
 *
 * THE ONE REAL DIFFERENCE FROM THE WEB ORIGINAL: React Native has no
 * `currentColor`, so colour cannot be inherited from a parent's text style.
 * Every icon takes an explicit `color`, defaulting to the body ink.
 */
export interface IconProps {
  size?: number;
  color?: string;
}

function useBase(size: number, color: string, strokeWidth = 2) {
  return {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: color,
    strokeWidth,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };
}

// --- Tab bar ---------------------------------------------------------------

export const ShopIcon = ({ size = 21, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color)}>
    <Path d="M3 10l9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
  </Svg>
);

export const OrdersIcon = ({ size = 21, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color)}>
    <Path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
    <Rect x="9" y="3" width="6" height="4" rx="1" />
  </Svg>
);

export const UserIcon = ({ size = 21, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color)}>
    <Circle cx="12" cy="8" r="4" />
    <Path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1" />
  </Svg>
);

export const CartIcon = ({ size = 21, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color)}>
    <Circle cx="9" cy="20" r="1.4" />
    <Circle cx="18" cy="20" r="1.4" />
    <Path d="M2.5 3h2.2l2.1 12.4a1.6 1.6 0 0 0 1.6 1.3h8.6a1.6 1.6 0 0 0 1.57-1.27L21.5 7H6" />
  </Svg>
);

/**
 * A heart, for favourites. Outline when not saved, filled when saved: the
 * fill is the state, so it reads the same to someone who cannot tell the
 * two colours apart. Used on the tab bar outline-only, like its neighbours.
 */
export const HeartIcon = ({
  size = 21,
  color = colors.ink,
  filled = false,
}: IconProps & { filled?: boolean }) => (
  <Svg {...useBase(size, color)} fill={filled ? color : "none"}>
    <Path d="M12 20.5s-7.5-4.6-9.3-9.4C1.5 7.9 3.6 4.5 7 4.5c2 0 3.6 1.1 5 3 1.4-1.9 3-3 5-3 3.4 0 5.5 3.4 4.3 6.6-1.8 4.8-9.3 9.4-9.3 9.4z" />
  </Svg>
);

// --- Actions ---------------------------------------------------------------

export const TrashIcon = ({ size = 16, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color)}>
    <Path d="M3 6h18" />
    <Path d="M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2" />
    <Path d="M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14" />
  </Svg>
);

export const SearchIcon = ({ size = 18, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color)}>
    <Circle cx="11" cy="11" r="7" />
    <Path d="m21 21-4.3-4.3" />
  </Svg>
);

export const BellIcon = ({ size = 18, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color)}>
    <Path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
    <Path d="M13.7 21a2 2 0 0 1-3.4 0" />
  </Svg>
);

/** The "fixed price" padlock. Thicker stroke because it renders at 9-12px. */
export const LockIcon = ({ size = 12, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color, 2.2)}>
    <Rect x="4" y="11" width="16" height="9" rx="2" />
    <Path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </Svg>
);

export const CheckIcon = ({ size = 24, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color, 2.5)}>
    <Path d="M20 6 9 17l-5-5" />
  </Svg>
);

export const ChevronRight = ({ size = 18, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color)}>
    <Path d="m9 18 6-6-6-6" />
  </Svg>
);

export const ArrowLeft = ({ size = 20, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color)}>
    <Path d="M19 12H5" />
    <Path d="m12 19-7-7 7-7" />
  </Svg>
);

export const ArrowRight = ({ size = 18, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color)}>
    <Path d="M5 12h14" />
    <Path d="m12 5 7 7-7 7" />
  </Svg>
);

export const PlusIcon = ({ size = 18, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color, 2.4)}>
    <Path d="M12 5v14M5 12h14" />
  </Svg>
);

export const MinusIcon = ({ size = 18, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color, 2.4)}>
    <Path d="M5 12h14" />
  </Svg>
);

export const XIcon = ({ size = 16, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color, 2.2)}>
    <Path d="M18 6 6 18M6 6l12 12" />
  </Svg>
);

export const TagIcon = ({ size = 16, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color)}>
    <Path d="M20.59 13.41 13.42 20.6a2 2 0 0 1-2.83 0L3 13V3h10l7.59 7.59a2 2 0 0 1 0 2.82Z" />
    <Circle cx="7.5" cy="7.5" r="1.5" />
  </Svg>
);

export const MapPinIcon = ({ size = 16, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color)}>
    <Path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
    <Circle cx="12" cy="10" r="3" />
  </Svg>
);

export const MessageIcon = ({ size = 16, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color)}>
    <Path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
  </Svg>
);

/**
 * WhatsApp's shape, a speech bubble with a handset inside, in the same
 * stroke as the rest of the set rather than its filled logo. The row's kind
 * has to read before its label does, and this is the shape people look for.
 */
export const WhatsAppIcon = ({ size = 16, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color)}>
    <Path d="M3 21l1.6-4.7A9 9 0 1 1 7.9 19.6Z" />
    <Path d="M9 8.6c0 3.3 3 6.4 6.4 6.4l1-1.4-2-1-.9.8a5 5 0 0 1-2.9-2.9l.8-.9-1-2Z" />
  </Svg>
);

export const PhoneCallIcon = ({ size = 16, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color)}>
    <Path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92Z" />
  </Svg>
);

export const GridIcon = ({ size = 18, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color)}>
    <Rect x="3" y="3" width="7" height="7" rx="1.5" />
    <Rect x="14" y="3" width="7" height="7" rx="1.5" />
    <Rect x="3" y="14" width="7" height="7" rx="1.5" />
    <Rect x="14" y="14" width="7" height="7" rx="1.5" />
  </Svg>
);

export const BoxIcon = ({ size = 18, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color)}>
    <Path d="M21 8 12 3 3 8v8l9 5 9-5z" />
    <Path d="M3 8l9 5 9-5" />
    <Path d="M12 13v8" />
  </Svg>
);

export const UsersIcon = ({ size = 18, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color)}>
    <Circle cx="9" cy="8" r="3.4" />
    <Path d="M3.5 20a5.5 5.5 0 0 1 11 0" />
    <Path d="M16 5.2a3.4 3.4 0 0 1 0 6.4" />
    <Path d="M17.5 14.2A5.5 5.5 0 0 1 20.5 20" />
  </Svg>
);

export const ShieldIcon = ({ size = 18, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color)}>
    <Path d="M12 3 5 6v5c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6z" />
    <Path d="m9.2 12 1.9 1.9 3.7-3.8" />
  </Svg>
);

export const EditIcon = ({ size = 16, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color)}>
    <Path d="M12 20h9" />
    <Path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
  </Svg>
);

export const MailIcon = ({ size = 16, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color)}>
    <Rect x="3" y="5" width="18" height="14" rx="2" />
    <Path d="m3 7 9 6 9-6" />
  </Svg>
);

export const ClockIcon = ({ size = 16, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color)}>
    <Circle cx="12" cy="12" r="9" />
    <Path d="M12 7v5l3 2" />
  </Svg>
);

export const LogOutIcon = ({ size = 16, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color)}>
    <Path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <Path d="m16 17 5-5-5-5" />
    <Path d="M21 12H9" />
  </Svg>
);

/** The Acme Assistant mark. Finer stroke, by design. */
export const SparklesIcon = ({ size = 18, color = colors.ink }: IconProps) => (
  <Svg {...useBase(size, color, 1.8)}>
    <Path d="M12 3 13.2 8.8 19 10l-5.8 1.2L12 17l-1.2-5.8L5 10l5.8-1.2z" />
    <Path d="M5 3.5 5.6 6 8 6.6 5.6 7.2 5 9.5 4.4 7.2 2 6.6l2.4-.6z" />
    <Path d="M19 15.5 19.6 17.8 22 18.4l-2.4.6-.6 2.3-.6-2.3-2.4-.6 2.4-.6z" />
  </Svg>
);
