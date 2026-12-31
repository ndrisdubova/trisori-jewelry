import { Check, Circle, MapPin, Ruler } from 'lucide-react';
import { SIZE_CHART } from '../lib/sizes.js';
import { useI18n } from '../i18n/index.jsx';

const METHODS = [
  {
    icon: Ruler,
    tag: 'Method 1',
    title: 'With a string or strip of paper',
    steps: [
      'Wrap a piece of string or a thin strip of paper around the finger, where you will wear the ring.',
      'Mark with a pen the spot where the end meets the string.',
      'Lay it flat on a ruler and measure from the start to the mark, in millimetres.',
      'That number is your size: 54 mm is size 54.',
    ],
  },
  {
    icon: Circle,
    tag: 'Method 2',
    title: 'With a ring that fits you',
    steps: [
      'Take a ring that fits the same finger well.',
      'Lay it on a ruler and measure the inside, from one inner edge to the other, in millimetres.',
      'Find that number in the chart below, under “Inside of the ring”.',
    ],
  },
];

const TIPS = [
  'Measure at the end of the day, when fingers are a little larger. Not when your hands are cold.',
  'The string should be snug but still slide over the knuckle.',
  'Between two sizes? Choose the larger one.',
  'For a wide ring (over 6 mm), choose one size larger.',
];

export default function RingSizeGuide() {
  const { t } = useI18n();
  return (
    <div className="ring-guide">
      <div className="ring-guide__methods">
        {METHODS.map(({ icon: Icon, tag, title, steps }) => (
          <section key={tag} className="ring-method">
            <header className="ring-method__head">
              <span className="ring-method__icon" aria-hidden="true">
                <Icon size={22} strokeWidth={1.7} />
              </span>
              <span>
                <span className="ring-method__tag">{t(tag)}</span>
                <h3 className="ring-method__title">{t(title)}</h3>
              </span>
            </header>
            <ol className="ring-steps">
              {steps.map((s, i) => (
                <li key={s}>
                  <span className="ring-steps__n" aria-hidden="true">
                    {i + 1}
                  </span>
                  <span>{t(s)}</span>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>

      <section className="ring-tips">
        <h3 className="ring-guide__title">{t('Good to know')}</h3>
        <ul>
          {TIPS.map((s) => (
            <li key={s}>
              <Check size={18} strokeWidth={2.2} aria-hidden="true" />
              <span>{t(s)}</span>
            </li>
          ))}
        </ul>
      </section>

      <aside className="ring-shop">
        <span className="ring-shop__icon" aria-hidden="true">
          <MapPin size={22} strokeWidth={1.7} />
        </span>
        <span>
          <strong>{t('Not sure? We’ll measure it for you.')}</strong>
          <span>{t('Visit our shops in Gjilan and we’ll measure your finger for free, in a minute.')}</span>
        </span>
      </aside>

      <section>
        <h3 className="ring-guide__title">{t('Size chart')}</h3>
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
                  <td className="ring-chart__size">{r.size}</td>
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
