export default function Local({ t }) {
  return (
    <section className="section local" id="privacidade">
      <div className="wrap local-grid">
        <div className="local-head">
          <h2>{t.title}</h2>
          <p className="local-lede">{t.lede}</p>
        </div>
        <div>
          <dl className="specs">
            {t.specs.map(([term, value]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <div className="cloud">
            <h3>{t.cloudTitle}</h3>
            <p>{t.cloud}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
