import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { CATEGORIES } from '../../data/products.js';
import { isOnSale, percentOff, saveProduct, useRawProduct } from '../../lib/catalog.js';
import { money } from '../format.js';
import MediaEditor from '../MediaEditor.jsx';
import SEED_SQ from '../../i18n/products.sq.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Field, PageHead, Toggle } from '../ui.jsx';

const EMPTY = {
  name: '',
  category: 'rings',
  price: '',
  discountPct: '',
  finalPrice: '',
  stock: '',
  material: '',
  metal: 'gold',
  tag: '',
  photos: [],
  video: '',
  description: '',
  personalize: null,
  name_sq: '',
  material_sq: '',
  description_sq: '',
};
// The discounted price for a percentage: whole euros when the price is whole, otherwise cents.
function discounted(price, pct) {
  const raw = price * (1 - pct / 100);
  return Number.isInteger(price) ? Math.round(raw) : Math.round(raw * 100) / 100;
}
const validPct = (v) => Number(v) > 0 && Number(v) < 100;

const DEFAULT_PERSONALIZE = { style: 'nameplate', wear: 'necklace', maxLength: 30, sample: 'Sofia' };

function validate(f) {
  const e = {};
  if (!f.name.trim()) e.name = 'Enter a name.';
  const price = Number(f.price);
  if (!(price > 0)) e.price = 'Enter a price above 0.';
  if (String(f.finalPrice).trim() !== '') {
    const final = Number(f.finalPrice);
    if (!(final > 0)) e.finalPrice = 'Enter a final price above 0, or leave it empty.';
    else if (price > 0 && final >= price) e.finalPrice = 'The final price must be lower than the price.';
  } else if (String(f.discountPct).trim() !== '' && !validPct(f.discountPct)) {
    e.discountPct = 'Between 1 and 99.';
  }
  if (String(f.stock).trim() !== '' && !(Number.isInteger(Number(f.stock)) && Number(f.stock) >= 0))
    e.stock = 'Enter a whole number, 0 or more, or leave it empty.';
  if (!f.material.trim()) e.material = 'Enter the material, e.g. 14k Yellow Gold.';
  if (!f.photos.length) e.photos = 'Add at least 1 photo: upload one or paste a link.';
  if (!f.description.trim()) e.description = 'Write a short description.';
  if (f.personalize) {
    const max = Number(f.personalize.maxLength);
    if (!(max >= 1 && max <= 30)) e.maxLength = 'Between 1 and 30.';
    if (!f.personalize.sample.trim()) e.sample = 'Enter an example, e.g. Sofia.';
  }
  return e;
}

// What is saved: `price` is what customers pay; with a discount, the usual price is `regularPrice`.
function pricing(form) {
  const regular = Math.round(Number(form.price) * 100) / 100;
  if (String(form.finalPrice).trim() === '') return { price: regular, regularPrice: undefined };
  return { price: Math.round(Number(form.finalPrice) * 100) / 100, regularPrice: regular };
}

