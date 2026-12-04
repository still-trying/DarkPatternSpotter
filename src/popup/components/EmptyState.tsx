import { verdictText } from '../../shared/report';

export function EmptyState(): React.JSX.Element {
  return (
    <section className="empty">
      <p className="empty-line">{verdictText(0)}</p>
      <p className="meta">
        That doesn&apos;t prove the page is clean. Some tricks are only visible across several pages.
      </p>
    </section>
  );
}
