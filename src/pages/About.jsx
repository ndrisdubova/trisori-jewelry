import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import Img from '../components/Img.jsx';
import Reveal from '../components/Reveal.jsx';
import { IMAGES } from '../data/products.js';
import useTitle from '../lib/useTitle.js';
import { useI18n } from '../i18n/index.jsx';

const STEPS = [
  {
    n: '01',
    title: 'Design',
    text: 'Every piece starts as a sketch, refined until nothing feels unnecessary.',
  },
  {
    n: '02',
    title: 'Select',
    text: 'We work only in gold and sterling silver, chosen for their colour and finish.',
  },
  {
    n: '03',
    title: 'Craft',
    text: 'Our jewelers set, finish and polish every piece by hand.',
  },
  {
    n: '04',
    title: 'Present',
    text: 'Checked one final time, then wrapped in our signature box.',
  },
];

export default function About() {
  const { t } = useI18n();
  useTitle('Our story');
  return (
    <>
      <section className="section section--page">
        <div className="container">
          <header className="page-head page-head--center">
            <p className="eyebrow">{t('Our story')}</p>
            <h1 className="h1 h1--display">{t('Jewelry that feels like you.')}</h1>
            <p className="lead muted">
              {t('Trisori creates fine jewelry that is simple, considered and made to be worn every day.')}
            </p>
          </header>
          <Reveal className="wide-image reveal--zoom">
            <Img src={IMAGES.ear} alt={t('A model wearing petite gold hoop earrings')} />
          </Reveal>
        </div>
      </section>

      <section className="section">
        <div className="container split split--reverse">
          <Reveal className="split__text">
            <h2 className="h2">{t('Less, but better.')}</h2>
            <p>
              {t('We believe the most meaningful pieces are the ones you never want to take off. So we design with restraint: clean lines and honest materials, nothing but gold and sterling silver.')}
            </p>
            <p>
              {t('Every Trisori piece is made to be layered, stacked and lived in, and to look just as beautiful years from now.')}
            </p>
          </Reveal>
          <Reveal className="split__media reveal--zoom" delay={120}>
            <Img src={IMAGES.aboutSplit} alt={t('Two brushed silver bands')} loading="lazy" />
          </Reveal>
        </div>
      </section>

      <section className="section section--gray">
        <div className="container">
          <Reveal className="section-head section-head--center">
            <h2 className="h2">
              {t('How we make it.')} <span className="muted">{t('Four careful steps.')}</span>
            </h2>
          </Reveal>
          <ol className="steps">
            {STEPS.map((s, i) => (
              <Reveal as="li" key={s.n} className="step" delay={i * 90}>
                <span className="step__n">{s.n}</span>
                <h3>{t(s.title)}</h3>
                <p>{t(s.text)}</p>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section className="feature-dark">
        <div className="container feature-dark__inner">
          <Reveal className="feature-dark__media reveal--zoom">
            <Img src={IMAGES.aboutDark} alt={t('A polished gold chain')} loading="lazy" />
          </Reveal>
          <Reveal className="feature-dark__text" delay={120}>
            <p className="eyebrow">{t('Our promise')}</p>
            <h2 className="feature-dark__title">{t('Cared for, for life.')}</h2>
            <p>
              {t('Bring your Trisori jewelry back to us whenever it needs a little love. We will clean, check and polish it, free of charge, for as long as you own it.')}
            </p>
            <Link to="/contact" className="link link--gold">
              {t('Get in touch')} <ChevronRight size={18} />
            </Link>
          </Reveal>
        </div>
      </section>
    </>
  );
}
