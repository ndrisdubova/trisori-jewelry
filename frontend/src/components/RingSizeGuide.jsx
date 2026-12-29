import { useState } from 'react';
import { Circle, Ruler } from 'lucide-react';
import { SIZE_CHART, sizeFromCircumference, sizeFromDiameter } from '../lib/sizes.js';
import { useI18n } from '../i18n/index.jsx';

const STRING_STEPS = [
  'Wrap a piece of string or a thin strip of paper around the finger, where you will wear the ring.',
  'Mark with a pen the spot where the end meets the string.',
  'Lay it flat on a ruler and measure from the start to the mark, in millimetres.',
  'That number is your size: 54 mm is size 54.',
];

const RING_STEPS = [
  'Take a ring that fits the same finger well.',
  'Lay it on a ruler and measure the inside, from one inner edge to the other, in millimetres.',
  'Type it in the calculator below, or find it in the chart.',
];

const TIPS = [
  'Measure at the end of the day, when fingers are a little larger. Not when your hands are cold.',
  'The string should be snug but still slide over the knuckle.',
  'Between two sizes? Choose the larger one.',
  'For a wide ring (over 6 mm), choose one size larger.',
  'Not sure? Visit our shops in Gjilan and we will measure your finger for free.',
];

function Calculator() {
  const { t } = useI18n();
  const [mode, setMode] = useState('circumference');
  const [value, setValue] = useState('');
  const size = value.trim() ? (mode === 'circumference' ? sizeFromCircumference(value) : sizeFromDiameter(value)) : null;

  return (
    <div className="ring-calc">
      <div className="ring-calc__modes" role="radiogroup" aria-label={t('What did you measure?')}>
        {[
          ['circumference', 'Around the finger (string)'],
          ['diameter', 'Inside of a ring'],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={mode === id}
            className={`chip ${mode === id ? 'is-active' : ''}`}
            onClick={() => {
              setMode(id);
              setValue('');
            }}
          >
            {t(label)}
          </button>
        ))}
      </div>
      <label className="field ring-calc__field">
        <span className="field__label">{mode === 'circumference' ? t('Length in mm') : t('Inside width in mm')}</span>
        <input
          inputMode="decimal"
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/[^\d.,]/g, '').slice(0, 5))}
          placeholder={mode === 'circumference' ? '54' : '17,2'}
        />
      </label>
      <p className="ring-calc__result" aria-live="polite">
        {!value.trim()
          ? t('Type what you measured to see your size.')
          : size
            ? t('Your size: {size}', { size })
            : t('That doesn’t look right. Check the measurement in millimetres.')}
      </p>
    </div>
  );
}

export default function RingSizeGuide() {
  const { t } = useI18n();
  return (
    <div className="ring-guide">
      <div className="ring-guide__methods">
        <section className="ring-guide__method">
          <h3 className="h3">
            <Ruler size={20} /> {t('With a string or strip of paper')}
          </h3>
          <ol>
            {STRING_STEPS.map((s) => (
              <li key={s}>{t(s)}</li>
            ))}
          </ol>
        </section>
        <section className="ring-guide__method">
          <h3 className="h3">
            <Circle size={20} /> {t('With a ring that fits you')}
          </h3>
          <ol>
            {RING_STEPS.map((s) => (
              <li key={s}>{t(s)}</li>
            ))}
          </ol>
        </section>
      </div>

      <section className="ring-guide__block">
        <h3 className="h3">{t('Size calculator')}</h3>
        <Calculator />
      </section>

      <section className="ring-guide__block">
        <h3 className="h3">{t('Good to know')}</h3>
        <ul className="ring-guide__tips">
          {TIPS.map((s) => (
            <li key={s}>{t(s)}</li>
          ))}
        </ul>
      </section>

      <section className="ring-guide__block">
        <h3 className="h3">{t('Size chart')}</h3>
        <div className="ring-chart">
          <table>
            <thead>
              <tr>
                <th>{t('Size')}</th>
                <th>{t('Around the finger')}</th>
                <th>{t('Inside of the ring')}</th>
                <th>{t('US size')}</th>
              </tr>
            </thead>
            <tbody>
              {SIZE_CHART.map((r) => (
                <tr key={r.size}>
                  <td>
                    <strong>{r.size}</strong>
                  </td>
                  <td>{r.circumference} mm</td>
                  <td>{r.diameter.replace('.', ',')} mm</td>
                  <td>{String(r.us).replace('.', ',')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
