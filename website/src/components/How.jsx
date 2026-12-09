import { Keys } from './ui';

export default function How({ t }) {
  return (
    <section className="section" id="como-funciona">
      <div className="wrap">
        <div className="section-head">
          <h2>{t.title}</h2>
        </div>
        <ol className="steps">
          {t.steps.map((step, i) => (
            <li key={step.title}>
              <span className="step-n" aria-hidden="true">{i + 1}</span>
              <h3>{step.title}</h3>
              {step.keys && <Keys keys={step.keys} />}
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
        <div className="strip">
          <figure>
            <img src="./img/pilula-hover.webp" alt="" width="900" height="300" loading="lazy" />
            <figcaption>{t.restCaption}</figcaption>
          </figure>
          <figure>
            <img src="./img/pilula-gravando.webp" alt="" width="900" height="300" loading="lazy" />
            <figcaption>{t.recCaption}</figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}
