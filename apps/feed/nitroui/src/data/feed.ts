import type { ImageLoader } from 'nitro-ui-renderer/hybrids'
import rawItems from './items-1k.json'
import avatar00 from '../assets/avatars/avatar-00.png'
import avatar01 from '../assets/avatars/avatar-01.png'
import avatar02 from '../assets/avatars/avatar-02.png'
import avatar03 from '../assets/avatars/avatar-03.png'
import avatar04 from '../assets/avatars/avatar-04.png'
import avatar05 from '../assets/avatars/avatar-05.png'
import avatar06 from '../assets/avatars/avatar-06.png'
import avatar07 from '../assets/avatars/avatar-07.png'
import avatar08 from '../assets/avatars/avatar-08.png'
import avatar09 from '../assets/avatars/avatar-09.png'
import avatar10 from '../assets/avatars/avatar-10.png'
import avatar11 from '../assets/avatars/avatar-11.png'
import avatar12 from '../assets/avatars/avatar-12.png'
import avatar13 from '../assets/avatars/avatar-13.png'
import avatar14 from '../assets/avatars/avatar-14.png'
import avatar15 from '../assets/avatars/avatar-15.png'

export interface FeedItem {
  id: string
  index: number
  title: string
  subtitle: string
  body: string
  avatar: string
  likes: number
}

/** The 1,000 feed items, loaded from the JS bundle. */
export const feedItems: readonly FeedItem[] = rawItems

const avatars: Record<string, ImageLoader> = {
  'avatar-00.png': avatar00,
  'avatar-01.png': avatar01,
  'avatar-02.png': avatar02,
  'avatar-03.png': avatar03,
  'avatar-04.png': avatar04,
  'avatar-05.png': avatar05,
  'avatar-06.png': avatar06,
  'avatar-07.png': avatar07,
  'avatar-08.png': avatar08,
  'avatar-09.png': avatar09,
  'avatar-10.png': avatar10,
  'avatar-11.png': avatar11,
  'avatar-12.png': avatar12,
  'avatar-13.png': avatar13,
  'avatar-14.png': avatar14,
  'avatar-15.png': avatar15,
}

export function avatarImage(name: string): ImageLoader {
  const image = avatars[name]
  if (image === undefined) throw new Error(`Unknown avatar ${name}`)
  return image
}
