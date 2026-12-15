"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, Eye, Plus, Sparkles, Trash2 } from "lucide-react";
import { z } from "zod";
import { saveProjectDraftAction, submitProjectDraftAction } from "@/actions/project-editor";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input, Select, Textarea } from "@/components/ui/Input";
import { FadeIn } from "@/components/motion";
import { ProjectFilePicker } from "@/components/owner/ProjectFilePicker";
import {
  ProjectBasicsSchema,
  ProjectFacultySchema,
  ProjectFundingSchema,
  ProjectMediaSchema,
  ProjectStorySchema,
  ProjectTeamSchema,
  ProjectWizardSchema,
  type ProjectDraftData,
} from "@/lib/validation/project";
import { CATEGORIES, INVESTMENT_MODES, PROJECT_TYPES, STAGES } from "@/lib/utils";

const today = new Date().toISOString().slice(0, 10);
const defaultDraft: ProjectDraftData = {
  title: "",
  tagline: "",
  category: CATEGORIES[0],
  stage: STAGES[0],
  projectType: PROJECT_TYPES[0],
  investmentMode: INVESTMENT_MODES[0],
  problem: "",
  solution: "",
  targetUsers: "",
  description: "",
  uniqueValue: "",
  useCases: "",
  risks: "",
  backerPerks: "",
  team: [{ name: "", role: "", department: "", rollNumber: "", email: "", bio: "", idProofFileId: "" }],
  professorName: "",
  professorRole: "",
  professorOrganisation: "",
  professorEmail: "",
  professorPhone: "",
  facultyLetterFileId: "",
  fundingGoalRupees: "",
  proposedUnitValueRupees: "",
  totalUnits: "1000",
  minUnitsPerInvestor: "1",
  deadline: "",
  useOfFunds: [{ item: "", percent: "" }],
  milestones: [
    { title: "", description: "", targetDate: today },
    { title: "", description: "", targetDate: today },
  ],
  timeCommitmentHours: "0",
  mentorSupportNeeded: "",
  coverFileId: "",
  galleryFileIds: [],
  projectVideoFileId: "",
  reportFileId: "",
  pitchFileId: "",
  githubUrl: "",
  demoUrl: "",
};

const stepSchemas = [
  ProjectBasicsSchema,
  ProjectStorySchema,
  ProjectTeamSchema,
  ProjectFacultySchema,
  ProjectFundingSchema,
  ProjectMediaSchema,
  ProjectWizardSchema,
] as const;

const fieldNamesByStep: readonly (readonly string[])[] = [
  ["title", "tagline", "category", "stage", "projectType", "investmentMode"],
  ["problem", "solution", "targetUsers", "description", "uniqueValue", "useCases", "risks"],
  ["team"],
  ["professorName", "professorRole", "professorOrganisation", "professorEmail", "professorPhone"],
  ["fundingGoalRupees", "proposedUnitValueRupees", "totalUnits", "minUnitsPerInvestor", "deadline", "useOfFunds", "milestones"],
  ["githubUrl", "demoUrl"],
  [],
];

const steps = [
  "Basics",
  "Story",
  "Team",
  "Faculty guide",
  "Funding",
  "Media and links",
  "Review and submit",
] as const;

type FieldKey = keyof ProjectDraftData;

function getFieldErrors(error: z.ZodError) {
  const result: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    result[key] ??= issue.message;
  }
  return result;
}

function valueAsText(value: string | number | undefined) {
  return value === undefined ? "" : String(value);
}

function FieldInput({
  name,
  label,
  draft,
  onChange,
  errors,
  type = "text",
  required,
}: {
  name: FieldKey;
  label: string;
  draft: ProjectDraftData;
  onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
  errors: Record<string, string>;
  type?: string;
  required?: boolean;
}) {
  return (
    <Input
      name={name}
      label={label}
      type={type}
      value={valueAsText(draft[name] as string | number | undefined)}
      onChange={onChange}
      error={errors[name]}
      required={required}
    />
  );
}

function FieldArea({
  name,
  label,
  draft,
  onChange,
  errors,
}: {
  name: FieldKey;
  label: string;
  draft: ProjectDraftData;
  onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
  errors: Record<string, string>;
}) {
  return (
    <Textarea
      name={name}
      label={label}
      value={valueAsText(draft[name] as string | number | undefined)}
      onChange={onChange}
      error={errors[name]}
    />
  );
}

