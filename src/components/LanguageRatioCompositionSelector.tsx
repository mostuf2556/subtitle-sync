import React, { useEffect, useRef, useState } from "react";
import {
  Sliders,
  BookmarkCheck,
  Plus,
  Check,
  Trash2,
  X,
  Edit2,
  RotateCw,
  Copy,
  Settings2,
} from "lucide-react";
import {
  type LanguageRatioComposition,
  getStoredRatioCompositions,
} from "@/utils/ratioCompositionsManager";
import type { PickWordStrategy, SectionOrder } from "@/lib/playback-preferences";

export interface LanguageRatioCompositionSelectorProps {
  activeCompositionId: string;
  onSelectComposition: (composition: LanguageRatioComposition) => void;
  onSaveProfile?: (name: string) => void;
  onUpdateProfile?: (id: string, updates: Partial<LanguageRatioComposition>) => void;
  onDuplicateProfile?: (id: string) => void;
  onDeleteProfile?: (id: string) => void;
  compositions?: LanguageRatioComposition[];
  className?: string;
  compact?: boolean;
}

const SECTION_ORDER_OPTIONS: { value: SectionOrder; label: string }[] = [
  { value: "before", label: "Before Video" },
  { value: "in-between", label: "In-Between (Pause)" },
  { value: "after", label: "After Video" },
];

/**
 * LanguageRatioCompositionSelector
 *
 * Shared dropdown & profile manager (used in Developer Mode, Beginner Mode,
 * User Mode, and Video Playground) that lets users select, save, duplicate,
 * rename, edit, update, and delete language learning goal profiles.
 */
export const LanguageRatioCompositionSelector: React.FC<
  LanguageRatioCompositionSelectorProps
