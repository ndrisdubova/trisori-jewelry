import { getProduct } from '../lib/catalog.js';
import { useMediaSrc } from '../lib/media.js';

// A small picture of a bag or order line: the piece's photo. (Personalized pieces show the
// customer's words in their font next to it, see Engraving.)
export default function ItemThumb({ productId, image, width = 200 }) {
  const product = getProduct(productId);
  const src = useMediaSrc(image ?? product?.image);
  return src ? <img src={src.replace(/w=\d+/, `w=${width}`)} alt="" /> : null;
}
