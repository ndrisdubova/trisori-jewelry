import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { CATEGORIES, getCategory } from '../../data/products.js';
import { LOW_STOCK, deleteProduct, isOnSale, isTracked, localize, percentOff, saveProduct, useRawProducts } from '../../lib/catalog.js';
import { useToast } from '../../context/ToastContext.jsx';
import MediaImg from '../../components/MediaImg.jsx';
import { Dialog, Empty, PageHead, Toggle } from '../ui.jsx';
import { money } from '../format.js';

const DEFAULT_PERSONALIZE = { style: 'nameplate', wear: 'necklace', maxLength: 30, sample: 'Sofia' };

export default function Products() {
  // Names and materials as customers see them (in Albanian).
  const raw = useRawProducts();
  const products = useMemo(() => raw.map((p) => localize(p, 'sq')), [raw]);
  const { showToast } = useToast();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [deleting, setDeleting] = useState(null);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter(
      (p) =>
        (!category || p.category === category) &&
        (!q || p.name.toLowerCase().includes(q) || p.material.toLowerCase().includes(q))
    );
  }, [products, query, category]);

  const togglePersonalize = async (p, on) => {
    try {
      await saveProduct({ ...p, personalize: on ? (p.personalize ?? DEFAULT_PERSONALIZE) : undefined, metal: p.metal ?? 'gold' });
      showToast(`${p.name}: personalization ${on ? 'on' : 'off'}`);
    } catch (err) {
      showToast(`Couldn’t save ${p.name}: ${err.message}`);
    }
  };

  return (
    <>
      <PageHead title="Products" sub={`${products.length} pieces in the store`}>
        <Link to="/admin/products/new" className="a-btn a-btn--primary">
          <Plus size={16} /> Add product
        </Link>
      </PageHead>

      <div className="a-toolbar">
        <label className="a-search">
          <Search size={16} />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search products" aria-label="Search products" />
        </label>
        <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="a-card a-card--flush">
        {shown.length ? (
          <table className="a-table">
            <thead>
              <tr>
                <th>Product</th>
                <th className="a-hide-sm">Category</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Personalizable</th>
                <th aria-label="Actions" />
              </tr>
            </thead>
            <tbody>
              {shown.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div className="a-product">
                      <MediaImg src={p.image.replace(/w=\d+/, 'w=120')} alt="" />
                      <div>
                        <Link to={`/admin/products/${p.id}`} className="a-product__name">
                          {p.name}
                        </Link>
                        <span className="a-muted a-small">
                          {p.material}
                          {p.tag ? ` · ${p.tag}` : ''}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="a-hide-sm">{getCategory(p.category)?.name ?? p.category}</td>
                  <td>
                    {isOnSale(p) ? (
                      <span className="a-sale-price">
                        <span>{money(p.price)}</span>
                        <s className="a-muted a-small">{money(p.regularPrice)}</s>
                        <span className="a-pill is-sale">−{percentOff(p)}%</span>
                      </span>
                    ) : (
                      money(p.price)
                    )}
                  </td>
                  <td>
                    {isTracked(p) ? (
                      p.stock > 0 ? (
                        <span className={p.stock <= LOW_STOCK ? 'a-stock-low' : undefined}>{p.stock}</span>
                      ) : (
                        <span className="a-stock-out">Sold out</span>
                      )
                    ) : (
                      <span className="a-muted" title="Not counted">—</span>
                    )}
                  </td>
                  <td>
                    <Toggle
                      checked={Boolean(p.personalize)}
                      onChange={(on) => togglePersonalize(p, on)}
                      label={`Personalizable: ${p.name}`}
                    />
                  </td>
                  <td className="a-actions">
                    <Link to={`/admin/products/${p.id}`} className="a-icon-btn" aria-label={`Edit ${p.name}`} title="Edit">
                      <Pencil size={16} />
                    </Link>
                    <button type="button" className="a-icon-btn a-icon-btn--danger" onClick={() => setDeleting(p)} aria-label={`Delete ${p.name}`} title="Delete">
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Empty>No products match.</Empty>
        )}
      </div>

      {deleting ? (
        <Dialog
          title={`Delete ${deleting.name}?`}
          text="It will be removed from the website and from customers’ bags. Past orders keep their copy."
          confirmLabel="Delete"
          danger
          onConfirm={async () => {
            await deleteProduct(deleting.id); // an error stays in the dialog
            showToast(`${deleting.name} deleted`);
          }}
          onClose={() => setDeleting(null)}
        />
      ) : null}
    </>
  );
}
