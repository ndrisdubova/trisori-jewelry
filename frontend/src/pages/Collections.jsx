import { useMemo, useState } from 'react';
import { NavLink, useParams, useSearchParams } from 'react-router-dom';
import ProductCard from '../components/ProductCard.jsx';
import Reveal from '../components/Reveal.jsx';
import NotFound from './NotFound.jsx';
import { CATEGORIES, getCategory } from '../data/products.js';
import { isOnSale, metalOf, useProducts } from '../lib/catalog.js';
import useTitle from '../lib/useTitle.js';
import { useI18n } from '../i18n/index.jsx';

const SORTS = {
  featured: { label: 'Featured', fn: () => 0 },
  'price-asc': { label: 'Price: low to high', fn: (a, b) => a.price - b.price },
  'price-desc': { label: 'Price: high to low', fn: (a, b) => b.price - a.price },
};

export default function Collections() {
  const { t } = useI18n();
  const { category } = useParams();
  const isSale = category === 'sale';
  const current = category && !isSale ? getCategory(category) : null;
  const [params] = useSearchParams();
  const metal = current && ['gold', 'silver'].includes(params.get('metal')) ? params.get('metal') : null;
  const heading = isSale ? 'Sale' : current ? (metal ? current[metal] : current.name) : 'Collections';
  const [sort, setSort] = useState('featured');
  useTitle(heading);

  const all = useProducts();
  const anyOnSale = all.some(isOnSale);
  const products = useMemo(() => {
    const list = isSale
      ? all.filter(isOnSale)
      : current
        ? all.filter((p) => p.category === current.id && (!metal || metalOf(p) === metal))
        : all;
    return [...list].sort(SORTS[sort].fn);
  }, [all, current, isSale, metal, sort]);

  if (category && !current && !isSale) return <NotFound />;

  return (
    <section className="section section--page">
      <div className="container">
        <header className="page-head">
          <h1 className="h1">{t(heading)}</h1>
          <p className="lead muted">
            {isSale
              ? anyOnSale
                ? t('Pieces with a lower price, for a little while.')
                : t('Nothing is on sale right now. Have a look at the collections.')
              : current
                ? t(current.blurb)
                : t('Rings, necklaces, earrings and bracelets, made to be treasured.')}
          </p>
        </header>

        <div className="toolbar">
          <nav className="chips" aria-label={t('Categories')}>
            <NavLink to="/collections" end className={({ isActive }) => `chip ${isActive ? 'is-active' : ''}`}>
              {t('All')}
            </NavLink>
            {CATEGORIES.map((c) => (
              <NavLink
                key={c.id}
                to={`/collections/${c.id}`}
                className={({ isActive }) => `chip ${isActive ? 'is-active' : ''}`}
              >
                {t(c.name)}
              </NavLink>
            ))}
            {anyOnSale || isSale ? (
              <NavLink to="/collections/sale" className={({ isActive }) => `chip chip--sale ${isActive ? 'is-active' : ''}`}>
                {t('Sale')}
              </NavLink>
            ) : null}
          </nav>
          <div className="toolbar__right">
            <span className="muted small">
              {products.length === 1 ? t('1 piece') : t('{n} pieces', { n: products.length })}
            </span>
            <label className="select">
              <span className="visually-hidden">{t('Sort by')}</span>
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                {Object.entries(SORTS).map(([value, s]) => (
                  <option key={value} value={value}>
                    {t(s.label)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        <div className="product-grid">
          {products.map((p, i) => (
            <Reveal key={p.id} delay={(i % 4) * 60}>
              <ProductCard product={p} />
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
