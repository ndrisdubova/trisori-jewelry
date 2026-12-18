import Img from './Img.jsx';
import { useMediaSrc } from '../lib/media.js';

// A product photo that may be a link or a file uploaded in the admin.
export default function MediaImg({ src, ...props }) {
  const url = useMediaSrc(src);
  if (!url) return <span className={`media-placeholder ${props.className ?? ''}`} aria-hidden="true" />;
  return <Img key={url} src={url} {...props} />;
}

// The same for a product video.
export function MediaVideo({ src, ...props }) {
  const url = useMediaSrc(src);
  if (!url) return <span className={`media-placeholder ${props.className ?? ''}`} aria-hidden="true" />;
  return <video key={url} src={url} {...props} />;
}
