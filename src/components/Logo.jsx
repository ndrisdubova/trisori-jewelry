// The Trisori Jewelry logo (files in public/brand).
//   variant  'lockup': the shield beside the lettering, for headers
//            'full':   the shield above the lettering, as designed
//   tone     'dark' for light backgrounds, 'light' (white instead of charcoal) for dark ones
// Inside a link that has its own label, pass decorative so screen readers don't read it twice.
const SIZES = {
  logo: [529, 553],
  mark: [311, 386],
  wordmark: [529, 146],
};

function Part({ name, tone, alt }) {
  const [width, height] = SIZES[name];
  return (
    <img
      className={`logo__${name}`}
      src={`/brand/${name}-${tone}.png`}
      width={width}
      height={height}
      alt={alt}
      decoding="async"
    />
  );
}

export default function Logo({ variant = 'lockup', tone = 'dark', decorative = false, className = '' }) {
  const alt = decorative ? '' : 'Trisori Jewelry';
  if (variant === 'full') {
    return (
      <span className={`logo logo--full ${className}`}>
        <Part name="logo" tone={tone} alt={alt} />
      </span>
    );
  }
  return (
    <span className={`logo logo--lockup ${className}`}>
      <Part name="mark" tone={tone} alt="" />
      <Part name="wordmark" tone={tone} alt={alt} />
    </span>
  );
}