function StepSummary({ errors, step }: { errors: Record<string, string>; step: number }) {
  const names = fieldNamesByStep[step];
  const visible = Object.entries(errors).filter(([key]) => names.some((name) => key === name || key.startsWith(`${name}.`)));
  if (!visible.length) return null;
  return (
    <div role="alert" className="rounded-xl border border-danger/30 bg-danger/10 p-3 text-sm text-danger">
      <p className="font-semibold">Please fix these fields before continuing:</p>
      <ul className="mt-1 list-inside list-disc">
        {visible.map(([key, message]) => <li key={key}>{message}</li>)}
      </ul>
    </div>
  );
}

export function ProjectWizard({
  projectId: initialProjectId = null,
  initialDraft,
  reviewerNote,
  categories = CATEGORIES,
}: {
  projectId?: string | null;
  initialDraft?: ProjectDraftData;
  reviewerNote?: string | null;
  categories?: readonly string[];
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<ProjectDraftData>({
    ...defaultDraft,
    ...initialDraft,
    category: initialDraft?.category ?? categories[0] ?? defaultDraft.category,
  });
  const [projectId, setProjectId] = useState(initialProjectId);
  const projectIdRef = useRef(initialProjectId);
  const [activeStep, setActiveStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saveMessage, setSaveMessage] = useState("Draft saved");
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [mobilePreview, setMobilePreview] = useState(false);
  const changedRef = useRef(false);
  const savingRef = useRef<Promise<void> | null>(null);
  const saveDraftRef = useRef<() => Promise<void>>(async () => {});

  const useOfFundsTotal = (draft.useOfFunds ?? []).reduce(
    (sum, row) => sum + Number(row.percent || 0),
    0,
  );
  const completeness = useMemo(() => {
    const total = ProjectWizardSchema.safeParse(draft);
    return total.success ? 100 : Math.max(5, Math.round(
      steps.slice(0, -1).filter((_, index) => stepSchemas[index].safeParse(draft).success).length / 6 * 100,
    ));
  }, [draft]);

  function updateDraft(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    const { name, value } = event.currentTarget;
    if (!name) return;
    setDraft((current) => ({ ...current, [name]: value }));
    changedRef.current = true;
    setSaveMessage("Unsaved changes");
  }

  function setValue<K extends FieldKey>(key: K, value: ProjectDraftData[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
    changedRef.current = true;
    setSaveMessage("Unsaved changes");
  }

  const saveDraft = useCallback(async (): Promise<void> => {
    if (!changedRef.current) return;
    if (savingRef.current) {
      await savingRef.current;
      if (changedRef.current) await saveDraftRef.current();
      return;
    }
    const snapshot = draft;
    changedRef.current = false;
    setSaving(true);
    setSaveMessage("Saving draft…");
    const operation = saveProjectDraftAction(projectIdRef.current, snapshot).then((result) => {
      if (result.error) {
        changedRef.current = true;
        setFormError(result.error);
        setSaveMessage("Could not save");
        return;
      }
      setFormError("");
      setSaveMessage("Draft saved");
      if (result.projectId && result.projectId !== projectIdRef.current) {
        projectIdRef.current = result.projectId;
        setProjectId(result.projectId);
        router.replace(`/my-projects/${result.projectId}/edit`);
      }
    }).catch(() => {
      changedRef.current = true;
      setFormError("Could not save the draft. Please try again.");
      setSaveMessage("Could not save");
    }).finally(() => {
      savingRef.current = null;
      setSaving(false);
    });
    savingRef.current = operation;
    return operation;
  }, [draft, router]);
  useEffect(() => {
    saveDraftRef.current = saveDraft;
  }, [saveDraft]);

  useEffect(() => {
    if (!changedRef.current) return;
    const timeout = window.setTimeout(() => { void saveDraft(); }, 1800);
    return () => window.clearTimeout(timeout);
  }, [draft, saveDraft]);

  async function goToStep(nextStep: number) {
    if (nextStep > activeStep) {
      const parsed = stepSchemas[activeStep].safeParse(draft);
      if (!parsed.success) {
        setErrors(getFieldErrors(parsed.error));
        return;
      }
    }
    setErrors({});
    await saveDraft();
    setActiveStep(Math.max(0, Math.min(steps.length - 1, nextStep)));
  }

  async function submitProject() {
    const parsed = ProjectWizardSchema.safeParse(draft);
    if (!parsed.success) {
      setErrors(getFieldErrors(parsed.error));
      setFormError("Complete the required fields before submitting.");
      const firstIssue = parsed.error.issues[0];
      const firstStep = firstIssue ? fieldNamesByStep.findIndex((fields) => fields.some((field) => field === firstIssue.path[0])) : -1;
      setActiveStep(firstStep >= 0 ? firstStep : 0);
      return;
    }
    await saveDraft();
    setSubmitting(true);
    setFormError("");
    try {
      const result = await submitProjectDraftAction(projectIdRef.current, parsed.data);
      if (result.error) {
        setErrors(result.fieldErrors ?? {});
        setFormError(result.error);
        return;
      }
      changedRef.current = false;
      router.push("/my-projects?submitted=1");
    } catch {
      setFormError("Could not submit the project. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const team = draft.team ?? [];
  const milestones = draft.milestones ?? [];
  const allocationRows = draft.useOfFunds ?? [];
  const preview = (
    <Card variant="gradient-border" className="space-y-4">
      <div className="flex items-center justify-between">
        <Badge variant="brand">Investor preview</Badge>
        <Eye className="h-4 w-4 text-primary" aria-hidden="true" />
      </div>
      <div className="h-28 overflow-hidden rounded-xl button-primary-gradient p-4 text-white">
        <p className="text-xs font-medium text-indigo-100">{draft.category || "Project category"}</p>
        <p className="mt-5 line-clamp-2 text-xl font-semibold">{draft.title || "Your project title"}</p>
      </div>
      <div>
        <h2 className="text-lg font-semibold text-foreground">{draft.title || "Project name"}</h2>
        <p className="mt-1 text-sm text-muted">{draft.tagline || "Your one-line pitch appears here."}</p>
        <p className="mt-3 line-clamp-3 text-sm text-muted">{draft.problem || "Investors will see your project story here."}</p>
      </div>
      <div className="grid grid-cols-2 gap-3 border-t border-line pt-3 text-sm">
        <div><p className="text-xs text-muted">Funding goal</p><p className="font-semibold text-foreground">₹{valueAsText(draft.fundingGoalRupees) || "—"}</p></div>
        <div><p className="text-xs text-muted">Unit proposal</p><p className="font-semibold text-foreground">₹{valueAsText(draft.proposedUnitValueRupees) || "—"}</p></div>
      </div>
      <p className="text-xs text-muted">Simulated values only · No real payments</p>
    </Card>
  );

  const stepContent: ReactNode[] = [
    <div className="grid gap-4 sm:grid-cols-2" key="basics">
      <div className="sm:col-span-2"><FieldInput name="title" label="Project title" draft={draft} onChange={updateDraft} errors={errors} /></div>
      <div className="sm:col-span-2"><FieldInput name="tagline" label="One-line tagline" draft={draft} onChange={updateDraft} errors={errors} required={false} /></div>
      <Select name="category" label="Category" value={String(draft.category ?? "")} onChange={updateDraft} error={errors.category}>{categories.map((item) => <option key={item}>{item}</option>)}</Select>
      <Select name="stage" label="Stage" value={String(draft.stage ?? "")} onChange={updateDraft} error={errors.stage}>{STAGES.map((item) => <option key={item}>{item}</option>)}</Select>
      <Select name="projectType" label="Project type" value={String(draft.projectType ?? "")} onChange={updateDraft} error={errors.projectType}>{PROJECT_TYPES.map((item) => <option key={item}>{item}</option>)}</Select>
      <Select name="investmentMode" label="Support mode" value={String(draft.investmentMode ?? "")} onChange={updateDraft} error={errors.investmentMode}>{INVESTMENT_MODES.map((item) => <option key={item}>{item}</option>)}</Select>
    </div>,
    <div className="space-y-4" key="story">
      <FieldArea name="problem" label="Problem" draft={draft} onChange={updateDraft} errors={errors} />
      <FieldArea name="solution" label="Solution" draft={draft} onChange={updateDraft} errors={errors} />
      <FieldArea name="targetUsers" label="Target users" draft={draft} onChange={updateDraft} errors={errors} />
      <FieldArea name="description" label="Project description" draft={draft} onChange={updateDraft} errors={errors} />
      <FieldArea name="uniqueValue" label="Unique value" draft={draft} onChange={updateDraft} errors={errors} />
      <FieldArea name="useCases" label="Use cases" draft={draft} onChange={updateDraft} errors={errors} />
      <FieldArea name="risks" label="Risks and limitations" draft={draft} onChange={updateDraft} errors={errors} />
      <FieldArea name="backerPerks" label="Backer perks (optional)" draft={draft} onChange={updateDraft} errors={errors} />
    </div>,
    <div className="space-y-4" key="team">
      {team.map((member, index) => (
        <Card key={member.id ?? index} variant="solid" className="space-y-3 p-4">
          <div className="flex items-center justify-between"><h3 className="font-semibold">Team member {index + 1}</h3><button type="button" className="text-danger" aria-label={`Remove team member ${index + 1}`} onClick={() => setValue("team", team.filter((_, row) => row !== index))}><Trash2 className="h-4 w-4" /></button></div>
          <div className="grid gap-3 sm:grid-cols-2">
            {(["name", "role", "department", "rollNumber", "email", "bio"] as const).map((key) => (
              <Input key={key} label={key === "rollNumber" ? "Roll number" : key[0].toUpperCase() + key.slice(1)} type={key === "email" ? "email" : "text"} value={member[key] ?? ""} error={errors[`team.${index}.${key}`]} onChange={(event) => setValue("team", team.map((row, rowIndex) => rowIndex === index ? { ...row, [key]: event.currentTarget.value } : row))} required={key === "name" || key === "role"} />
            ))}
          </div>
          <ProjectFilePicker label="Private ID proof" kind="id-proof" accept="image/jpeg,image/png,image/webp,application/pdf" fileIds={member.idProofFileId ? [member.idProofFileId] : []} onChange={(ids) => setValue("team", team.map((row, rowIndex) => rowIndex === index ? { ...row, idProofFileId: ids[0] ?? "" } : row))} />
        </Card>
      ))}
      <Button type="button" variant="secondary" disabled={team.length >= 10} onClick={() => setValue("team", [...team, { name: "", role: "", department: "", rollNumber: "", email: "", bio: "", idProofFileId: "" }])}><Plus className="h-4 w-4" /> Add member</Button>
    </div>,
    <div className="space-y-4" key="faculty">
      <div className="grid gap-4 sm:grid-cols-2">
        <FieldInput name="professorName" label="Faculty guide name" draft={draft} onChange={updateDraft} errors={errors} required={false} />
        <FieldInput name="professorRole" label="Role" draft={draft} onChange={updateDraft} errors={errors} required={false} />
        <FieldInput name="professorOrganisation" label="Organisation" draft={draft} onChange={updateDraft} errors={errors} required={false} />
        <FieldInput name="professorEmail" label="Email" type="email" draft={draft} onChange={updateDraft} errors={errors} required={false} />
        <FieldInput name="professorPhone" label="Phone" type="tel" draft={draft} onChange={updateDraft} errors={errors} required={false} />
      </div>
      <ProjectFilePicker label="Confirmation letter (optional)" kind="faculty-letter" accept="application/pdf" fileIds={draft.facultyLetterFileId ? [draft.facultyLetterFileId] : []} onChange={(ids) => setValue("facultyLetterFileId", ids[0] ?? "")} />
    </div>,
    <div className="space-y-5" key="funding">
      <div className="grid gap-4 sm:grid-cols-2">
        <FieldInput name="fundingGoalRupees" label="Funding goal (₹)" type="number" draft={draft} onChange={updateDraft} errors={errors} />
        <FieldInput name="proposedUnitValueRupees" label="Proposed unit price (₹)" type="number" draft={draft} onChange={updateDraft} errors={errors} />
        <FieldInput name="totalUnits" label="Total units" type="number" draft={draft} onChange={updateDraft} errors={errors} />
        <FieldInput name="minUnitsPerInvestor" label="Minimum units per investor" type="number" draft={draft} onChange={updateDraft} errors={errors} />
        <FieldInput name="deadline" label="Funding deadline" type="date" draft={draft} onChange={updateDraft} errors={errors} />
        <FieldInput name="timeCommitmentHours" label="Time commitment (hours/week)" type="number" draft={draft} onChange={updateDraft} errors={errors} required={false} />
      </div>
      <FieldInput name="mentorSupportNeeded" label="Mentor support needed" draft={draft} onChange={updateDraft} errors={errors} required={false} />
      <section className="space-y-3">
        <div className="flex items-center justify-between"><h3 className="font-semibold">Use of funds</h3><Badge variant={useOfFundsTotal === 100 ? "success" : "warning"}>{useOfFundsTotal}% / 100%</Badge></div>
        {allocationRows.map((row, index) => (
          <div key={index} className="grid grid-cols-[1fr_6rem_auto] gap-2">
            <Input label={`Allocation ${index + 1}`} value={row.item ?? ""} error={errors[`useOfFunds.${index}.item`]} onChange={(event) => setValue("useOfFunds", allocationRows.map((item, rowIndex) => rowIndex === index ? { ...item, item: event.currentTarget.value } : item))} />
            <Input label="Percent" type="number" value={String(row.percent ?? "")} error={errors[`useOfFunds.${index}.percent`]} onChange={(event) => setValue("useOfFunds", allocationRows.map((item, rowIndex) => rowIndex === index ? { ...item, percent: event.currentTarget.value } : item))} />
            <button type="button" onClick={() => setValue("useOfFunds", allocationRows.filter((_, rowIndex) => rowIndex !== index))} className="mt-5 text-danger" aria-label="Remove allocation"><Trash2 className="h-4 w-4" /></button>
          </div>
        ))}
        {errors.useOfFunds ? <p className="text-xs text-danger">{errors.useOfFunds}</p> : null}
        <Button type="button" size="sm" variant="secondary" onClick={() => setValue("useOfFunds", [...allocationRows, { item: "", percent: "" }])}><Plus className="h-4 w-4" /> Add allocation</Button>
      </section>
      <section className="space-y-3">
        <div className="flex items-center justify-between"><h3 className="font-semibold">Milestones (2–6)</h3><Button type="button" size="sm" variant="secondary" disabled={milestones.length >= 6} onClick={() => setValue("milestones", [...milestones, { title: "", description: "", targetDate: today }])}><Plus className="h-4 w-4" /> Add</Button></div>
        {milestones.map((milestone, index) => (
          <Card key={milestone.id ?? index} variant="solid" className="grid gap-3 p-4 sm:grid-cols-2">
            <Input label={`Milestone ${index + 1}`} value={milestone.title ?? ""} error={errors[`milestones.${index}.title`]} onChange={(event) => setValue("milestones", milestones.map((item, rowIndex) => rowIndex === index ? { ...item, title: event.currentTarget.value } : item))} />
            <Input label="Target date" type="date" value={milestone.targetDate ?? ""} error={errors[`milestones.${index}.targetDate`]} onChange={(event) => setValue("milestones", milestones.map((item, rowIndex) => rowIndex === index ? { ...item, targetDate: event.currentTarget.value } : item))} />
            <div className="sm:col-span-2"><Textarea label="Description" value={milestone.description ?? ""} onChange={(event) => setValue("milestones", milestones.map((item, rowIndex) => rowIndex === index ? { ...item, description: event.currentTarget.value } : item))} /></div>
            <button type="button" disabled={milestones.length <= 2} onClick={() => setValue("milestones", milestones.filter((_, rowIndex) => rowIndex !== index))} className="flex items-center gap-2 text-sm text-danger disabled:opacity-50"><Trash2 className="h-4 w-4" /> Remove milestone</button>
          </Card>
        ))}
        {errors.milestones ? <p className="text-xs text-danger">{errors.milestones}</p> : null}
      </section>
    </div>,
    <div className="space-y-4" key="media">
      <ProjectFilePicker label="Cover image" kind="cover" accept="image/jpeg,image/png,image/webp" fileIds={draft.coverFileId ? [draft.coverFileId] : []} onChange={(ids) => setValue("coverFileId", ids[0] ?? "")} />
      <ProjectFilePicker label="Gallery images" kind="gallery" accept="image/jpeg,image/png,image/webp" multiple fileIds={draft.galleryFileIds ?? []} onChange={(ids) => setValue("galleryFileIds", ids.slice(0, 8))} />
      <ProjectFilePicker label="Demo video" kind="demo-video" accept="video/mp4,video/webm" fileIds={draft.projectVideoFileId ? [draft.projectVideoFileId] : []} onChange={(ids) => setValue("projectVideoFileId", ids[0] ?? "")} />
      <div className="grid gap-4 sm:grid-cols-2">
        <FieldInput name="githubUrl" label="GitHub URL" draft={draft} onChange={updateDraft} errors={errors} required={false} />
        <FieldInput name="demoUrl" label="Demo URL" draft={draft} onChange={updateDraft} errors={errors} required={false} />
      </div>
      <ProjectFilePicker label="Report PDF" kind="document" accept="application/pdf" fileIds={draft.reportFileId ? [draft.reportFileId] : []} onChange={(ids) => setValue("reportFileId", ids[0] ?? "")} />
      <ProjectFilePicker label="Pitch deck PDF" kind="document" accept="application/pdf" fileIds={draft.pitchFileId ? [draft.pitchFileId] : []} onChange={(ids) => setValue("pitchFileId", ids[0] ?? "")} />
    </div>,
    <div className="space-y-4" key="review">
      <Card variant="solid"><h3 className="font-semibold">{draft.title || "Untitled project"}</h3><p className="mt-2 text-sm text-muted">{draft.problem}</p></Card>
      <div className="grid gap-3 sm:grid-cols-2">
        {steps.slice(0, -1).map((label, index) => {
          const validation = stepSchemas[index].safeParse(draft);
          const missing = validation.success
            ? ""
            : [...new Set(validation.error.issues.map((issue) => issue.message))].slice(0, 2).join(" ");
          return (
            <button type="button" key={label} onClick={() => void goToStep(index)} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-surface p-3 text-left text-sm">
              <span><span className="block">{label}</span>{missing ? <span className="mt-1 block text-xs text-warning">{missing}</span> : null}</span>
              {validation.success ? <Check className="h-4 w-4 shrink-0 text-success" /> : <span className="shrink-0 text-xs text-warning">Needs attention</span>}
            </button>
          );
        })}
      </div>
      <p className="text-sm text-muted">Submitted projects enter admin review. All amounts are virtual and simulated only.</p>
    </div>,
  ];

  return (
    <div className="space-y-5">
      {reviewerNote ? <Card variant="glass" className="border-warning/40"><p className="font-semibold text-foreground">Changes requested by admin</p><p className="mt-1 text-sm text-muted">{reviewerNote}</p></Card> : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="text-2xl font-bold text-foreground">{projectId ? "Edit project" : "Create a project"}</h1><p className="mt-1 text-sm text-muted">{saveMessage}</p></div>
        <div className="flex items-center gap-2"><span className="text-sm text-muted">Completeness</span><strong className="text-primary">{completeness}%</strong></div>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-surface-raised"><div className="h-full bg-brand-gradient transition-[width] duration-300" style={{ width: `${completeness}%` }} /></div>

      <div className="mb-3 flex rounded-xl bg-surface-raised p-1 lg:hidden">
        <button type="button" onClick={() => setMobilePreview(false)} className={`flex-1 rounded-lg py-2 text-sm ${!mobilePreview ? "bg-surface text-foreground shadow-sm" : "text-muted"}`}>Editor</button>
        <button type="button" onClick={() => setMobilePreview(true)} className={`flex-1 rounded-lg py-2 text-sm ${mobilePreview ? "bg-surface text-foreground shadow-sm" : "text-muted"}`}>Preview</button>
      </div>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <Card className={`min-w-0 space-y-5 ${mobilePreview ? "hidden lg:block" : ""}`}>
          <div className="flex gap-2 overflow-x-auto pb-2" aria-label="Project steps">
            {steps.map((label, index) => (
              <button key={label} type="button" disabled={index > activeStep} onClick={() => index < activeStep ? void goToStep(index) : undefined} aria-current={index === activeStep ? "step" : undefined} className={`min-h-11 shrink-0 rounded-full px-3 py-2 text-xs font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${index === activeStep ? "button-primary-gradient text-white" : "bg-surface-raised text-muted"}`}>
                {index + 1}. {label}
              </button>
            ))}
          </div>
          <StepSummary errors={errors} step={activeStep} />
          {formError ? <p role="alert" className="rounded-xl bg-danger/10 p-3 text-sm text-danger">{formError}</p> : null}
          <FadeIn key={activeStep} duration={0.2} offset={6}>
            <section className="space-y-4">
              <h2 className="text-xl font-semibold text-foreground">{steps[activeStep]}</h2>
              {stepContent[activeStep]}
            </section>
          </FadeIn>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <Button type="button" variant="ghost" disabled={activeStep === 0} onClick={() => void goToStep(activeStep - 1)}><ChevronLeft className="h-4 w-4" /> Back</Button>
            <div className="flex gap-2">
              <Button type="button" variant="secondary" loading={saving} onClick={() => void saveDraft()}>Save draft</Button>
              {activeStep < steps.length - 1 ? (
                <Button type="button" onClick={() => void goToStep(activeStep + 1)}>Next <ChevronRight className="h-4 w-4" /></Button>
              ) : (
                <Button type="button" loading={submitting} loadingText="Submitting…" onClick={() => void submitProject()}><Sparkles className="h-4 w-4" /> Submit for review</Button>
              )}
            </div>
          </div>
        </Card>
        <aside className="hidden lg:block">{preview}</aside>
      </div>
        {mobilePreview ? <div className="lg:hidden">{preview}</div> : null}
      </div>
  );
}
