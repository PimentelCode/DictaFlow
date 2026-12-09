import { DownloadIcon, GithubIcon, DOWNLOAD_URL, GITHUB_URL } from './ui';

export default function Footer({ t }) {
  return (
    <>
      <section className="close">
        <div className="wrap">
          <img src="./img/pilula-hover.webp" alt="" width="900" height="300" loading="lazy" />
          <h2>{t.close.title}</h2>
          <div className="actions">
            <a className="btn btn-primary" href={DOWNLOAD_URL}><DownloadIcon />{t.close.download}</a>
            <a className="btn btn-ghost" href={GITHUB_URL}><GithubIcon />{t.close.github}</a>
          </div>
        </div>
      </section>
      <footer className="footer">
        <div className="wrap">
          <span className="brand brand-small"><img src="./favicon.svg" alt="" width="32" height="32" />DictaFlow</span>
          <span>{t.footer.license}</span>
          <span>{t.footer.by} <a href="https://github.com/PimentelCode">PimentelCode</a></span>
          <a href={`${GITHUB_URL}/issues`}>{t.footer.issues}</a>
        </div>
      </footer>
    </>
  );
}
