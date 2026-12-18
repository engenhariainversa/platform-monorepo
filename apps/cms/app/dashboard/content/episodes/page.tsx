"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useMutation, useQuery } from "@repo/graphql/react";
import {
  GET_EPISODES,
  CREATE_EPISODE,
  UPDATE_EPISODE,
  DELETE_EPISODE,
  REORDER_EPISODES,
  GET_EPISODES_BUTTON,
  UPSERT_EPISODES_BUTTON,
  uploadFile,
  getUploadUrl,
} from "@repo/graphql";
import type { Episode, EpisodesButton } from "@repo/types";

// Only absolute http(s) URLs are accepted: the value becomes the href of the
// episode card on the landing, so a relative path would resolve against the
// landing itself and a javascript:/data: value would be unsafe.
function isValidVideoUrl(value: string) {
  try {
    const { protocol } = new URL(value);
    return protocol === "http:" || protocol === "https:";
  } catch {
    return false;
  }
}

// The Apollo cache stores the `episodes` root field as the list of references
// it first received, and a reorder mutation only rewrites each episode's
// `order` — it never moves anything in that list. Re-sorting whatever the cache
// hands back is what makes a new sequence stick without a refetch.
function sortByOrder(episodes: Episode[]) {
  return [...episodes].sort((a, b) => a.order - b.order);
}

