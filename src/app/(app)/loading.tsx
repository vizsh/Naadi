// While a page's code arrives on a slow connection: the shape of the card grid, no spinner.
export default function Loading() {
  return (
    <section className="region skel" aria-busy="true" aria-label="Loading">
      <div className="skel-line skel-line--h" />
      <div className="skel-line" />
      <div className="skel-grid">
        {Array.from({ length: 9 }, (_, i) => <div key={i} className="skel-row"><i />{Array.from({ length: 12 }, (_, j) => <b key={j} />)}</div>)}
      </div>
    </section>
  );
}
