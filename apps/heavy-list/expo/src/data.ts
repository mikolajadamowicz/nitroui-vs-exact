// The heavy-list data (apps/heavy-list/SPEC.md), shared by the iOS (@expo/ui) and Android (FlashList) screens.
import { Dimensions } from 'react-native';

import file from '../assets/data/messages.json';

export type RunStyle = 'bold' | 'italic' | 'code' | 'link' | 'mention' | 'tag';
export type Run = { t: string; s?: RunStyle };
export type Photo = { src: string; w: number; h: number };
export type LinkCard = { thumb: string; title: string; description: string; site: string };
export type Quote = { id: string; author: string; excerpt: string };
export type Reaction = { emoji: string; count: number };
export type Message = {
  id: string;
  index: number;
  author: string;
  avatar: string;
  minutesAgo: number;
  paragraphs: Run[][];
  photos?: Photo[];
  link?: LinkCard;
  quote?: Quote;
  reactions?: Reaction[];
};

/** The 10,000 messages, oldest first. Metro inlines the JSON into the Hermes bundle. */
export const MESSAGES = (file as { version: number; messages: Message[] }).messages;
export const keyExtractor = (m: Message) => m.id;

export const HAIRLINE = '#E5E5EA';
export const SECONDARY = '#8E8E93';
export const QUOTE_BAR = '#C7C7CC';
export const FILL = '#F2F2F7';
export const LABEL2 = '#3C3C43';
export const CARD_BORDER = '#D1D1D6';
export const LINK_BLUE = '#007AFF';
export const TAG_PURPLE = '#5856D6';

// Content column = screen - row padding (16 + 16) - avatar (40) - gap (12).
export const CONTENT_WIDTH = Dimensions.get('window').width - 16 - 40 - 12 - 16;

/** "3m ago" / "2h ago" / "4d ago". Static: live mode is not implemented in this port. */
export function relativeTime(minutesAgo: number): string {
  if (minutesAgo < 60) return `${Math.floor(minutesAgo)}m ago`;
  if (minutesAgo < 60 * 24) return `${Math.floor(minutesAgo / 60)}h ago`;
  return `${Math.floor(minutesAgo / (60 * 24))}d ago`;
}

/** Photo frames in points, the same formulas as Exact's SwiftUI baseline and the @expo/ui port. */
export function photoFrames(photos: Photo[], width = CONTENT_WIDTH) {
  if (photos.length === 1) {
    const p = photos[0];
    return { kind: 1 as const, w: width, h: Math.min((width * p.h) / p.w, 320) };
  }
  if (photos.length === 3) {
    const small = (width - 4) / 3;
    const big = width - 4 - small;
    return { kind: 3 as const, big, small, smallH: (big - 4) / 2 };
  }
  return { kind: photos.length as 2 | 4, s: (width - 4) / 2 };
}