export default function EpisodesContentPage() {
  const [episodes, setEpisodes] = useState<Episode[]>([]);
  const [editing, setEditing] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const [videoUrlErrors, setVideoUrlErrors] = useState<
    Record<string, string | undefined>
  >({});
  const fileRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const { data, loading, refetch } = useQuery<{ episodes: Episode[] }>(
    GET_EPISODES,
  );

  useEffect(() => {
    if (data?.episodes) setEpisodes(sortByOrder(data.episodes));
  }, [data]);

  // Adding and removing an episode has to rewrite the cached `episodes` list,
  // not just the local one. That cached list is what the query watcher
  // broadcasts back into this component, and a reorder makes it broadcast: it
  // rewrites the `order` of every episode. Without these updates the broadcast
  // replaces local state with a list that never learned about the episode just
  // added — so it vanishes until a refresh refetches it.
  const [createEpisode] = useMutation<{ createEpisode: Episode }>(
    CREATE_EPISODE,
    {
      update(cache, { data: result }) {
        const created = result?.createEpisode;
        if (!created) return;
        cache.updateQuery<{ episodes: Episode[] }>(
          { query: GET_EPISODES },
          (prev) =>
            prev ? { episodes: [...prev.episodes, created] } : undefined,
        );
      },
    },
  );
  const [updateEpisode] = useMutation<{ updateEpisode: Episode }>(
    UPDATE_EPISODE,
  );
  const [deleteEpisode] = useMutation(DELETE_EPISODE, {
    update(cache, _result, { variables }) {
      const removedId = variables?.id;
      if (!removedId) return;
      cache.updateQuery<{ episodes: Episode[] }>(
        { query: GET_EPISODES },
        (prev) =>
          prev
            ? { episodes: prev.episodes.filter((ep) => ep.id !== removedId) }
            : undefined,
      );
    },
  });
  const [reorderEpisodes] = useMutation(REORDER_EPISODES);

  const handleCreate = async () => {
    if (episodes.length >= 4) return;
    try {
      const { data: result } = await createEpisode({
        variables: {
          input: {
            module: "MOD-XX • EP XX",
            title: "Novo Episódio",
            duration: "00:00",
          },
        },
      });
      // The list itself arrives through the cache update above; all that is
      // left here is opening the new row for editing.
      if (result?.createEpisode) {
        setEditing(result.createEpisode.id);
      }
    } catch (err) {
      console.error("Failed to create", err);
    }
  };

  const handleUpdate = async (id: string, field: string, value: string) => {
    setSaving(id);
    try {
      const { data: result } = await updateEpisode({
        variables: { id, input: { [field]: value } },
      });
      if (result?.updateEpisode) {
        const updated = result.updateEpisode;
        setEpisodes((prev) => prev.map((ep) => (ep.id === id ? updated : ep)));
      }
    } catch (err) {
      console.error("Failed to update", err);
    } finally {
      setSaving(null);
    }
  };

  // Validated on blur rather than on every keystroke: a half-typed URL is not
  // an error yet. An invalid value is kept in the input but never saved.
  const handleVideoUrlBlur = async (id: string, rawValue: string) => {
    const value = rawValue.trim();

    if (value !== "" && !isValidVideoUrl(value)) {
      setVideoUrlErrors((prev) => ({
        ...prev,
        [id]: "URL inválida. Use um endereço completo, começando com https://",
      }));
      return;
    }

    setVideoUrlErrors((prev) => ({ ...prev, [id]: undefined }));
    await handleUpdate(id, "videoUrl", value);
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Remover "${name}"?`)) return;
    try {
      await deleteEpisode({ variables: { id } });
      setEditing(null);
    } catch (err) {
      console.error("Failed to delete", err);
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const newIndex = index + direction;
    if (newIndex < 0 || newIndex >= episodes.length) return;
    const swapped = [...episodes];
    [swapped[index], swapped[newIndex]] = [swapped[newIndex], swapped[index]];
    // Renumber locally as well, matching what the backend is about to persist.
    // The broadcast that follows the mutation is re-sorted by `order`, so stale
    // numbers here would snap the list back to the previous sequence.
    const newOrder = swapped.map((ep, position) => ({
      ...ep,
      order: position,
    }));
    setEpisodes(newOrder);
    try {
      await reorderEpisodes({
        variables: { ids: newOrder.map((ep) => ep.id) },
      });
    } catch (err) {
      console.error("Failed to reorder", err);
      refetch();
    }
  };

  const handleUpload = async (
    epId: string,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(epId);
    try {
      const result = await uploadFile(file, "/api");
      await handleUpdate(epId, "imageUrl", result.url);
    } catch (err) {
      console.error("Upload failed", err);
    } finally {
      setUploading(null);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard/content"
            className="text-on-surface-variant hover:text-on-surface transition-colors"
          >
            ← Conteúdo
          </Link>
          <span className="text-outline-variant">/</span>
          <h1 className="font-headline text-2xl font-bold text-on-surface">
            Episódios Recentes
          </h1>
        </div>
      </div>

      {/* ── 1. Episodes ─────────────────────────────── */}
      <section className="space-y-4">
        <div className="flex items-center justify-between border-b border-outline-variant pb-3">
          <div>
            <h2 className="font-headline text-lg font-bold text-on-surface">
              Episódios
            </h2>
            <p className="text-on-surface-variant text-sm">
              {episodes.length}/4 episódios exibidos na landing
            </p>
          </div>
          <button
            onClick={handleCreate}
            disabled={episodes.length >= 4}
            className="bg-primary text-on-primary font-bold py-2 px-4 rounded-lg text-sm hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            + Adicionar Episódio
          </button>
        </div>

        {/* Episodes List */}
        <div className="space-y-4">
          {episodes.map((ep, index) => (
            <div
              key={ep.id}
              className="bg-surface-container rounded-xl border border-outline-variant overflow-hidden"
            >
              {/* Header row */}
              <div
                className="flex items-center gap-4 p-4 cursor-pointer hover:bg-surface-container-high transition-colors"
                onClick={() => setEditing(editing === ep.id ? null : ep.id)}
              >
                <div className="flex flex-col gap-1">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleMove(index, -1);
                    }}
                    disabled={index === 0}
                    className="text-on-surface-variant hover:text-on-surface disabled:opacity-30 text-xs"
                  >
                    ▲
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleMove(index, 1);
                    }}
                    disabled={index === episodes.length - 1}
                    className="text-on-surface-variant hover:text-on-surface disabled:opacity-30 text-xs"
                  >
                    ▼
                  </button>
                </div>

                <div className="w-20 h-12 bg-surface-container-high rounded overflow-hidden flex-shrink-0">
                  {ep.imageUrl ? (
                    <img
                      src={getUploadUrl(ep.imageUrl)}
                      alt={ep.title}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-on-surface-variant">
                      📷
                    </div>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <p className="text-xs font-code text-secondary">
                    {ep.module}
                  </p>
                  <p className="text-sm font-bold text-on-surface truncate">
                    {ep.title}
                  </p>
                </div>

                <span className="text-xs font-code text-on-surface-variant bg-surface-container-high px-2 py-1 rounded">
                  {ep.duration}
                </span>

                <span className="text-on-surface-variant text-sm">
                  {editing === ep.id ? "▼" : "▶"}
                </span>
              </div>

              {/* Edit Form */}
              {editing === ep.id && (
                <div className="border-t border-outline-variant p-5 space-y-4 bg-surface-container-lowest">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm text-on-surface-variant mb-1 font-label">
                        Módulo / Episódio
                      </label>
                      <input
                        type="text"
                        defaultValue={ep.module}
                        onBlur={(e) =>
                          handleUpdate(ep.id, "module", e.target.value)
                        }
                        className="w-full bg-surface-container-high border border-outline-variant rounded-lg px-4 py-2.5 text-on-surface focus:ring-2 focus:ring-primary focus:outline-none text-sm font-code"
                      />
                    </div>
                    <div>
                      <label className="block text-sm text-on-surface-variant mb-1 font-label">
                        Duração
                      </label>
                      <input
                        type="text"
                        defaultValue={ep.duration}
                        onBlur={(e) =>
                          handleUpdate(ep.id, "duration", e.target.value)
                        }
                        className="w-full bg-surface-container-high border border-outline-variant rounded-lg px-4 py-2.5 text-on-surface focus:ring-2 focus:ring-primary focus:outline-none text-sm font-code"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm text-on-surface-variant mb-1 font-label">
                      Título
                    </label>
                    <input
                      type="text"
                      defaultValue={ep.title}
                      onBlur={(e) =>
                        handleUpdate(ep.id, "title", e.target.value)
                      }
                      className="w-full bg-surface-container-high border border-outline-variant rounded-lg px-4 py-2.5 text-on-surface focus:ring-2 focus:ring-primary focus:outline-none text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-sm text-on-surface-variant mb-1 font-label">
                      Imagem
                    </label>
                    <div className="flex gap-3">
                      <input
                        type="text"
                        defaultValue={ep.imageUrl || ""}
                        onBlur={(e) =>
                          handleUpdate(ep.id, "imageUrl", e.target.value)
                        }
                        className="flex-1 bg-surface-container-high border border-outline-variant rounded-lg px-4 py-2.5 text-on-surface focus:ring-2 focus:ring-primary focus:outline-none text-sm font-code"
                        placeholder="/uploads/..."
                      />
                      <input
                        type="file"
                        ref={(el) => {
                          fileRefs.current[ep.id] = el;
                        }}
                        onChange={(e) => handleUpload(ep.id, e)}
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        className="hidden"
                      />
                      <button
                        onClick={() => fileRefs.current[ep.id]?.click()}
                        disabled={uploading === ep.id}
                        className="bg-secondary/15 text-secondary font-bold px-4 py-2 rounded-lg text-sm hover:bg-secondary/25 disabled:opacity-50"
                      >
                        {uploading === ep.id ? "..." : "Upload"}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm text-on-surface-variant mb-1 font-label">
                      URL do vídeo
                    </label>
                    <input
                      type="url"
                      defaultValue={ep.videoUrl || ""}
                      onBlur={(e) => handleVideoUrlBlur(ep.id, e.target.value)}
                      className={`w-full bg-surface-container-high border rounded-lg px-4 py-2.5 text-on-surface focus:ring-2 focus:outline-none text-sm font-code ${
                        videoUrlErrors[ep.id]
                          ? "border-error focus:ring-error"
                          : "border-outline-variant focus:ring-primary"
                      }`}
                      placeholder="https://youtube.com/watch?v=..."
                    />
                    {videoUrlErrors[ep.id] ? (
                      <p className="text-xs text-error mt-1">
                        {videoUrlErrors[ep.id]}
                      </p>
                    ) : (
                      <p className="text-xs text-on-surface-variant mt-1">
                        Destino do card na landing. Deixe em branco para manter o
                        card sem link.
                      </p>
                    )}
                  </div>

                  <div className="flex justify-between items-center pt-2">
                    {saving === ep.id && (
                      <span className="text-xs text-primary">Salvando...</span>
                    )}
                    <span />
                    <button
                      onClick={() => handleDelete(ep.id, ep.title)}
                      className="text-xs text-error hover:bg-error/10 px-3 py-1.5 rounded-lg transition-colors"
                    >
                      Remover episódio
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}

          {episodes.length === 0 && (
            <div className="bg-surface-container rounded-xl border border-outline-variant p-12 text-center">
              <span className="text-4xl mb-4 block">🎬</span>
              <p className="text-on-surface-variant">
                Nenhum episódio adicionado. Clique em &quot;Adicionar
                Episódio&quot; para começar.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* ── 2. Section CTA ──────────────────────────── */}
      <EpisodesButtonSection />
    </div>
  );
}

// Editor for the "Ver todos episódios" CTA rendered under the episodes grid on
// the landing. Singleton, saved with an explicit button (unlike the episode
// rows, which save on blur).
function EpisodesButtonSection() {
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [saved, setSaved] = useState(false);

  const { data, loading } = useQuery<{ episodesButton: EpisodesButton | null }>(
    GET_EPISODES_BUTTON,
  );

  useEffect(() => {
    if (data?.episodesButton) {
      setText(data.episodesButton.text);
      setUrl(data.episodesButton.url);
    }
  }, [data]);

  const [upsertEpisodesButton, { loading: saving }] = useMutation<{
    upsertEpisodesButton: EpisodesButton;
  }>(UPSERT_EPISODES_BUTTON);

  const handleSave = async () => {
    try {
      const { data: result } = await upsertEpisodesButton({
        variables: { input: { text, url } },
      });
      if (result?.upsertEpisodesButton) {
        setSaved(true);
        setTimeout(() => setSaved(false), 2000);
      }
    } catch (err) {
      console.error("Failed to save", err);
    }
  };

  // The landing hides the CTA entirely until both fields are filled in.
  const isConfigured = text.trim() !== "" && url.trim() !== "";

  return (
    <section className="space-y-4">
      <div className="border-b border-outline-variant pb-3">
        <h2 className="font-headline text-lg font-bold text-on-surface">
          Botão &quot;Ver todos episódios&quot;
        </h2>
        <p className="text-on-surface-variant text-sm">
          CTA exibido no topo da seção de episódios na landing.
        </p>
      </div>

      <div className="bg-surface-container rounded-xl border border-outline-variant p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm text-on-surface-variant mb-1 font-label">
              Texto do botão
            </label>
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              disabled={loading}
              placeholder="Ver todos episódios"
              className="w-full bg-surface-container-high border border-outline-variant rounded-lg px-4 py-2.5 text-on-surface focus:ring-2 focus:ring-primary focus:outline-none text-sm"
            />
          </div>
          <div>
            <label className="block text-sm text-on-surface-variant mb-1 font-label">
              URL de destino
            </label>
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              disabled={loading}
              placeholder="https://..."
              className="w-full bg-surface-container-high border border-outline-variant rounded-lg px-4 py-2.5 text-on-surface focus:ring-2 focus:ring-primary focus:outline-none text-sm font-code"
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-xs text-on-surface-variant">
            {isConfigured
              ? "O botão será exibido na landing."
              : "Preencha texto e URL para exibir o botão na landing."}
          </span>
          <div className="flex items-center gap-3">
            {saved && <span className="text-xs text-primary">Salvo!</span>}
            <button
              onClick={handleSave}
              disabled={saving || loading || !isConfigured}
              className="bg-primary text-on-primary font-bold py-2 px-4 rounded-lg text-sm hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? "Salvando..." : "Salvar"}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