> = React.memo(({
  activeCompositionId,
  onSelectComposition,
  onSaveProfile,
  onUpdateProfile,
  onDuplicateProfile,
  onDeleteProfile,
  compositions: propCompositions,
  className = "",
}) => {
  const [isAdding, setIsAdding] = useState(false);
  const [profileName, setProfileName] = useState("");
  const [isEditingName, setIsEditingName] = useState(false);
  const [editedName, setEditedName] = useState("");
  const [isEditingProfile, setIsEditingProfile] = useState(false);

  // Full edit panel state
  const [draftName, setDraftName] = useState("");
  const [draftRatios, setDraftRatios] = useState<Record<string, number>>({});
  const [draftRates, setDraftRates] = useState<Record<string, number>>({});
  const [draftMaxWords, setDraftMaxWords] = useState<string>("");
  const [draftSkipIncomplete, setDraftSkipIncomplete] = useState<boolean>(false);
  const [draftSectionOrder, setDraftSectionOrder] = useState<SectionOrder | "">("");
  const [draftPickWordStrategy, setDraftPickWordStrategy] = useState<PickWordStrategy | "">("");
  const [draftWordTranslationLang, setDraftWordTranslationLang] = useState<string>("");

  const editInputRef = useRef<HTMLInputElement>(null);
  const saveInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditingName) {
      editInputRef.current?.focus({ preventScroll: true });
    }
  }, [isEditingName]);

  useEffect(() => {
    if (isAdding) {
      saveInputRef.current?.focus({ preventScroll: true });
    }
  }, [isAdding]);

  const compositions = propCompositions || getStoredRatioCompositions();
  const activeComp =
    compositions.find((c) => c.id === activeCompositionId) || compositions[0];

  // Close edit panel if active profile changes externally
  useEffect(() => {
    if (isEditingProfile && activeComp) {
      setDraftName(activeComp.name);
      setDraftRatios({ ...activeComp.ratios });
      setDraftRates(activeComp.rates ? { ...activeComp.rates } : {});
      setDraftMaxWords(
        typeof activeComp.maxWordsPerSentence === "number"
          ? String(activeComp.maxWordsPerSentence)
          : "",
      );
      setDraftSkipIncomplete(Boolean(activeComp.skipIncompleteSentences));
      setDraftSectionOrder(activeComp.sectionOrder || "");
      setDraftPickWordStrategy(activeComp.pickWordStrategy || "");
      setDraftWordTranslationLang(activeComp.wordTranslationLanguage || "");
    }
  }, [activeComp?.id, isEditingProfile]);

  const handleOpenEditPanel = () => {
    if (!activeComp) return;
    setDraftName(activeComp.name);
    setDraftRatios({ ...activeComp.ratios });
    setDraftRates(activeComp.rates ? { ...activeComp.rates } : {});
    setDraftMaxWords(
      typeof activeComp.maxWordsPerSentence === "number"
        ? String(activeComp.maxWordsPerSentence)
        : "",
    );
    setDraftSkipIncomplete(Boolean(activeComp.skipIncompleteSentences));
    setDraftSectionOrder(activeComp.sectionOrder || "");
    setDraftPickWordStrategy(activeComp.pickWordStrategy || "");
    setDraftWordTranslationLang(activeComp.wordTranslationLanguage || "");
    setIsAdding(false);
    setIsEditingName(false);
    setIsEditingProfile((prev) => !prev);
  };

  const handleConfirmSave = () => {
    const trimmed = profileName.trim();
    if (!trimmed) return;
    if (onSaveProfile) {
      onSaveProfile(trimmed);
    }
    setProfileName("");
    setIsAdding(false);
  };

  const handleConfirmEditName = () => {
    const trimmed = editedName.trim();
    if (!trimmed || !activeComp) return;
    if (onUpdateProfile) {
      onUpdateProfile(activeComp.id, { name: trimmed });
    }
    setIsEditingName(false);
    setEditedName("");
  };

  const handleUpdateCurrentProfile = () => {
    if (!activeComp || activeComp.isBuiltIn || !onUpdateProfile) return;
    onUpdateProfile(activeComp.id, {});
  };

  const handleDuplicate = () => {
    if (!activeComp || !onDuplicateProfile) return;
    onDuplicateProfile(activeComp.id);
    setIsEditingName(false);
    setIsAdding(false);
  };

  const handleSaveEditPanel = () => {
    if (!activeComp || activeComp.isBuiltIn || !onUpdateProfile) return;
    const cleanName = draftName.trim() || activeComp.name;
    const cleanRatios: Record<string, number> = {};
    for (const [k, v] of Object.entries(draftRatios)) {
      if (typeof v === "number" && Number.isFinite(v) && v > 0) {
        cleanRatios[k] = Math.max(1, Math.round(v));
      }
    }
    const cleanRates: Record<string, number> = {};
    for (const [k, v] of Object.entries(draftRates)) {
      if (typeof v === "number" && Number.isFinite(v) && v >= 0.25 && v <= 4) {
        cleanRates[k] = Math.round(v * 100) / 100;
      }
    }
    const parsedMaxWords = draftMaxWords.trim()
      ? Math.max(0, Math.round(Number(draftMaxWords)))
      : undefined;

    const updates: Partial<LanguageRatioComposition> = {
      name: cleanName,
      ratios: Object.keys(cleanRatios).length > 0 ? cleanRatios : activeComp.ratios,
      skipIncompleteSentences: draftSkipIncomplete,
    };
    if (Object.keys(cleanRates).length > 0) {
      updates.rates = cleanRates;
    }
    if (parsedMaxWords !== undefined && Number.isFinite(parsedMaxWords)) {
      updates.maxWordsPerSentence = parsedMaxWords;
    }
    if (draftSectionOrder) {
      updates.sectionOrder = draftSectionOrder;
    }
    if (draftPickWordStrategy) {
      updates.pickWordStrategy = draftPickWordStrategy;
    }
    if (draftWordTranslationLang.trim()) {
      updates.wordTranslationLanguage = draftWordTranslationLang.trim().toLowerCase();
    }

    onUpdateProfile(activeComp.id, updates);
    setIsEditingProfile(false);
  };

  const ratioEntries = Object.entries(draftRatios);
  const rateEntries = Object.entries(draftRates);

  return (
    <div
      data-testid="ratio-compositions-selector-container"
      id="ratio-compositions-selector-container"
      className={`inline-flex flex-col gap-1.5 p-2 rounded-lg border border-border/80 bg-card/85 text-xs shadow-xs backdrop-blur-xs ${className}`}
    >
      {/* Profile Name Set On Top */}
      <div
        data-testid="profile-name-top-bar"
        className="flex items-center justify-between gap-1.5 border-b border-border/40 pb-1 w-full"
      >
        <div className="flex items-center gap-1.5 text-muted-foreground min-w-0">
          <Sliders className="h-3 w-3 text-primary shrink-0" />
          <span
            data-testid="profile-name-top-label"
            className="font-semibold text-foreground text-[10px] uppercase tracking-wider"
          >
            Profile:
          </span>
          <span
            data-testid="active-profile-name-text"
            className="font-bold text-xs text-primary truncate max-w-[180px]"
            title={activeComp?.name}
          >
            {activeComp?.name || "Standard (Even)"}
          </span>
        </div>
        <span className="text-[9px] font-mono font-medium px-1.5 py-0.2 rounded bg-primary/10 text-primary shrink-0">
          {activeComp?.isBuiltIn ? "Preset" : "Custom"}
        </span>
      </div>

      <div className="flex items-center flex-wrap gap-1.5">
        <div className="relative inline-flex items-center">
          <select
            data-testid="ratio-compositions-dropdown"
            id="ratio-compositions-dropdown"
            aria-label="Language learning profiles and ratio compositions dropdown"
            value={activeComp?.id || ""}
            onChange={(e) => {
              const selected = compositions.find((c) => c.id === e.target.value);
              if (selected) {
                onSelectComposition(selected);
              }
            }}
            className="rounded-md border border-input bg-background/95 hover:bg-background px-2.5 py-1 pr-6 text-xs font-medium text-foreground transition-colors shadow-2xs focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer max-w-[210px] truncate"
          >
            {compositions.map((comp) => {
              return (
                <option key={comp.id} value={comp.id}>
                  {comp.name} {comp.isBuiltIn ? "(Preset)" : "(Custom Profile)"}
                </option>
              );
            })}
          </select>
        </div>

        {/* Duplicate button (available for both built-in presets and custom profiles) */}
        {activeComp && onDuplicateProfile && !isEditingName && (
          <button
            type="button"
            data-testid="duplicate-profile-button"
            onClick={handleDuplicate}
            className="inline-flex items-center gap-1 p-1 px-1.5 rounded border border-border/60 bg-background/70 hover:bg-primary/15 text-muted-foreground hover:text-primary transition-colors shrink-0 text-[11px]"
            title={`Duplicate "${activeComp.name}" into an editable custom profile`}
            aria-label={`Duplicate profile ${activeComp.name}`}
          >
            <Copy className="h-3 w-3" />
            <span className="hidden sm:inline">Duplicate</span>
          </button>
        )}

        {/* Edit profile button (opens full inline editor; presets offer duplicate-to-edit) */}
        {activeComp && (onUpdateProfile || onDuplicateProfile) && !isEditingName && (
          <button
            type="button"
            data-testid="open-edit-profile-button"
            onClick={handleOpenEditPanel}
            aria-expanded={isEditingProfile}
            className={`inline-flex items-center gap-1 p-1 px-1.5 rounded border transition-colors shrink-0 text-[11px] ${
              isEditingProfile
                ? "border-primary/40 bg-primary/15 text-primary"
                : "border-border/60 bg-background/70 hover:bg-primary/15 text-muted-foreground hover:text-primary"
            }`}
            title={
              activeComp.isBuiltIn
                ? `View/duplicate "${activeComp.name}" to edit`
                : `Edit profile "${activeComp.name}"`
            }
            aria-label={`Edit profile ${activeComp.name}`}
          >
            <Settings2 className="h-3 w-3" />
            <span className="hidden sm:inline">Edit</span>
          </button>
        )}

        {/* Update & Rename controls for custom profiles */}
        {!activeComp?.isBuiltIn && onUpdateProfile && !isEditingName && (
          <>
            <button
              type="button"
              data-testid="update-active-profile-button"
              onClick={handleUpdateCurrentProfile}
              className="p-1 rounded hover:bg-primary/20 text-muted-foreground hover:text-primary transition-colors shrink-0"
              title={`Update profile "${activeComp.name}" with current settings & speech rates`}
              aria-label={`Update profile ${activeComp.name} with current settings`}
            >
              <RotateCw className="h-3 w-3" />
            </button>
            <button
              type="button"
              data-testid="edit-profile-name-button"
              onClick={() => {
                setEditedName(activeComp.name);
                setIsEditingName(true);
              }}
              className="p-1 rounded hover:bg-primary/20 text-muted-foreground hover:text-primary transition-colors shrink-0"
              title={`Rename profile "${activeComp.name}"`}
              aria-label={`Rename profile ${activeComp.name}`}
            >
              <Edit2 className="h-3 w-3" />
            </button>
          </>
        )}

        {/* Inline Rename Form */}
        {isEditingName && (
          <div
            data-testid="edit-profile-name-form"
            className="inline-flex items-center gap-1 bg-background/90 px-1.5 py-0.5 rounded border border-border"
          >
            <input
              ref={editInputRef}
              type="text"
              data-testid="edit-profile-name-input"
              value={editedName}
              onChange={(e) => setEditedName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleConfirmEditName();
                if (e.key === "Escape") {
                  setIsEditingName(false);
                  setEditedName("");
                }
              }}
              className="h-6 w-28 px-1.5 text-[11px] rounded bg-muted/30 border-none focus:outline-hidden focus:ring-1 focus:ring-primary"
            />
            <button
              type="button"
              data-testid="confirm-edit-profile-button"
              onClick={handleConfirmEditName}
              disabled={!editedName.trim()}
              className="p-1 rounded bg-primary/20 text-primary hover:bg-primary/30 transition-colors disabled:opacity-40"
              title="Confirm Rename"
              aria-label="Confirm rename profile"
            >
              <Check className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={() => {
                setIsEditingName(false);
                setEditedName("");
              }}
              className="p-1 rounded text-muted-foreground hover:bg-muted transition-colors"
              title="Cancel"
              aria-label="Cancel rename profile"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

        {/* Delete custom profile button */}
        {!activeComp?.isBuiltIn && onDeleteProfile && !isEditingName && (
          <button
            type="button"
            data-testid="delete-custom-profile-button"
            onClick={() => onDeleteProfile(activeComp.id)}
            className="p-1 rounded hover:bg-destructive/15 text-muted-foreground hover:text-destructive transition-colors shrink-0"
            title={`Delete custom profile: ${activeComp.name}`}
            aria-label={`Delete custom profile ${activeComp.name}`}
          >
            <Trash2 className="h-3 w-3" />
          </button>
        )}

        {/* Inline Save New Profile Form */}
        {onSaveProfile && (
          <>
            {isAdding ? (
              <div
                data-testid="save-profile-inline-form"
                className="inline-flex items-center gap-1 bg-background/90 px-1.5 py-0.5 rounded border border-border"
              >
                <input
                  ref={saveInputRef}
                  type="text"
                  data-testid="save-profile-name-input"
                  placeholder="Profile name..."
                  value={profileName}
                  onChange={(e) => setProfileName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleConfirmSave();
                    if (e.key === "Escape") {
                      setIsAdding(false);
                      setProfileName("");
                    }
                  }}
                  className="h-6 w-28 px-1.5 text-[11px] rounded bg-muted/30 border-none focus:outline-hidden focus:ring-1 focus:ring-primary"
                />
                <button
                  type="button"
                  data-testid="confirm-save-profile-button"
                  onClick={handleConfirmSave}
                  disabled={!profileName.trim()}
                  className="p-1 rounded bg-primary/20 text-primary hover:bg-primary/30 transition-colors disabled:opacity-40"
                  title="Save Profile"
                  aria-label="Confirm save profile"
                >
                  <Check className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsAdding(false);
                    setProfileName("");
                  }}
                  className="p-1 rounded text-muted-foreground hover:bg-muted transition-colors"
                  title="Cancel"
                  aria-label="Cancel save profile"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                data-testid="open-save-profile-button"
                onClick={() => setIsAdding(true)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-secondary hover:bg-secondary/80 text-[11px] font-medium text-secondary-foreground transition-colors shrink-0 shadow-2xs"
                title="Save current settings as new learning profile"
                aria-label="Save current learning profile"
              >
                <Plus className="h-3 w-3 text-primary" />
                <span>Save Profile</span>
              </button>
            )}
          </>
        )}

        {activeComp && !isAdding && (
          <span
            data-testid="active-ratio-composition-badge"
            className="text-[10px] font-mono font-medium px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/20 shrink-0 hidden md:inline-flex items-center gap-1"
            title={`Active profile: ${activeComp.name}`}
          >
            <BookmarkCheck className="h-2.5 w-2.5" />
            <span>Active</span>
          </span>
        )}
      </div>

      {/* Inline Full Profile Editor Panel */}
      {isEditingProfile && activeComp && (
        <div
          data-testid="edit-profile-panel"
          className="mt-1 rounded-md border border-primary/30 bg-background/95 p-2.5 space-y-2.5 text-[11px]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border/50 pb-1.5">
            <span className="font-semibold text-foreground">
              {activeComp.isBuiltIn ? "Built-in Preset (Read-only)" : `Edit Profile: ${activeComp.name}`}
            </span>
            <button
              type="button"
              onClick={() => setIsEditingProfile(false)}
              className="p-0.5 rounded text-muted-foreground hover:bg-muted"
              aria-label="Close profile editor"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {activeComp.isBuiltIn ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-muted-foreground">
              <span>Built-in presets cannot be overwritten. Duplicate to rename or customize.</span>
              {onDuplicateProfile && (
                <button
                  type="button"
                  data-testid="duplicate-to-edit-profile-button"
                  onClick={() => {
                    onDuplicateProfile(activeComp.id);
                    setIsEditingProfile(true);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-primary text-primary-foreground hover:bg-primary/90 font-medium text-[11px]"
                >
                  <Copy className="h-3 w-3" />
                  <span>Duplicate &amp; Edit</span>
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <label className="flex flex-col gap-0.5">
                  <span className="text-[10px] font-medium text-muted-foreground">Profile Name</span>
                  <input
                    type="text"
                    data-testid="edit-profile-panel-name-input"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    className="h-7 px-2 rounded border border-input bg-background text-xs text-foreground"
                  />
                </label>

                <label className="flex flex-col gap-0.5">
                  <span className="text-[10px] font-medium text-muted-foreground">
                    Max Words / Sentence (0 = off)
                  </span>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    data-testid="edit-profile-panel-max-words-input"
                    value={draftMaxWords}
                    onChange={(e) => setDraftMaxWords(e.target.value)}
                    placeholder="Default"
                    className="h-7 px-2 rounded border border-input bg-background text-xs text-foreground"
                  />
                </label>

                <label className="flex flex-col gap-0.5">
                  <span className="text-[10px] font-medium text-muted-foreground">Playback Order</span>
                  <select
                    data-testid="edit-profile-panel-section-order"
                    value={draftSectionOrder}
                    onChange={(e) => setDraftSectionOrder(e.target.value as SectionOrder | "")}
                    className="h-7 px-2 rounded border border-input bg-background text-xs text-foreground"
                  >
                    <option value="">Keep current</option>
                    {SECTION_ORDER_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex flex-col gap-0.5">
                  <span className="text-[10px] font-medium text-muted-foreground">
                    Word Pick Strategy
                  </span>
                  <select
                    data-testid="edit-profile-panel-pick-word-strategy"
                    value={draftPickWordStrategy}
                    onChange={(e) =>
                      setDraftPickWordStrategy(e.target.value as PickWordStrategy | "")
                    }
                    className="h-7 px-2 rounded border border-input bg-background text-xs text-foreground"
                  >
                    <option value="">Keep current</option>
                    <option value="longest">Longest word</option>
                    <option value="random">Random word</option>
                  </select>
                </label>

                <label className="flex flex-col gap-0.5">
                  <span className="text-[10px] font-medium text-muted-foreground">
                    Word Translation Lang
                  </span>
                  <input
                    type="text"
                    data-testid="edit-profile-panel-word-translation-lang"
                    value={draftWordTranslationLang}
                    onChange={(e) => setDraftWordTranslationLang(e.target.value)}
                    placeholder="e.g. en"
                    className="h-7 px-2 rounded border border-input bg-background text-xs text-foreground"
                  />
                </label>

                <label className="flex items-center gap-2 pt-3 cursor-pointer">
                  <input
                    type="checkbox"
                    data-testid="edit-profile-panel-skip-incomplete"
                    checked={draftSkipIncomplete}
                    onChange={(e) => setDraftSkipIncomplete(e.target.checked)}
                    className="rounded border-input accent-primary"
                  />
                  <span className="text-[11px] text-foreground">Skip incomplete sentences</span>
                </label>
              </div>

              {ratioEntries.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[10px] font-medium text-muted-foreground">
                    Ratios per Language
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {ratioEntries.map(([lang, val]) => (
                      <label
                        key={lang}
                        className="inline-flex items-center gap-1 rounded border border-border/70 bg-muted/30 px-1.5 py-0.5"
                      >
                        <span className="font-mono uppercase text-[10px] text-muted-foreground">
                          {lang}
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          data-testid={`edit-profile-ratio-${lang}`}
                          value={val}
                          onChange={(e) => {
                            const nextVal = Math.max(1, Math.round(Number(e.target.value) || 1));
                            setDraftRatios((prev) => ({ ...prev, [lang]: nextVal }));
                          }}
                          className="w-12 h-5 px-1 rounded border border-input bg-background text-[11px] font-mono text-center"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {rateEntries.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[10px] font-medium text-muted-foreground">
                    Speech Rates (x)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {rateEntries.map(([lang, val]) => (
                      <label
                        key={lang}
                        className="inline-flex items-center gap-1 rounded border border-border/70 bg-muted/30 px-1.5 py-0.5"
                      >
                        <span className="font-mono uppercase text-[10px] text-muted-foreground">
                          {lang}
                        </span>
                        <input
                          type="number"
                          min={0.25}
                          max={4}
                          step={0.05}
                          data-testid={`edit-profile-rate-${lang}`}
                          value={val}
                          onChange={(e) => {
                            const parsed = Number(e.target.value);
                            if (Number.isFinite(parsed)) {
                              setDraftRates((prev) => ({ ...prev, [lang]: parsed }));
                            }
                          }}
                          className="w-14 h-5 px-1 rounded border border-input bg-background text-[11px] font-mono text-center"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-1.5 pt-1 border-t border-border/50">
                <button
                  type="button"
                  data-testid="sync-edit-profile-from-current-button"
                  onClick={() => {
                    onUpdateProfile?.(activeComp.id, {
                      name: draftName.trim() || activeComp.name,
                    });
                    setIsEditingProfile(false);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-border bg-secondary hover:bg-secondary/80 text-secondary-foreground font-medium"
                >
                  <RotateCw className="h-3 w-3" />
                  <span>Sync from Current</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEditingProfile(false)}
                  className="px-2 py-1 rounded border border-border text-muted-foreground hover:bg-muted"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  data-testid="save-edit-profile-panel-button"
                  onClick={handleSaveEditPanel}
                  disabled={!draftName.trim()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-primary text-primary-foreground hover:bg-primary/90 font-semibold disabled:opacity-40"
                >
                  <Check className="h-3 w-3" />
                  <span>Save Changes</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
});
