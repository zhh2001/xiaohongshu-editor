export const MAX_IMAGES = 18
export const MAX_FILE_SIZE = 20 * 1024 * 1024 // 20MB
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const ASPECT_RATIOS = [
  { value: '3:4' as const, label: '3:4（小红书推荐）' },
  { value: '1:1' as const, label: '1:1' },
  { value: '4:3' as const, label: '4:3' },
  { value: '9:16' as const, label: '9:16' },
]
export const GENERATE_COUNT_OPTIONS = [1, 2, 4]
export const DEFAULT_GENERATE_COUNT = 2
