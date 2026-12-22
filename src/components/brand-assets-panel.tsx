'use client';
import assets from '@/data/brand-assets.json';
export function BrandAssetsPanel() {
  return (
    <section className="brand-assets-panel">
      <div className="brand-assets-intro">
        <div>
          <span className="eyebrow">ONE IDENTITY / EVERY APPLICATION</span>
          <h2>The ITZ brand library.</h2>
          <p>
            Original supplied artwork, clear colour roles and high-resolution variants for screen
            and print.
          </p>
          <div className="actions">
            <a className="button primary" href="/brand/ITZ-Enhanced-Brand-Kit.zip" download>
              Download enhanced brand kit
            </a>
            <a className="button" href="/brand/ITZ-Brand-Asset-Kit.zip" download>
              Original supplied kit
            </a>
          </div>
        </div>
        <img
          src="/brand/logo/emblem.webp"
          alt="Original ITZ welder emblem"
          width={360}
          height={187}
        />
      </div>
      <div className="brand-token-grid">
        {[
          ['Navy', '#010A45'],
          ['Royal', '#0B2384'],
          ['Steel', '#C9CFD9'],
          ['Weld orange', '#B9431D'],
        ].map(([name, hex]) => (
          <div key={name}>
            <span style={{ background: hex }} />
            <strong>{name}</strong>
            <code>{hex}</code>
          </div>
        ))}
      </div>
      <p className="brand-assets-note">
        The supplied master matches the workspace logo pixel for pixel. PNG files retain the
        supplied originals; WebP derivatives are lossless. These are raster assets, not a newly
        drawn vector master. Use the helmet at small sizes and the complete lock-up where its
        lettering can be read.
      </p>
      <div className="actions brand-library-downloads">
        <a className="button" href="/brand/social-card.png" download>
          Social card PNG
        </a>
        <a className="button" href="/brand/social-card.svg" download>
          Editable social layout
        </a>
        <a className="button" href="/brand/enhanced-tokens.json" download>
          Design tokens
        </a>
      </div>
      <div className="source-grid">
        {assets.map((a) => (
          <article className="source-card" key={a.name}>
            <div
              className={
                'brand-asset-preview ' +
                ([
                  'emblem',
                  'horizontal',
                  'lockup-transparent',
                  'wordmark',
                  'wordmark-white',
                ].includes(a.name)
                  ? 'brand-asset-dark'
                  : '')
              }
            >
              <img
                src={a.webp}
                alt={`ITZ ${a.name.replaceAll('-', ' ')}`}
                width={a.width}
                height={a.height}
                loading="lazy"
              />
            </div>
            <h3>{a.name.replaceAll('-', ' ')}</h3>
            <small>
              {a.width} × {a.height} pixels · Original supplied variant
            </small>
            <div className="actions">
              <a className="button" href={a.png} download>
                PNG original
              </a>
              <a className="button" href={a.webp} download>
                Lossless WebP
              </a>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
