"use client";

import { useState, type FormEvent } from "react";
import { Alert, Field, Modal } from "@/components/ui";
import { api, ApiError, errorMessage } from "@/lib/api";
import { SPACE_TYPE_LABEL, SPACE_TYPES } from "@/lib/format";
import type { Space, SpaceType } from "@/lib/types";

type Props = {
  /** Espaço a editar; ausente = criar um novo. */
  space?: Space;
  onClose: () => void;
  onSaved: (space: Space) => void;
};

/** Modal de cadastro/edição de um espaço (POST /spaces ou PUT /spaces/:id). */
export function SpaceFormModal({ space, onClose, onSaved }: Props) {
  const editing = Boolean(space);
  const [name, setName] = useState(space?.name ?? "");
  const [type, setType] = useState<SpaceType>(space?.type ?? "COWORKING");
  const [capacity, setCapacity] = useState(space ? String(space.capacity) : "1");
  const [description, setDescription] = useState(space?.description ?? "");
  const [terms, setTerms] = useState(space?.terms_of_use ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Validação simples antes de chamar a API
  function validate(): string | null {
    if (name.trim().length < 3) return "Informe um nome com pelo menos 3 caracteres.";
    const cap = Number(capacity);
    if (!Number.isInteger(cap) || cap < 1) return "A capacidade deve ser um número inteiro maior ou igual a 1.";
    return null;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }

    const body = {
      name: name.trim(),
      type,
      capacity: Number(capacity),
      description: description.trim() || null,
      terms_of_use: terms.trim() || null,
    };

    setSaving(true);
    setError(null);
    try {
      const saved = space
        ? await api<Space>(`/spaces/${space.id}`, { method: "PUT", body })
        : await api<Space>("/spaces", { method: "POST", body });
      onSaved(saved);
    } catch (e) {
      // 409 = nome já usado por outro espaço
      setError(
        e instanceof ApiError && e.status === 409
          ? "Já existe um espaço com esse nome. Escolha outro nome."
          : errorMessage(e),
      );
      setSaving(false);
    }
  }

  const formId = editing ? "form-editar-espaco" : "form-novo-espaco";

  return (
    <Modal
      title={editing ? "Editar espaço" : "Novo espaço"}
      subtitle={editing ? space?.name : "Cadastre um espaço para aparecer no catálogo de reservas."}
      // Enquanto salva, não deixa fechar (Esc ou clique fora)
      onClose={() => !saving && onClose()}
      footer={
        <>
          <button className="btn btn-secondary" type="button" onClick={onClose} disabled={saving}>
            Cancelar
          </button>
          <button className="btn btn-primary" type="submit" form={formId} disabled={saving}>
            {saving ? "Salvando..." : editing ? "Salvar alterações" : "Cadastrar espaço"}
          </button>
        </>
      }
    >
      <form id={formId} className="form-grid" onSubmit={handleSubmit} noValidate>
        {error && (
          <div className="field-full">
            <Alert tone="error">{error}</Alert>
          </div>
        )}
        <Field label="Nome" full>
          <input
            className="input"
            value={name}
            maxLength={120}
            required
            autoFocus
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field label="Tipo">
          <select className="select" value={type} onChange={(e) => setType(e.target.value as SpaceType)}>
            {SPACE_TYPES.map((t) => (
              <option key={t} value={t}>
                {SPACE_TYPE_LABEL[t]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Capacidade (pessoas)">
          <input
            className="input"
            type="number"
            min={1}
            step={1}
            value={capacity}
            required
            onChange={(e) => setCapacity(e.target.value)}
          />
        </Field>
        <Field label="Descrição" hint="Aparece no catálogo para os solicitantes." full>
          <textarea
            className="textarea"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
        <Field label="Termos de uso" hint="Regras que o solicitante precisa seguir ao usar o espaço." full>
          <textarea className="textarea" rows={3} value={terms} onChange={(e) => setTerms(e.target.value)} />
        </Field>
      </form>
    </Modal>
  );
}
