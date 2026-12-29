import { getProduct } from '../lib/catalog.js';
import { useMediaSrc } from '../lib/media.js';

export default function ItemThumb({ productId, image, width = 200 }) {
  const product = getProduct(productId);
  const src = useMediaSrc(image ?? product?.image);
  return src ? <img src={src.replace(/w=\d+/, `w=${width}`)} alt="" /> : null;
}
