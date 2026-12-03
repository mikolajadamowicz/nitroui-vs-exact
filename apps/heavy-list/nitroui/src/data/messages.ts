import type { ImageLoader } from 'nitro-ui-renderer/hybrids'
import file from './messages.json'
import { IMAGES } from './images'

export type RunStyle = 'bold' | 'italic' | 'code' | 'link' | 'mention' | 'tag'
export type Run = { t: string; s?: RunStyle }
export type Photo = { src: string; w: number; h: number }
export type LinkCard = { thumb: string; title: string; description: string; site: string }
export type Quote = { id: string; author: string; excerpt: string }
export type Reaction = { emoji: string; count: number }
export type Message = {
  id: string
  index: number
  author: string
  avatar: string
  minutesAgo: number
  paragraphs: Run[][]
  photos?: Photo[]
  link?: LinkCard
  quote?: Quote
  reactions?: Reaction[]
}

/** The 10,000 messages, oldest first, from the JS bundle (messages.json is copied in by prepare.sh). */
export const MESSAGES: readonly Message[] = (file as { version: number; messages: Message[] }).messages

export function image(name: string): ImageLoader {
  const loader = IMAGES[name]
  if (loader === undefined) throw new Error(`Unknown image ${name}`)
  return loader
}

/** "3m ago" / "2h ago" / "4d ago". Static: live mode is not implemented in this port. */
export function relativeTime(minutesAgo: number): string {
  if (minutesAgo < 60) return `${Math.floor(minutesAgo)}m ago`
  if (minutesAgo < 60 * 24) return `${Math.floor(minutesAgo / 60)}h ago`
  return `${Math.floor(minutesAgo / (60 * 24))}d ago`
}
