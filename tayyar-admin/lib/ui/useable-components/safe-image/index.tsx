import NextImage, { ImageProps } from 'next/image';

const DIRECT_IMAGE_HOSTS = new Set(
  [
    process.env.NEXT_PUBLIC_MEDIA_HOSTNAME,
    ...(process.env.NEXT_PUBLIC_DIRECT_IMAGE_HOSTS?.split(',') ?? []),
  ]
    .map((host) => host?.trim())
    .filter((host): host is string => Boolean(host))
);

function shouldBypassOptimization(src: ImageProps['src']) {
  if (typeof src !== 'string') return false;
  if (src.startsWith('blob:') || src.startsWith('data:')) return true;

  try {
    const { hostname, protocol } = new URL(src);
    return protocol === 'https:' && DIRECT_IMAGE_HOSTS.has(hostname);
  } catch {
    return false;
  }
}

export default function Image(props: ImageProps) {
  const safeSrc =
    typeof props.src === 'string' && props.src.trim() === ''
      ? '/favicon.png'
      : props.src;

  return (
    <NextImage
      {...props}
      src={safeSrc}
      alt={props.alt || 'Tayyar image'}
      unoptimized={props.unoptimized ?? shouldBypassOptimization(safeSrc)}
    />
  );
}