import React from "react";
// Biblioteca de processos — a mesma estante 3D de livros da Biblioteca do Hub (portada da estante "complete-shelf",
// mintdotgg/mint-playground, MIT). Ao abrir um livro, um pop-up mostra primeiro o fluxograma BPMN e depois como funciona.
import { useEffect, useMemo, useRef, useState } from "react";
const Estante = React.lazy(() => import("./Estante"));
import { PROCESSOS } from "../../lib/processos.js";
import Bpmn from "../../components/Bpmn.jsx";

function PopProcesso({ indice, onClose }) {
  const [passo, setPasso] = useState(1);
  const p = indice === null ? null : PROCESSOS[indice];
  return (
    <Modal
      open={!!p}
      onClose={onClose}
      wide
      title={p ? p.titulo : ""}
      sub={p ? `${p.cod} · dono: ${p.dono} · participam: ${p.part}` : ""}
    >
      {p && (
        <div className="pop-proc">
          <div
            className="seg pop-passos"
            role="group"
            aria-label="Partes do processo"
          >
            <button
              type="button"
              className={passo === 1 ? "active" : ""}
              aria-pressed={passo === 1}
              onClick={() => setPasso(1)}
            >
              1 · Fluxograma BPMN
            </button>
            <button
              type="button"
              className={passo === 2 ? "active" : ""}
              aria-pressed={passo === 2}
              onClick={() => setPasso(2)}
            >
              2 · Como funciona
            </button>
          </div>
          {passo === 1 ? (
            <>
              <Bpmn processo={p} />
              <p className="card-sub bp-legenda">
                Raias = quem executa · círculo fino = início · círculo grosso =
                fim · losango com × = decisão. No celular, arraste o fluxograma
                para o lado.
              </p>
              <div className="pop-nav">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setPasso(2)}
                >
                  Próximo: como funciona ›
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="pop-ficha">
                <div>
                  <b>Objetivo</b>
                  {p.obj}
                </div>
                <div>
                  <b>Entradas</b>
                  {p.ent}
                </div>
                <div>
                  <b>Saídas</b>
                  {p.sai}
                </div>
                <div>
                  <b>Indicadores</b>
                  {p.ind}
                </div>
              </div>
              <ol className="pop-etapas">
                {p.etapas.map(([t, quem, txt]) => (
                  <li key={t}>
                    <div>
                      <b>{t}</b>
                      <span className="chip outline">{quem}</span>
                    </div>
                    <p>{txt}</p>
                  </li>
                ))}
              </ol>
              <div className="pop-nav">
                <button
                  type="button"
                  className="btn"
                  onClick={() => setPasso(1)}
                >
                  ‹ Ver o fluxograma
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

export default function Biblioteca() {
  const inicial = 0;
  const [show, toggle] = useState(false);
  const [aberto, setAberto] = useState(null);
  return (
    <div className="view">
      <div className="between">
        <span className="hud-label">
          6 processos • Abra um livro para ver o BPMN
        </span>
        <button onClick={() => toggle(!show)}>
          {show ? "Estante 3D" : "Girar livros"}
        </button>
      </div>
      {show ? (
        <React.Suspense fallback={<p>Preparando visualização 3D…</p>}>
          <Estante onAbrir={setAberto} inicial={inicial} fallback={toggle} />
        </React.Suspense>
      ) : (
        <div className="rack" aria-label="Estante 3D">
          {PROCESSOS.map((p, i) => (
            <div className="bay" key={p.cod}>
              <button
                className="volume proc-card"
                onClick={() => setAberto(i)}
                aria-label={"Abrir " + p.titulo}
              >
                <span className="spine" aria-hidden="true">
                  {p.cod}
                </span>
                <span className="paper" />
                <span className="back" />
                <span className="cover">
                  <small>{p.cod}　/　SUPPLY</small>
                  <b>{p.titulo}</b>
                  <span>{p.dono} ↗</span>
                </span>
              </button>
            </div>
          ))}
        </div>
      )}
      <PopProcesso
        key={aberto}
        indice={aberto}
        onClose={() => setAberto(null)}
      />
    </div>
  );
}

function Modal({ open, onClose, title, sub, children }) {
  const ref = useRef();
  useEffect(() => {
    if (open) ref.current.showModal();
  }, [open]);
  return open ? (
    <dialog ref={ref} onCancel={onClose}>
      <button className="close" aria-label="Fechar" onClick={onClose}>
        ×
      </button>
      <h2>{title}</h2>
      <p>{sub}</p>
      {children}
    </dialog>
  ) : null;
}
