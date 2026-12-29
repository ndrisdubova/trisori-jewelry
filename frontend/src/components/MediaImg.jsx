import Img from './Img.jsx';
import { useMediaSrc } from '../lib/media.js';

export default function MediaImg({ src, ...props }) {
  const url = useMediaSrc(src);
  if (!url) return <span className={`media-placeholder ${props.className ?? ''}`} aria-hidden="true" />;
  return <Img key={url} src={url} {...props} />;
}

export function MediaVideo({ src, ...props }) {
  const url = useMediaSrc(src);
  if (!url) return <span className={`media-placeholder ${props.className ?? ''}`} aria-hidden="true" />;
  return <video key={url} src={url} {...props} />;
}
