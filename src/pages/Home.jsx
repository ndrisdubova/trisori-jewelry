import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Award, ChevronRight, Gift, Hammer, Sparkles } from 'lucide-react';
import Img from '../components/Img.jsx';
import Reveal from '../components/Reveal.jsx';
import WordReveal from '../components/WordReveal.jsx';
import ProductCard from '../components/ProductCard.jsx';
import { CATEGORIES, IMAGES } from '../data/products.js';
import { useProducts } from '../lib/catalog.js';
import useTitle from '../lib/useTitle.js';
import { useI18n } from '../i18n/index.jsx';


const PROMISES = [
  {
    icon: Award,
    title: 'Only gold & silver',
    text: 'Every piece is made in gold or sterling silver: precious metals that last a lifetime.',
  },
  {
    icon: Hammer,
    title: 'Finished with care',
    text: 'Each piece is set, polished and checked by our jewelers before it leaves the atelier.',
  },
  {
    icon: Gift,
    title: 'Beautifully wrapped',
    text: 'Every piece arrives in our signature box, ready to give or to keep.',
  },
  {
    icon: Sparkles,
    title: 'Made to last',
    text: 'Bring your Trisori pieces back to us any time for a complimentary clean and polish.',
  },
];

// Hero parallax: the photo drifts slower than the page and the text fades as you scroll.
// On touch screens the page scrolls ahead of these script updates, so the photo would
// stutter: there the effect is done in CSS instead (see .hero__parallax in index.css).
function useHeroParallax() {
  const heroRef = useRef(null);
  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce), (hover: none)').matches) return undefined;
    let frame = 0;
    const update = () => {
      frame = 0;
      const progress = Math.min(1, Math.max(0, window.scrollY / hero.offsetHeight));
      hero.style.setProperty('--scroll', progress.toFixed(3));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  return heroRef;
}

export default function Home() {
  const { t } = useI18n();
  useTitle();
  const heroRef = useHeroParallax();
  const featured = useProducts().filter((p) => p.tag);
  return (
    <>
      {/* Hero */}
      <section className="hero" ref={heroRef}>
        <div className="hero__parallax">
          <img className="hero__image" src={IMAGES.hero} alt="" fetchPriority="high" />
        </div>
        <div className="hero__shade" />
        <div className="container hero__content">
          <h1 className="hero__title hero__in" style={{ '--d': '220ms' }}>
            {t('Layered in light.')}
          </h1>
          <p className="hero__text hero__in" style={{ '--d': '340ms' }}>
            {t('Fine jewelry, beautifully simple. Pieces made to be worn every day and treasured for a lifetime.')}
          </p>
          <div className="hero__actions hero__in" style={{ '--d': '460ms' }}>
            <Link to="/collections" className="btn btn--light">
              {t('Explore collections')}
            </Link>
            <Link to="/collections/necklaces" className="link link--light">
              {t('Shop necklaces')} <ChevronRight size={18} />
            </Link>
          </div>
        </div>
      </section>

      {/* Intro */}
      <section className="section">
        <div className="container">
          <WordReveal
            className="statement"
            lead="Trisori."
            rest={t('Fine jewelry designed to feel effortless, crafted to be passed on.')}
          />
        </div>
      </section>

      {/* Categories */}
      <section className="section section--tight">
        <div className="container">
          <Reveal className="section-head">
            <h2 className="h2">
              {t('Collections.')} <span className="muted">{t('Find your piece.')}</span>
            </h2>
            <Link to="/collections" className="link">
              {t('View all')} <ChevronRight size={18} />
            </Link>
          </Reveal>
          <div className="category-grid">
            {CATEGORIES.map((c, i) => (
              <Reveal key={c.id} delay={i * 80}>
                <Link to={`/collections/${c.id}`} className="category">
                  <Img src={c.image} alt="" loading="lazy" />
                  <div className="category__shade" />
                  <div className="category__text">
                    <h3>{t(c.name)}</h3>
                    <p>{t(c.blurb)}</p>
                    <span className="category__cta">
                      {t('Explore')} <ArrowRight size={16} />
                    </span>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Featured */}
      <section className="section">
        <div className="container">
          <Reveal className="section-head">
            <h2 className="h2">
              {t('The latest.')} <span className="muted">{t('New arrivals and much-loved favourites.')}</span>
            </h2>
          </Reveal>
          <div className="product-grid product-grid--three">
            {featured.map((p, i) => (
              <Reveal key={p.id} delay={(i % 4) * 70}>
                <ProductCard product={p} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Dark feature */}
      <section className="feature-dark">
        <div className="container feature-dark__inner">
          <Reveal className="feature-dark__text">
            <p className="eyebrow">{t('Signature')}</p>
            <h2 className="feature-dark__title">{t('The Cuban Curb Chain.')}</h2>
            <p>
              {t('Flat, interlocking links in 18k gold with a mirror polish and a satisfying weight. A modern classic, made to be worn every day.')}
            </p>
            <Link to="/piece/cuban-curb-chain" className="link link--gold">
              {t('Discover the chain')} <ChevronRight size={18} />
            </Link>
          </Reveal>
          <Reveal className="feature-dark__media reveal--zoom" delay={120}>
            <Img src={IMAGES.featureDark} alt={t('The Cuban Curb Chain in 18k gold')} loading="lazy" />
          </Reveal>
        </div>
      </section>

      {/* Promises */}
      <section className="section">
        <div className="container">
          <Reveal className="section-head">
            <h2 className="h2">
              {t('The Trisori difference.')} <span className="muted">{t('Care in every detail.')}</span>
            </h2>
          </Reveal>
          <div className="promise-grid">
            {PROMISES.map(({ icon: Icon, title, text }, i) => (
              <Reveal key={title} className="promise" delay={i * 80}>
                <Icon size={28} strokeWidth={1.5} className="promise__icon" />
                <h3>{t(title)}</h3>
                <p>{t(text)}</p>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Split story */}
      <section className="section section--tight">
        <div className="container split">
          <Reveal className="split__media reveal--zoom">
            <Img src={IMAGES.wrist} alt={t('A fine gold chain bracelet worn on the wrist')} loading="lazy" />
          </Reveal>
          <Reveal className="split__text" delay={120}>
            <p className="eyebrow">{t('Our story')}</p>
            <h2 className="h2">{t('Quiet luxury, made to be worn.')}</h2>
            <p>
              {t('Trisori began with a simple idea: that fine jewelry should feel as natural as the clothes you love most. Our designs are clean and considered, made to be layered, stacked and lived in.')}
            </p>
            <Link to="/about" className="link">
              {t('Read our story')} <ChevronRight size={18} />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* CTA */}
      <section className="section">
        <div className="container">
          <Reveal className="cta reveal--zoom">
            <Img src={IMAGES.cta} alt="" loading="lazy" className="cta__image" />
            <div className="cta__shade" />
            <div className="cta__content">
              <h2>{t('Questions? We’re here to help.')}</h2>
              <p>{t('Ask us anything about a piece, sizing or caring for your jewelry.')}</p>
              <div className="cta__actions">
                <Link to="/contact" className="btn btn--light">
                  {t('Contact us')}
                </Link>
                <Link to="/about" className="link link--light">
                  {t('Our story')} <ChevronRight size={18} />
                </Link>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
