import { initials } from '../lib/format.js';

// Round profile picture, falling back to gold initials when there is no photo.
export default function Avatar({ name, photo, size = 40, className = '' }) {
  const style = { width: size, height: size, fontSize: size * 0.38 };
  return photo ? (
    <img src={photo} alt="" className={`avatar ${className}`} style={style} />
  ) : (
    <span className={`avatar avatar--initials ${className}`} style={style} aria-hidden="true">
      {initials(name)}
    </span>
  );
}
