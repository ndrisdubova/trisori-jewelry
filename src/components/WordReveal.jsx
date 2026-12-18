import Reveal from './Reveal.jsx';

// A headline that appears word by word as it scrolls into view.
// `lead` is shown in full colour, `rest` in the muted colour.
export default function WordReveal({ as = 'h2', lead, rest, className = '' }) {
  const leadWords = lead.split(' ');
  const words = (text, muted, offset) =>
    text.split(' ').map((word, n) => {
      const index = offset + n;
      return (
        <span key={index} className={`word ${muted ? 'muted' : ''}`} style={{ '--w': index }}>
          {word}{' '}
        </span>
      );
    });
  return (
    <Reveal as={as} className={`reveal--words ${className}`} aria-label={`${lead} ${rest}`}>
      <span aria-hidden="true">
        {words(lead, false, 0)}
        {words(rest, true, leadWords.length)}
      </span>
    </Reveal>
  );
}
