import { useState } from 'react';
import { ImagePlus, Link2, Star, Trash2, Video } from 'lucide-react';
import MediaImg, { MediaVideo } from '../components/MediaImg.jsx';
import { MAX_EXTRA_PHOTOS, MAX_VIDEO_MB, checkVideo, saveMedia, shrinkPhoto } from '../lib/media.js';

const MAX_PHOTOS = 1 + MAX_EXTRA_PHOTOS;
const isLink = (v) => /^https?:\/\/\S+\.\S+/i.test(v.trim());

// Photos (the first is the main photo and is required) and an optional video for a product.
export default function MediaEditor({ photos, video, onChange, error }) {
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const [photoLink, setPhotoLink] = useState('');
  const [videoLink, setVideoLink] = useState('');

  const setPhotos = (next) => onChange({ photos: next, video });
  const room = MAX_PHOTOS - photos.length;

  const addPhotos = async (e) => {
    const files = [...(e.target.files ?? [])];
    e.target.value = '';
    if (!files.length) return;
    setMessage('');
    const take = files.slice(0, room);
    setBusy('photos');
    const added = [];
    try {
      for (const file of take) added.push(await saveMedia(await shrinkPhoto(file)));
      if (files.length > take.length) {
        setMessage(`Up to ${MAX_PHOTOS} photos: ${files.length - take.length} not added.`);
      }
    } catch (err) {
      setMessage(err.message);
    } finally {
      if (added.length) setPhotos([...photos, ...added]);
      setBusy('');
    }
  };

  const addPhotoLink = () => {
    if (!isLink(photoLink)) {
      setMessage('Paste a full link starting with https://');
      return;
    }
    setMessage('');
    setPhotos([...photos, photoLink.trim()]);
    setPhotoLink('');
  };

  const addVideo = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setMessage('');
    setBusy('video');
    try {
      checkVideo(file);
      onChange({ photos, video: await saveMedia(file) });
    } catch (err) {
      setMessage(err.message);
    } finally {
      setBusy('');
    }
  };

  const addVideoLink = () => {
    if (!isLink(videoLink)) {
      setMessage('Paste a full video link starting with https:// (a direct link to an .mp4 file).');
      return;
    }
    setMessage('');
    onChange({ photos, video: videoLink.trim() });
    setVideoLink('');
  };

  const makeMain = (i) => setPhotos([photos[i], ...photos.filter((_, j) => j !== i)]);
  const removePhoto = (i) => setPhotos(photos.filter((_, j) => j !== i));

  return (
    <div className="a-card a-media">
      <div>
        <h2 className="a-card__title">Photos & video</h2>
        <p className="a-muted a-small">
          1 photo is required: the first is the main photo. Add up to {MAX_EXTRA_PHOTOS} more and 1 video
          (optional).
        </p>
      </div>

      <div className="a-media__grid">
        {Array.from({ length: MAX_PHOTOS }, (_, i) => {
          const src = photos[i];
          if (src) {
            return (
              <div key={`${src}-${i}`} className="a-media__slot is-filled">
                <MediaImg src={src.replace(/w=\d+/, 'w=300')} alt={i === 0 ? 'Main photo' : `Photo ${i + 1}`} />
                {i === 0 ? <span className="a-media__main">Main</span> : null}
                <div className="a-media__actions">
                  {i > 0 ? (
                    <button type="button" onClick={() => makeMain(i)} aria-label={`Make photo ${i + 1} the main photo`} title="Make main photo">
                      <Star size={14} />
                    </button>
                  ) : null}
                  <button type="button" onClick={() => removePhoto(i)} aria-label={`Remove photo ${i + 1}`} title="Remove">
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          }
          // Only the next empty slot takes uploads; the rest show what's left.
          if (i === photos.length) {
            return (
              <label key={i} className={`a-media__slot a-media__add ${error && i === 0 ? 'has-error' : ''}`}>
                <ImagePlus size={20} />
                <span>{busy === 'photos' ? 'Adding…' : i === 0 ? 'Main photo' : 'Add photos'}</span>
                <input
                  name={i === 0 ? 'photos' : undefined}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={addPhotos}
                  disabled={Boolean(busy)}
                  className="visually-hidden"
                />
              </label>
            );
          }
          return <div key={i} className="a-media__slot a-media__empty" aria-hidden="true" />;
        })}
      </div>

      {room > 0 ? (
        <div className="a-media__link">
          <Link2 size={16} />
          <input
            value={photoLink}
            onChange={(e) => setPhotoLink(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addPhotoLink())}
            placeholder="Or paste a photo link"
            aria-label="Photo link"
          />
          <button type="button" className="a-btn a-btn--small" onClick={addPhotoLink} disabled={!photoLink.trim()}>
            Add
          </button>
        </div>
      ) : null}

      <div className="a-media__video">
        <span className="a-field__label">Video (optional)</span>
        {video ? (
          <div className="a-media__video-box">
            <MediaVideo src={video} controls playsInline preload="metadata" />
            <button type="button" className="a-btn a-btn--small a-btn--danger-text" onClick={() => onChange({ photos, video: '' })}>
              <Trash2 size={14} /> Remove video
            </button>
          </div>
        ) : (
          <>
            <label className="a-btn a-btn--block a-upload">
              <Video size={16} /> {busy === 'video' ? 'Adding video…' : 'Upload video'}
              <input type="file" accept="video/*" onChange={addVideo} disabled={Boolean(busy)} className="visually-hidden" />
            </label>
            <div className="a-media__link">
              <Link2 size={16} />
              <input
                value={videoLink}
                onChange={(e) => setVideoLink(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addVideoLink())}
                placeholder="Or paste a video link (.mp4)"
                aria-label="Video link"
              />
              <button type="button" className="a-btn a-btn--small" onClick={addVideoLink} disabled={!videoLink.trim()}>
                Add
              </button>
            </div>
            <span className="a-field__hint">MP4, MOV or WebM, up to {MAX_VIDEO_MB} MB.</span>
          </>
        )}
      </div>

      {error || message ? <p className="a-field__error">{error || message}</p> : null}
    </div>
  );
}
