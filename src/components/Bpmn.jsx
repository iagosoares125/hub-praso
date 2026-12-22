import React from "react";
// Fluxograma BPMN 2.0 (raias, tarefas, gateway exclusivo, eventos de início e fim) desenhado em SVG a partir da lista do processo.
// Cores só por tokens do tema (classes bp-* em grafica.css).

const CW = 140; // largura de cada coluna
const LH = 112; // altura de cada raia
const LW = 30; // faixa com o nome da raia
const X0 = LW + 12;

function quebrar(t, n) {
  const linhas = [];
  let atual = '';
  for (const p of t.split(' ')) {
    if (atual && `${atual} ${p}`.length > n) {
      linhas.push(atual);
      atual = p;
    } else atual = atual ? `${atual} ${p}` : p;
  }
  if (atual) linhas.push(atual);
  return linhas;
}

export default function Bpmn({ processo }) {
  const p = processo;
  const cols = Math.max(...p.nodes.map((n) => n[3])) + 1;
  const W = X0 + cols * CW + 8;
  const H = p.lanes.length * LH;
  const N = {};
  p.nodes.forEach(([id, t, lane, col, lab]) => {
    const cx = X0 + col * CW + CW / 2;
    const cy = lane * LH + LH / 2;
    const hw = t === 'task' ? 58 : t === 'gw' ? 23 : 16;
    const hh = t === 'task' ? 28 : hw;
    N[id] = { id, t, lane, col, lab, cx, cy, l: cx - hw, r: cx + hw, tp: cy - hh, b: cy + hh };
  });

  const setas = p.edges.map(([de, para, rot, opt], i) => {
    const a = N[de];
    const b = N[para];
    let d;
    let lp;
    if (opt === 'v') {
      const sobe = b.cy < a.cy;
      const y0 = sobe ? a.tp : a.b;
      d = `M${a.cx} ${y0}V${b.cy}H${b.l}`;
      lp = [a.cx + 16, y0 + (sobe ? -8 : 16)];
    } else if (a.col === b.col) {
      const sobe = b.lane < a.lane;
      const y0 = sobe ? a.tp : a.b;
      d = `M${a.cx} ${y0}V${sobe ? b.b : b.tp}`;
      lp = [a.cx + 16, y0 + (sobe ? -8 : 16)];
    } else if (b.col > a.col) {
      d = a.lane === b.lane ? `M${a.r} ${a.cy}H${b.l}` : `M${a.r} ${a.cy}H${b.l - 16}V${b.cy}H${b.l}`;
      lp = [a.r + 16, a.cy - 7];
    } else if (b.lane > a.lane) {
      d = `M${a.cx} ${a.b}V${b.cy}H${b.r}`;
      lp = [a.cx + 16, a.b + 16];
    } else {
      const y = (a.lane + 1) * LH - 11; // retorno (retrabalho) passa por baixo da raia
      d = `M${a.cx} ${a.b}V${y}H${b.cx}V${b.b}`;
      lp = [a.cx + 16, a.b + 16];
    }
    return { d, lp, rot, k: i, de, sai: d.match(/^M[\d.]+ [\d.]+([HV])/)?.[1], sobe: lp[1] < a.cy };
  });

  // rótulo do gateway: nunca em cima de uma seta que sai dele na vertical
  const posRotuloGw = (n) => {
    const vert = setas.filter((s) => s.de === n.id && s.sai === 'V');
    const sobe = vert.some((s) => s.sobe);
    const desce = vert.some((s) => !s.sobe);
    if (sobe && desce) return { x: n.l - 6, y: n.tp + 4, ancora: 'end' };
    if (sobe) return { x: n.cx, y: n.b + 16, ancora: 'middle' };
    return { x: n.cx, y: n.tp - 8, ancora: 'middle' };
  };

  return (
    <div className="bp-wrap" style={{ '--bp-min': `${Math.round(W * 0.8)}px` }}>
      <svg className="bp" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Fluxograma BPMN do processo ${p.titulo}`}>
        <defs>
          <marker id="bp-seta" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0 0L10 5L0 10z" className="bp-seta" />
          </marker>
        </defs>
        {p.lanes.map((l, i) => (
          <g key={l}>
            <rect x="0" y={i * LH} width={W} height={LH} className={i % 2 ? 'bp-raia par' : 'bp-raia'} />
            <rect x="0" y={i * LH} width={LW} height={LH} className="bp-raia-nome" />
            <text className="bp-ln" transform={`translate(${LW / 2 + 4} ${i * LH + LH / 2}) rotate(-90)`}>
              {l.toUpperCase()}
            </text>
          </g>
        ))}
        {setas.map((s) => (
          <path key={s.k} d={s.d} className="bp-fluxo" markerEnd="url(#bp-seta)" />
        ))}
        {Object.values(N).map((n) => {
          if (n.t === 'task') {
            const L = quebrar(n.lab, 17);
            return (
              <g key={n.id}>
                <rect x={n.l} y={n.tp} width="116" height="56" rx="9" className="bp-tarefa" />
                {L.map((s, i) => (
                  <text key={i} x={n.cx} y={n.cy + 4 + (i - (L.length - 1) / 2) * 13} className="bp-t">
                    {s}
                  </text>
                ))}
              </g>
            );
          }
          if (n.t === 'gw')
            return (
              <g key={n.id}>
                <path d={`M${n.cx} ${n.tp}L${n.r} ${n.cy}L${n.cx} ${n.b}L${n.l} ${n.cy}Z`} className="bp-gw" />
                <path d={`M${n.cx - 7} ${n.cy - 7}l14 14M${n.cx + 7} ${n.cy - 7}l-14 14`} className="bp-x" />
              </g>
            );
          return <circle key={n.id} cx={n.cx} cy={n.cy} r="16" className={n.t === 'end' ? 'bp-fim' : 'bp-inicio'} />;
        })}
        {Object.values(N)
          .filter((n) => n.t !== 'task')
          .map((n) =>
            n.t === 'gw' ? (
              (() => {
                const r = posRotuloGw(n);
                return (
                  <text key={n.id} x={r.x} y={r.y} className="bp-rot" style={{ textAnchor: r.ancora }}>
                    {n.lab}
                  </text>
                );
              })()
            ) : (
              quebrar(n.lab, 18).map((s, i) => (
                <text key={`${n.id}${i}`} x={n.cx} y={n.b + 14 + i * 12} className="bp-rot">
                  {s}
                </text>
              ))
            ),
          )}
        {setas
          .filter((s) => s.rot)
          .map((s) => (
            <text key={s.k} x={s.lp[0]} y={s.lp[1]} className="bp-rot forte">
              {s.rot}
            </text>
          ))}
      </svg>
    </div>
  );
}
