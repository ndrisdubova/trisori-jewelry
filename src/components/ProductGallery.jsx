import { Play } from 'lucide-react';
import MediaImg, { MediaVideo } from './MediaImg.jsx';
import { productMedia } from '../lib/media.js';
import { useI18n } from '../i18n/index.jsx';

// A piece's photos and video, with thumbnails to switch between them.
const galleryItems = (product) => productMedia(product);

export default function ProductGallery({ product, selected, onSelect, mainRef }) {
  const { t } = useI18n();
  const items = galleryItems(product);
  const index = Math.min(selected, items.length - 1);
  const current = items[index];

  return (
    <div className="product__gallery">
      <div className="product__media">
        {current.type === 'video' ? (
          <MediaVideo
            ref={mainRef}
            src={current.src}
            className="product__video"
            controls
            playsInline
            preload="metadata"
            aria-label={t('Video of the {piece}', { piece: product.name })}
          />
        ) : (
          <MediaImg
            ref={mainRef}
            src={current.src.replace('w=1000', 'w=1400')}
            alt={index === items.findIndex((i) => i.type === 'image') ? product.name : t('{piece}, photo {n}', { piece: product.name, n: index + 1 })}
          />
        )}
      </div>

      {items.length > 1 ? (
        <div className="gallery-thumbs" role="tablist" aria-label={t('Photos and video')}>
          {items.map((item, i) => (
            <button
              key={`${item.type}-${item.src}-${i}`}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={
                item.type === 'video' ? t('Video') : t('Photo {n}', { n: i + 1 })
              }
              className={`gallery-thumb ${i === index ? 'is-active' : ''}`}
              onClick={() => onSelect(i)}
            >
              {item.type === 'video' ? (
                <>
                  <MediaVideo src={item.src} muted playsInline preload="metadata" tabIndex={-1} />
                  <span className="gallery-thumb__play">
                    <Play size={14} fill="currentColor" />
                  </span>
                </>
              ) : (
                <MediaImg src={item.src.replace(/w=\d+/, 'w=200')} alt="" />
              )}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
