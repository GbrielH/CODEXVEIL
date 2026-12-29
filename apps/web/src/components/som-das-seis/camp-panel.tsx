'use client';

import { campEventLabel, changeCamp, type CampaignCamp } from '@codexveil/database';
import {
  CAMP_ACCESS,
  CAMP_AREAS,
  CAMP_ART,
  CAMP_EMPTY,
  CAMP_LIMITS,
  CAMP_STAR,
  campEditAction,
  campEditError,
  campImage,
  campMaterial,
  campMissing,
  campProgress,
  campTrail,
  type CampAction,
  type CampArea,
  type CampId,
  type CampMaterial,
  type CampNode,
} from '@codexveil/rpg-systems/som-das-seis';
import {
  Anvil,
  Bed,
  Binoculars,
  Check,
  Church,
  CookingPot,
  Cross,
  Droplets,
  Fence,
  Flame,
  Lock,
  Map as MapIcon,
  Minus,
  Plus,
  Sprout,
  Tent,
  Warehouse,
  X,
  type LucideIcon,
} from 'lucide-react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition, type CSSProperties } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/browser';
import { useRealtimeRefresh } from '@/lib/use-realtime';
import './camp.css';

const icons: Record<CampId, LucideIcon> = {
  mapas: MapIcon,
  deposito: Warehouse,
  curral: Fence,
  cozinha: CookingPot,
  oficina: Anvil,
  enfermaria: Cross,
  dormitorio: Bed,
  horta: Sprout,
  cerca: Fence,
  vigia: Binoculars,
  poco: Droplets,
  capela: Church,
};

function Trails({ camp, compact }: { camp: CampaignCamp; compact: boolean }) {
  const art = compact ? CAMP_ART.compact : CAMP_ART.wide;
  return (
    <svg
      className={`cv-camp-art ${compact ? 'cv-camp-narrow' : 'cv-camp-wide'}`}
      viewBox={compact ? '0 0 320 620' : '0 0 1000 600'}
      aria-hidden="true"
      preserveAspectRatio="none"
    >
      <g fill="none" stroke="#986536" strokeWidth="1.6" opacity=".42">
        <path d={art.coast} />
        <path d={art.mountains} strokeWidth="3" />
      </g>
      <path d={art.crosses} fill="none" stroke="#b12f19" strokeWidth="2.4" opacity=".65" />
      <g transform={art.compass}>
        <circle r="34" fill="none" stroke="#8b4b2c" strokeWidth="2" strokeDasharray="2 2" />
        <circle r="24" fill="none" stroke="#8b4b2c" />
        <path d={CAMP_STAR} fill="#a62215" stroke="#5b2817" strokeWidth="1.5" />
        <path d="M0 -42V0L-7 -8ZM42 0H0L8 7ZM0 42V0L7 8ZM-42 0H0L-8 -7Z" fill="#602719" />
        <g fontSize="13" fontWeight="bold" fill="#572d1b" textAnchor="middle">
          <text y="-46">N</text>
          <text y="55">S</text>
          <text x="-49" y="4">
            O
          </text>
          <text x="49" y="4">
            L
          </text>
        </g>
      </g>
      {CAMP_AREAS.map((node) => (
        <path
          key={node.id}
          d={campTrail(node, compact)}
          className={camp.areas[node.id].done ? 'cv-camp-lit' : undefined}
          fill="none"
          stroke="#b23424"
          strokeWidth={compact ? 2 : 3.5}
          strokeLinecap="round"
          strokeDasharray={compact ? '1 5' : '1 7'}
        />
      ))}
    </svg>
  );
}

