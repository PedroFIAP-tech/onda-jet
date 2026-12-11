// Aparece na hora em que você toca numa aba, enquanto os dados chegam.
export default function Carregando() {
  return (
    <main className="wrap" aria-busy="true">
      <div className="esqueleto" style={{ width: 220, height: 44 }} />
      <div className="kpis">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="kpi esqueleto" style={{ height: 92 }} />
        ))}
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="esqueleto" style={{ height: 64, marginTop: 10 }} />
      ))}
    </main>
  );
}