export default function ProductForm() {
  const { id } = useParams();
  const existing = useRawProduct(id);
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [form, setForm] = useState(() =>
    existing
      ? {
          ...EMPTY,
          ...existing,
          tag: existing.tag ?? '',
          // The form shows the usual price, and the discount separately.
          price: existing.regularPrice ?? existing.price,
          finalPrice: isOnSale(existing) ? existing.price : '',
          discountPct: isOnSale(existing) ? percentOff(existing) : '',
          stock: existing.stock ?? '',
          personalize: existing.personalize ?? null,
          name_sq: existing.name_sq ?? SEED_SQ[existing.id]?.name ?? '',
          material_sq: existing.material_sq ?? SEED_SQ[existing.id]?.material ?? '',
          description_sq: existing.description_sq ?? SEED_SQ[existing.id]?.description ?? '',
          photos: [existing.image, ...(existing.gallery ?? [])].filter(Boolean),
          video: existing.video ?? '',
        }
      : EMPTY
  );
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  if (id && !existing) {
    return (
      <>
        <PageHead title="Product not found" />
        <Link to="/admin/products" className="a-link">
          Back to products
        </Link>
      </>
    );
  }

  // Editing a field clears its error message.
  const clearError = (key) => setErrors((er) => (er[key] ? { ...er, [key]: undefined } : er));
  const set = (key) => (e) => {
    setForm((f) => ({ ...f, [key]: e.target.value }));
    clearError(key);
  };
  // Price, discount and final price follow each other: change one and the others update.
  const setPrice = (e) => {
    const value = e.target.value;
    setForm((f) => ({
      ...f,
      price: value,
      finalPrice: Number(value) > 0 && validPct(f.discountPct) ? discounted(Number(value), Number(f.discountPct)) : f.finalPrice,
    }));
    clearError('price');
    clearError('finalPrice');
  };
  const setPct = (e) => {
    const value = e.target.value;
    setForm((f) => ({
      ...f,
      discountPct: value,
      finalPrice: value === '' ? '' : Number(f.price) > 0 && validPct(value) ? discounted(Number(f.price), Number(value)) : f.finalPrice,
    }));
    clearError('discountPct');
    clearError('finalPrice');
  };
  const setFinal = (e) => {
    const value = e.target.value;
    setForm((f) => ({
      ...f,
      finalPrice: value,
      discountPct:
        value === '' ? '' : Number(f.price) > 0 && Number(value) > 0 ? Math.round((1 - Number(value) / Number(f.price)) * 100) : f.discountPct,
    }));
    clearError('finalPrice');
    clearError('discountPct');
  };
  const removeDiscount = () => {
    setForm((f) => ({ ...f, finalPrice: '', discountPct: '' }));
    clearError('finalPrice');
    clearError('discountPct');
  };

  const setP = (key) => (e) => {
    setForm((f) => ({ ...f, personalize: { ...f.personalize, [key]: e.target.value } }));
    clearError(key);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (saving) return;
    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) {
      document.querySelector(`[name="${Object.keys(found)[0]}"]`)?.focus();
      return;
    }
    const product = {
      ...(existing ?? {}),
      name: form.name.trim(),
      category: form.category,
      ...pricing(form),
      stock: String(form.stock).trim() === '' ? undefined : Number(form.stock),
      material: form.material.trim(),
      metal: form.metal,
      tag: form.tag || undefined,
      image: form.photos[0],
      gallery: form.photos.length > 1 ? form.photos.slice(1) : undefined,
      video: form.video || undefined,
      description: form.description.trim(),
      name_sq: form.name_sq.trim() || undefined,
      material_sq: form.material_sq.trim() || undefined,
      description_sq: form.description_sq.trim() || undefined,
      personalize: form.personalize
        ? {
            style: form.personalize.style,
            wear: form.personalize.wear,
            maxLength: Number(form.personalize.maxLength),
            sample: form.personalize.sample.trim(),
          }
        : undefined,
    };
    setSaving(true);
    try {
      const saved = await saveProduct(product);
      showToast(existing ? `${saved.name} saved` : `${saved.name} added`);
      navigate('/admin/products');
    } catch (err) {
      setSaving(false);
      setErrors({ form: err.message });
    }
  };

  const p = form.personalize;

  return (
    <>
      <Link to="/admin/products" className="a-back">
        <ChevronLeft size={16} /> Products
      </Link>
      <PageHead title={existing ? existing.name : 'Add product'} />

      <form className="a-form" onSubmit={submit} noValidate>
        <div className="a-card a-form__main">
          <div className="a-form__grid">
            <Field label="Name" error={errors.name} wide>
              <input name="name" value={form.name} onChange={set('name')} />
            </Field>
            <Field label="Category">
              <select name="category" value={form.category} onChange={set('category')}>
                {CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Price (EUR)" error={errors.price} hint="The usual price, before any discount.">
              <input name="price" type="number" min="0" step="1" inputMode="decimal" value={form.price} onChange={setPrice} />
            </Field>
            <Field label="Discount (%)" error={errors.discountPct} hint="Optional. Fills in the final price.">
              <input
                name="discountPct"
                type="number"
                min="1"
                max="99"
                step="1"
                inputMode="numeric"
                value={form.discountPct}
                onChange={setPct}
                placeholder="No discount"
              />
            </Field>
            <Field label="Final price (EUR)" error={errors.finalPrice} hint="What customers pay. Empty: the usual price.">
              <input
                name="finalPrice"
                type="number"
                min="0"
                step="1"
                inputMode="decimal"
                value={form.finalPrice}
                onChange={setFinal}
                placeholder={form.price ? String(form.price) : 'Same as price'}
              />
            </Field>
            <div className="a-price-preview">
              {Number(form.finalPrice) > 0 && Number(form.finalPrice) < Number(form.price) ? (
                <>
                  <span className="a-muted a-small">Customers see</span>
                  <span>
                    <strong>{money(Number(form.finalPrice))}</strong> <s className="a-muted">{money(Number(form.price))}</s>{' '}
                    <span className="a-pill is-sale">−{Math.round((1 - Number(form.finalPrice) / Number(form.price)) * 100)}%</span>
                  </span>
                  <button type="button" className="a-btn a-btn--small" onClick={removeDiscount}>
                    Remove discount
                  </button>
                </>
              ) : (
                <span className="a-muted a-small">No discount: customers pay the price.</span>
              )}
            </div>
            <Field label="In stock" error={errors.stock} hint="Pieces left. Leave empty to not count them.">
              <input name="stock" type="number" min="0" step="1" inputMode="numeric" value={form.stock} onChange={set('stock')} placeholder="Not counted" />
            </Field>
            <Field label="Material" error={errors.material}>
              <input name="material" value={form.material} onChange={set('material')} placeholder="14k Yellow Gold" />
            </Field>
            <Field label="Metal">
              <select name="metal" value={form.metal} onChange={set('metal')}>
                <option value="gold">Gold</option>
                <option value="silver">Silver</option>
              </select>
            </Field>
            <Field label="Label">
              <select name="tag" value={form.tag} onChange={set('tag')}>
                <option value="">None</option>
                <option value="New">New</option>
                <option value="Bestseller">Bestseller</option>
              </select>
            </Field>
            <Field label="Description" error={errors.description} wide>
              <textarea name="description" rows={4} value={form.description} onChange={set('description')} />
            </Field>
          </div>

          <div className="a-section">
            <div>
              <h2 className="a-card__title">Albanian (Shqip)</h2>
              <p className="a-muted a-small">Shown when a visitor picks SQ. Leave empty to show the English.</p>
            </div>
            <div className="a-form__grid">
              <Field label="Name in Albanian" wide>
                <input name="name_sq" value={form.name_sq} onChange={set('name_sq')} placeholder={form.name || 'p.sh. Gjerdan me emër prej ari'} />
              </Field>
              <Field label="Material in Albanian" wide>
                <input name="material_sq" value={form.material_sq} onChange={set('material_sq')} placeholder="p.sh. Ar i verdhë 14k" />
              </Field>
              <Field label="Description in Albanian" wide>
                <textarea name="description_sq" rows={3} value={form.description_sq} onChange={set('description_sq')} />
              </Field>
            </div>
          </div>

          <div className="a-section">
            <div className="a-section__head">
              <div>
                <h2 className="a-card__title">Personalizable</h2>
                <p className="a-muted a-small">Customers type a name or words and choose a font.</p>
              </div>
              <Toggle
                checked={Boolean(p)}
                onChange={(on) => setForm((f) => ({ ...f, personalize: on ? (existing?.personalize ?? DEFAULT_PERSONALIZE) : null }))}
                label="Personalizable"
              />
            </div>
            {p ? (
              <div className="a-form__grid">
                <Field label="Style">
                  <select value={p.style} onChange={setP('style')}>
                    <option value="nameplate">Name cut from metal</option>
                    <option value="bar">Engraved bar</option>
                  </select>
                </Field>
                <Field label="Most characters" error={errors.maxLength} hint="1 to 30">
                  <input name="maxLength" type="number" min="1" max="30" value={p.maxLength} onChange={setP('maxLength')} />
                </Field>
                <Field label="Example text" error={errors.sample} hint="Shown until the customer types">
                  <input name="sample" value={p.sample} onChange={setP('sample')} maxLength={30} />
                </Field>
              </div>
            ) : null}
          </div>
        </div>

        <aside className="a-form__side">
          <MediaEditor
            photos={form.photos}
            video={form.video}
            error={errors.photos}
            onChange={({ photos, video }) => {
              setForm((f) => ({ ...f, photos, video }));
              if (photos.length) setErrors((er) => ({ ...er, photos: undefined }));
            }}
          />


          {errors.form ? (
            <p className="a-card a-alert" role="alert">
              {errors.form}
            </p>
          ) : null}
          <div className="a-form__actions">
            <Link to="/admin/products" className="a-btn">
              Cancel
            </Link>
            <button type="submit" className="a-btn a-btn--primary" disabled={saving}>
              {saving ? 'Saving…' : existing ? 'Save changes' : 'Add product'}
            </button>
          </div>
        </aside>
      </form>
    </>
  );
}
