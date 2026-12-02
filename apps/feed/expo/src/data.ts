import type { ImageSourcePropType } from 'react-native';

export type Item = {
  id: string;
  index: number;
  title: string;
  subtitle: string;
  body: string;
  avatar: string;
  likes: number;
};

// Loaded from the JS bundle by app code (SPEC "Data"): Metro inlines the JSON into the bundle.
export const ITEMS: Item[] = require('../assets/data/items-1k.json');

// Static map so Metro bundles the 16 PNGs as packaged assets.
export const AVATARS: Record<string, ImageSourcePropType> = {
  'avatar-00.png': require('../assets/avatars/avatar-00.png'),
  'avatar-01.png': require('../assets/avatars/avatar-01.png'),
  'avatar-02.png': require('../assets/avatars/avatar-02.png'),
  'avatar-03.png': require('../assets/avatars/avatar-03.png'),
  'avatar-04.png': require('../assets/avatars/avatar-04.png'),
  'avatar-05.png': require('../assets/avatars/avatar-05.png'),
  'avatar-06.png': require('../assets/avatars/avatar-06.png'),
  'avatar-07.png': require('../assets/avatars/avatar-07.png'),
  'avatar-08.png': require('../assets/avatars/avatar-08.png'),
  'avatar-09.png': require('../assets/avatars/avatar-09.png'),
  'avatar-10.png': require('../assets/avatars/avatar-10.png'),
  'avatar-11.png': require('../assets/avatars/avatar-11.png'),
  'avatar-12.png': require('../assets/avatars/avatar-12.png'),
  'avatar-13.png': require('../assets/avatars/avatar-13.png'),
  'avatar-14.png': require('../assets/avatars/avatar-14.png'),
  'avatar-15.png': require('../assets/avatars/avatar-15.png'),
};