function CampMap({ camp, open }: { camp: CampaignCamp; open: (node: CampNode) => void }) {
  return (
    <div className="cv-camp-frame">
      <div className="cv-camp-map" role="group" aria-label="Mapa das reformas">
        <Trails camp={camp} compact={false} />
        <Trails camp={camp} compact />
        <div className="cv-camp-center cv-camp-done" aria-label="Acampamento">
          <span className="cv-camp-diamond">
            <Tent size={43} strokeWidth={1.7} aria-hidden="true" />
            <Flame className="cv-camp-fire" size={19} aria-hidden="true" />
          </span>
          <strong>Acampamento</strong>
        </div>
        {CAMP_AREAS.map((node) => {
          const value = camp.areas[node.id];
          const progress = campProgress(value);
          const Icon = icons[node.id];
          const style = {
            '--camp-x': `${node.x}%`,
            '--camp-y': `${node.y}%`,
            '--camp-mx': `${node.mx}%`,
            '--camp-my': `${node.my}%`,
          } as CSSProperties;
          const state = value.done ? 'done' : progress.started ? 'started' : 'closed';
          return (
            <button
              key={node.id}
              type="button"
              className={`cv-camp-node cv-camp-${state}`}
              style={style}
              onClick={() => open(node)}
              aria-label={`${node.name}, ${progress.state}`}
              aria-haspopup="dialog"
            >
              <span className="cv-camp-diamond">
                <Icon size={27} strokeWidth={2.2} aria-hidden="true" />
                {!value.done && !progress.started ? (
                  <Lock className="cv-camp-lock" size={14} aria-hidden="true" />
                ) : null}
              </span>
              <strong>{node.name}</strong>
              {value.done ? (
                <span className="cv-camp-count">Reformada</span>
              ) : progress.started ? (
                <span className="cv-camp-count">{progress.count}</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function CampEditor({
  draft,
  setDraft,
  busy,
  stale,
  save,
}: {
  draft: CampArea;
  setDraft: (value: CampArea | null) => void;
  busy: boolean;
  stale: boolean;
  save: () => void;
}) {
  const error = campEditError(draft);
  function update(index: number, changes: Partial<CampMaterial>) {
    setDraft({
      ...draft,
      items: draft.items.map((item, i) => (i === index ? { ...item, ...changes } : item)),
    });
  }

  return (
    <fieldset className="cv-camp-stack" disabled={busy}>
      <label>
        O que esta reforma traz
        <textarea
          rows={4}
          maxLength={CAMP_LIMITS.text}
          value={draft.text}
          onChange={(event) => setDraft({ ...draft, text: event.target.value })}
        />
      </label>
      {draft.items.map((item, index) => (
        <fieldset className="cv-camp-edit-item" key={index}>
          <legend>Material {index + 1}</legend>
          <label>
            Nome
            <input
              value={item.name}
              maxLength={CAMP_LIMITS.name}
              onChange={(event) => update(index, { name: event.target.value })}
            />
          </label>
          <div className="cv-camp-pair">
            <label>
              Tem
              <input
                type="number"
                min={0}
                max={item.need}
                value={Number.isNaN(item.have) ? '' : item.have}
                onChange={(event) => update(index, { have: event.target.valueAsNumber })}
              />
            </label>
            <label>
              Precisa
              <input
                type="number"
                min={1}
                max={CAMP_LIMITS.quantity}
                value={Number.isNaN(item.need) ? '' : item.need}
                onChange={(event) => update(index, { need: event.target.valueAsNumber })}
              />
            </label>
          </div>
          <label>
            Dica quando faltar
            <input
              maxLength={CAMP_LIMITS.hint}
              value={item.hint}
              onChange={(event) => update(index, { hint: event.target.value })}
            />
          </label>
          <button
            type="button"
            className="cv-camp-secondary"
            onClick={() => setDraft({ ...draft, items: draft.items.filter((_, i) => i !== index) })}
          >
            Remover material
          </button>
        </fieldset>
      ))}
      <button
        type="button"
        className="cv-camp-secondary"
        disabled={draft.items.length >= CAMP_LIMITS.items}
        onClick={() => setDraft({ ...draft, items: [...draft.items, campMaterial()] })}
      >
        Adicionar material
      </button>
      {stale ? (
        <p role="alert">A área mudou. Cancele a edição e abra a ficha atualizada.</p>
      ) : error ? (
        <p role="alert">{error}</p>
      ) : null}
      <div className="cv-camp-pair">
        <button type="button" className="cv-camp-secondary" onClick={() => setDraft(null)}>
          Cancelar
        </button>
        <button
          type="button"
          className="cv-camp-primary"
          disabled={Boolean(error) || stale}
          onClick={save}
        >
          Salvar ficha
        </button>
      </div>
    </fieldset>
  );
}

function AreaDialog({
  camp,
  node,
  close,
  busy,
  message,
  send,
}: {
  camp: CampaignCamp;
  node: CampNode;
  close: () => void;
  busy: boolean;
  message: string;
  send: (action: CampAction) => Promise<boolean>;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<CampArea | null>(null);
  const [zoom, setZoom] = useState(false);
  const [failed, setFailed] = useState(false);
  const value = camp.areas[node.id];
  const progress = campProgress(value);
  const image = campImage(node);
  const canMark = camp.active && (camp.isGm || camp.playersEnabled);
  const canEdit = camp.active && camp.isGm;

  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  function dismiss() {
    if (busy) return;
    if (zoom) {
      setZoom(false);
      return;
    }
    if (draft && !window.confirm('Descartar as alterações desta ficha?')) return;
    close();
  }

  function mark(index: number, delta: -1 | 1) {
    void send({ action: 'mark', area: node.id, edition: value.edition, index, delta });
  }

  function finish() {
    const question = value.done
      ? `Desfazer a reforma de ${node.name}? Os materiais serão mantidos.`
      : `Confirmar a reforma de ${node.name}?`;
    if (window.confirm(question)) {
      void send({
        action: value.done ? 'undo' : 'finish',
        area: node.id,
        version: value.version,
      });
    }
  }

  return (
    <dialog
      ref={dialog}
      className={`cv-camp-dialog ${zoom ? 'cv-camp-zoom' : ''}`}
      aria-labelledby="camp-area-title"
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
    >
      <div className="cv-camp-dialog-head">
        <h2 id="camp-area-title">{node.name}</h2>
        <button
          type="button"
          className="cv-camp-icon"
          aria-label={zoom ? 'Voltar à reforma' : 'Fechar painel'}
          onClick={dismiss}
          disabled={busy}
        >
          <X size={22} />
        </button>
      </div>
      <div className="cv-camp-stack">
        {message ? <p role="alert">{message}</p> : null}
        {zoom && image ? (
          <button type="button" onClick={() => setZoom(false)} aria-label="Diminuir ficha">
            <Image
              unoptimized
              src={image}
              alt={`Ficha de materiais de ${node.name}`}
              width={1600}
              height={1200}
              className="cv-camp-image"
            />
          </button>
        ) : draft && canEdit ? (
          <CampEditor
            draft={draft}
            setDraft={setDraft}
            busy={busy}
            stale={draft.version !== value.version}
            save={() => {
              void send(campEditAction(node.id, draft)).then((ok) => {
                if (ok) setDraft(null);
              });
            }}
          />
        ) : (
          <>
            <p className="cv-camp-status" aria-live="polite">
              {progress.state}
            </p>
            <section>
              <h3>O que esta reforma traz</h3>
              <p className="whitespace-pre-wrap">
                {value.text || 'O mestre ainda não descreveu esta reforma.'}
              </p>
            </section>
            <section className="cv-camp-stack">
              <h3>Materiais · tem / precisa</h3>
              {!value.items.length ? <p>{CAMP_EMPTY}</p> : null}
              {value.items.map((item, index) => {
                const missing = campMissing(item);
                return (
                  <div className="cv-camp-material" key={index}>
                    <div>
                      <strong>{item.name}</strong>
                      {missing ? (
                        <p className="cv-camp-missing">{missing}</p>
                      ) : (
                        <p className="cv-camp-complete">Reunido</p>
                      )}
                    </div>
                    <div className="cv-camp-step">
                      {canMark && !value.done ? (
                        <button
                          type="button"
                          className="cv-camp-icon"
                          disabled={busy || item.have === 0}
                          onClick={() => mark(index, -1)}
                          aria-label={`Diminuir ${item.name}`}
                        >
                          <Minus size={18} />
                        </button>
                      ) : null}
                      <span aria-label={`${item.have} de ${item.need}`}>
                        {item.have} / {item.need}
                      </span>
                      {canMark && !value.done ? (
                        <button
                          type="button"
                          className="cv-camp-icon"
                          disabled={busy || item.have >= item.need}
                          onClick={() => mark(index, 1)}
                          aria-label={`Aumentar ${item.name}`}
                        >
                          <Plus size={18} />
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </section>
            {image && !failed ? (
              <button
                type="button"
                className="cv-camp-sheet"
                onClick={() => setZoom(true)}
                aria-label={`Ampliar ficha de ${node.name}`}
              >
                <Image
                  unoptimized
                  src={image}
                  width={900}
                  height={675}
                  alt={`Ficha de materiais de ${node.name}`}
                  className="cv-camp-image"
                  onError={() => setFailed(true)}
                />
                Ampliar ficha
              </button>
            ) : null}
            {canEdit ? (
              <button
                type="button"
                className="cv-camp-secondary"
                disabled={busy}
                onClick={() => setDraft(value)}
              >
                Editar texto e materiais
              </button>
            ) : null}
            {!value.done ? (
              <button
                type="button"
                className="cv-camp-primary"
                disabled={!canMark || !progress.canFinish || busy}
                onClick={finish}
              >
                Fazer a reforma
              </button>
            ) : canEdit ? (
              <button type="button" className="cv-camp-secondary" disabled={busy} onClick={finish}>
                Desfazer reforma
              </button>
            ) : null}
            {!canMark ? (
              <p>
                {camp.active ? 'Só o mestre pode alterar os materiais.' : 'Campanha arquivada.'}
              </p>
            ) : null}
          </>
        )}
      </div>
    </dialog>
  );
}

export function CampPanel({ camp }: { camp: CampaignCamp }) {
  const router = useRouter();
  const [selected, setSelected] = useState<CampNode | null>(null);
  const [saving, setSaving] = useState(false);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState('');
  const busy = saving || pending;
  const completed = CAMP_AREAS.filter((node) => camp.areas[node.id].done).length;

  function refresh() {
    startTransition(() => router.refresh());
  }

  useRealtimeRefresh(
    `acampamento:${camp.campaignId}`,
    [{ table: 'sds_camps', filter: `campaign_id=eq.${camp.campaignId}` }],
    refresh,
  );

  async function send(action: CampAction): Promise<boolean> {
    if (busy) return false;
    setSaving(true);
    setMessage('');
    try {
      await changeCamp(getSupabaseBrowserClient(), camp.campaignId, action);
      refresh();
      return true;
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Não foi possível salvar a reforma.');
      refresh();
      return false;
    } finally {
      setSaving(false);
    }
  }

  function open(node: CampNode) {
    setMessage('');
    setSelected(node);
  }

  return (
    <section className="cv-camp sds-theme">
      <header className="cv-camp-heading">
        <div>
          <p className="eyebrow">O Som das Seis · {completed} de 12 reformas</p>
          <h2>Acampamento</h2>
          <p>Escolha uma área para conferir os materiais e fazer a reforma.</p>
        </div>
        {camp.isGm && camp.active ? (
          <label className="cv-camp-access">
            <input
              type="checkbox"
              checked={camp.playersEnabled}
              disabled={busy}
              onChange={(event) => void send({ action: 'access', enabled: event.target.checked })}
            />
            {CAMP_ACCESS}
          </label>
        ) : null}
      </header>
      {!selected && message ? <p role="alert">{message}</p> : null}
      <CampMap camp={camp} open={open} />
      <div className="cv-camp-legend">
        <span>
          <Lock size={15} /> Fechada
        </span>
        <span>◈ Em andamento</span>
        <span>
          <Check size={16} /> Reformada
        </span>
      </div>
      <div className="cv-camp-list">
        {CAMP_AREAS.map((node) => {
          const value = camp.areas[node.id];
          const Icon = icons[node.id];
          return (
            <button type="button" key={node.id} onClick={() => open(node)} aria-haspopup="dialog">
              <Icon size={22} aria-hidden="true" />
              <span>
                <strong>{node.name}</strong>
                <small>{campProgress(value).state}</small>
              </span>
              {value.done ? <Check size={19} aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>
      <section className="cv-camp-history">
        <h3>Últimas mudanças</h3>
        {!camp.history.length ? <p>Ainda não houve mudanças no acampamento.</p> : null}
        {camp.history.map((event, index) => (
          <div key={`${event.at}-${index}`}>
            <span>{campEventLabel(event)}</span>
            <time dateTime={event.at}>
              {new Date(event.at).toLocaleString('pt-BR', {
                timeZone: 'America/Sao_Paulo',
                dateStyle: 'short',
                timeStyle: 'short',
              })}
            </time>
          </div>
        ))}
      </section>
      {selected ? (
        <AreaDialog
          key={selected.id}
          node={selected}
          camp={camp}
          busy={busy}
          message={message}
          send={send}
          close={() => {
            setSelected(null);
            setMessage('');
          }}
        />
      ) : null}
    </section>
  );
}
